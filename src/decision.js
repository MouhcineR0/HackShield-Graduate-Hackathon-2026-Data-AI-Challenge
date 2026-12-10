import { isDeepStrictEqual } from 'node:util';
import { Decision, Store } from './schema.js';
import { retrieveClauses } from './contract.js';

export const facts = (store, field) => store.evidences.filter((e) => e.attributes.field === field);
export const fact = (store, field) => facts(store, field)[0];
export const value = (store, field) => fact(store, field)?.attributes.value;

export function assess(store) {
  const collision = value(store, 'incident_type') === 'collision';
  const details = [];
  const issues = [];
  const signal = (code, description, contribution, evidences) => {
    details.push({
      code,
      description,
      contribution,
      evidence_ids: evidences.map((e) => e.evidence_id),
    });
    issues.push(description);
  };
  const description = String(value(store, 'incident_description') || '').toLowerCase();
  const explicitNoCollision =
    /without (?:an? |insured )?(?:collision|accident)|sans (?:collision|accident)|no collision/.test(
      description,
    );
  const positiveCollision = /collision|impact|crash|choc|accident|heurt/.test(
    description.replace(
      /without (?:an? |insured )?(?:collision|accident)|sans (?:collision|accident)|no collision/g,
      '',
    ),
  );
  if (
    (value(store, 'incident_type') === 'mechanical_failure' && positiveCollision) ||
    (collision &&
      explicitNoCollision &&
      /engine failure|mechanical failure|panne moteur/.test(description))
  ) {
    signal(
      'event_description_conflict',
      'The structured event type conflicts with the incident narrative. Clarify whether an insured collision occurred.',
      0.3,
      [fact(store, 'incident_type'), fact(store, 'incident_description')],
    );
  }
  if (collision) {
    const date = fact(store, 'incident_date');
    const declared = fact(store, 'declared_amount');
    for (const repair of facts(store, 'repair_date'))
      if (repair.attributes.value < date.attributes.value) {
        signal(
          'estimate_before_incident',
          `Repair document date ${repair.attributes.value} precedes incident date ${date.attributes.value}.`,
          0.55,
          [date, repair],
        );
        break;
      }
    for (const repair of facts(store, 'repair_amount')) {
      const a = repair.attributes.value,
        b = declared.attributes.value;
      if (Math.abs(a - b) > Math.max(100, a * 0.2)) {
        signal(
          'amount_mismatch',
          `Declared amount EUR ${b} differs materially from documented amount EUR ${a}.`,
          0.55,
          [declared, repair],
        );
        break;
      }
    }
    const repairAmounts = facts(store, 'repair_amount');
    if (new Set(repairAmounts.map((e) => e.attributes.value)).size > 1)
      signal(
        'conflicting_estimates',
        'Repair documents contain different total amounts; a reviewer must identify the applicable estimate.',
        0.2,
        repairAmounts,
      );
    const expected = value(store, 'declared_regions') ?? [];
    const images = facts(store, 'damage_visible');
    if (images.some((e) => e.attributes.requires_human_verification))
      issues.push(
        'A reviewer must verify the real-photo findings; model confidence is not calibrated for automatic claim decisions.',
      );
    const positive = images.filter((e) => e.attributes.value === true && e.confidence >= 0.8);
    const corroborated = positive.filter((e) => !e.attributes.requires_human_verification);
    if (
      expected.length &&
      corroborated.length &&
      corroborated.every(
        (e) =>
          e.attributes.regions?.length &&
          !e.attributes.regions.includes('unknown') &&
          !e.attributes.regions.some((r) => expected.includes(r)),
      )
    ) {
      signal(
        'damage_region_mismatch',
        'Observed damage regions do not match the declared impact region.',
        0.3,
        [fact(store, 'incident_description'), ...corroborated],
      );
    }
    if (
      expected.length &&
      positive.length &&
      positive.every(
        (e) => !e.attributes.regions?.length || e.attributes.regions.includes('unknown'),
      )
    )
      issues.push(
        'Damage is visible but its region cannot be corroborated against the declared impact.',
      );
    if (!images.some((e) => e.attributes.value === true && e.confidence >= 0.8))
      issues.push('No sufficiently confident positive damage evidence is available.');
    if (!facts(store, 'repair_amount').length)
      issues.push('A readable repair estimate with a labeled total amount is missing.');
    if (!facts(store, 'repair_date').length) issues.push('The repair estimate date is missing.');
  }
  store.fraud = {
    score: Math.min(
      0.95,
      Math.round((0.05 + details.reduce((n, s) => n + s.contribution, 0)) * 100) / 100,
    ),
    signals: details.map((s) => s.description),
    details,
    assessment:
      store.errors.length ||
      (collision &&
        (!facts(store, 'repair_amount').length || !facts(store, 'damage_visible').length))
        ? 'incomplete'
        : 'complete',
    threshold: 0.5,
  };
  store.consistency = {
    status: details.length
      ? 'inconsistent'
      : issues.length || store.errors.length
        ? 'ambiguous'
        : 'consistent',
    issues,
  };
  return store;
}

// Pure function: this module has no filesystem, raw documents, image bytes, model,
// expected-label imports, or network access. All decisions use validated facts.
function buildDecision(store) {
  const reasons = [],
    next = [];
  const add = (code, text, evidenceIds, clauseIds = []) =>
    reasons.push({
      code,
      text,
      evidence_ids: evidenceIds.filter(Boolean),
      clause_ids: clauseIds.filter((id) => store.clauses.some((c) => c.clause_id === id)),
    });
  const id = (field) => fact(store, field)?.evidence_id;
  let decision = 'undetermined',
    route = 'human_review',
    amount = null;
  const type = value(store, 'incident_type');
  if (store.errors.length || !store.contract_profile_verified) {
    add(
      'processing_incomplete',
      'Processing could not be completed reliably. The recorded errors require human review.',
      [id('processing_status')],
      ['C-03'],
    );
    next.push(...store.errors.map((e) => `${e.code}: ${e.message}`));
    if (!store.contract_profile_verified)
      next.push('Have a reviewer map this contract to supported coverage rules.');
  } else if (store.fraud.details.some((s) => s.code === 'event_description_conflict')) {
    add(
      'event_ambiguous',
      'The structured event type and narrative conflict; a reviewer must establish the event before applying a coverage exclusion.',
      [id('incident_type'), id('incident_description'), 'ev-contract-c-03'],
      ['C-03'],
    );
    next.push('Clarify whether a collision occurred and correct the incident type or narrative.');
  } else if (type === 'mechanical_failure') {
    decision = 'not_covered';
    route = 'automatic';
    add(
      'mechanical_exclusion',
      'Mechanical failure without an insured collision is excluded by clause C-02.',
      [id('incident_type'), 'ev-contract-c-02'],
      ['C-02'],
    );
  } else if (type !== 'collision') {
    add(
      'unsupported_event',
      'This prototype has no validated coverage rules for this incident type.',
      [id('incident_type')],
      ['C-03'],
    );
    next.push('Ask a claims specialist to determine coverage for this event type.');
  } else if (store.fraud.score >= store.fraud.threshold) {
    route = 'fraud_review';
    for (const s of store.fraud.details)
      add(s.code, s.description, [...s.evidence_ids, 'ev-contract-c-04'], ['C-01', 'C-04']);
    next.push(
      'Verify the original incident date, applicable estimate, and discrepancy with the claimant. A risk signal does not establish fraud.',
    );
  } else {
    const date = value(store, 'incident_date');
    const inDates = date >= value(store, 'effective_from') && date <= value(store, 'effective_to');
    const covered = value(store, 'coverage')?.includes('collision_damage');
    if (!inDates || !covered) {
      decision = 'not_covered';
      route = 'automatic';
      add(
        'policy_ineligible',
        inDates
          ? 'The policy does not include collision damage coverage.'
          : 'The incident falls outside the policy effective dates.',
        [
          id('incident_date'),
          id('effective_from'),
          id('effective_to'),
          id('coverage'),
          'ev-contract-c-01',
        ],
        ['C-01'],
      );
    } else if (store.consistency.status !== 'consistent') {
      add(
        'evidence_incomplete',
        store.consistency.issues.join(' '),
        [
          id('attachment_manifest'),
          ...facts(store, 'damage_visible').map((e) => e.evidence_id),
          ...facts(store, 'repair_amount').map((e) => e.evidence_id),
          'ev-contract-c-03',
        ],
        ['C-03'],
      );
      next.push(...store.consistency.issues.map((issue) => `Resolve: ${issue}`));
    } else {
      decision = 'covered';
      route = 'automatic';
      const repair = value(store, 'repair_amount'),
        deductible = value(store, 'deductible');
      // Never authorize more than either the declared or the documented amount.
      const gross = Math.min(repair, value(store, 'declared_amount'));
      amount = Math.round(Math.max(0, gross - deductible) * 100) / 100;
      add(
        'collision_covered',
        'Collision coverage is active and the required evidence is consistent.',
        [
          id('incident_type'),
          id('incident_date'),
          id('effective_from'),
          id('effective_to'),
          id('coverage'),
          ...facts(store, 'damage_visible').map((e) => e.evidence_id),
          'ev-contract-c-01',
        ],
        ['C-01'],
      );
      add(
        'deductible_applied',
        `Eligible amount: EUR ${gross} minus EUR ${deductible} deductible = EUR ${amount}.`,
        [id('repair_amount'), id('declared_amount'), id('deductible'), 'ev-contract-c-05'],
        ['C-05'],
      );
    }
  }
  const citations = [...new Set(reasons.flatMap((r) => r.evidence_ids))];
  const clauseCitations = [...new Set(reasons.flatMap((r) => r.clause_ids))];
  const explanation = reasons.map((r) => r.text).join(' ');
  const fraudRisk =
    store.fraud.assessment === 'incomplete' && !store.fraud.details.length
      ? 'unknown'
      : store.fraud.score >= 0.5
        ? 'high'
        : store.fraud.details.length
          ? 'medium'
          : 'low';
  return Decision.parse({
    claim_id: store.claim_id,
    decision,
    route,
    fraud_score: store.fraud.score,
    fraud_risk: fraudRisk,
    fraud_signals: store.fraud.details,
    eligible_amount_eur: amount,
    citations,
    clause_citations: clauseCitations,
    reasons,
    confidence: route === 'automatic' ? 1 : 0,
    confidence_basis:
      'Rule eligibility/completeness indicator (1 = automatic rule satisfied; 0 = abstention). Not a calibrated probability.',
    needs_human_review: route !== 'automatic',
    explanation,
    next_actions: next,
    letter: `Draft for human approval — ${store.claim_id}\n\n${decision === 'covered' ? `The prototype recommends coverage with an eligible amount of EUR ${amount}.` : decision === 'not_covered' ? 'The prototype recommends that this event is not covered.' : 'Additional review is required before a coverage recommendation can be made.'}\n\n${explanation}\n\n${next.join('\n')}\n\nThis is a synthetic-policy prototype recommendation, not a binding insurance decision.`,
    // Relevant retrieval is recorded separately by the orchestrator.
  });
}

export function validateDecision(candidate, rawStore) {
  const store = Store.parse(rawStore),
    output = Decision.parse(candidate);
  const ids = new Set(store.evidences.map((e) => e.evidence_id));
  if (ids.size !== store.evidences.length)
    throw new Error('citation_invalid: duplicate evidence identifiers');
  for (const id of [
    ...output.citations,
    ...output.reasons.flatMap((r) => r.evidence_ids),
    ...output.fraud_signals.flatMap((s) => s.evidence_ids),
  ]) {
    if (!ids.has(id)) throw new Error(`citation_invalid: missing evidence ${id}`);
  }
  for (const id of [...output.clause_citations, ...output.reasons.flatMap((r) => r.clause_ids)]) {
    const clause = store.clauses.find((c) => c.clause_id === id);
    if (!clause || !ids.has(clause.evidence_id))
      throw new Error(`citation_invalid: missing clause ${id}`);
  }
  // Existence is insufficient: reject any changed outcome, calculation, reason,
  // wording or references that are not supported by the deterministic rules.
  if (!isDeepStrictEqual(output, buildDecision(store)))
    throw new Error('unsupported_output: decision does not match evidence-backed rules');
  return output;
}

export function decide(rawStore) {
  const store = Store.parse(rawStore);
  return validateDecision(buildDecision(store), store);
}
