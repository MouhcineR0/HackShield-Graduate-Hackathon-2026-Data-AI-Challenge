import { Bundle, Store } from './schema.js';
import { extractAttachment, regions } from './extract.js';
import { parseContract, retrieveClauses } from './contract.js';
import { assess, decide, validateDecision } from './decision.js';

export async function processClaim(input, options = {}) {
  const started = performance.now(),
    stages = [],
    usages = [];
  let modelAttempts = 0;
  const extractionOptions = {
    ...options,
    onModelAttempt: () => modelAttempts++,
    onModelUsage: (usage) => usages.push(usage),
  };
  const store = {
    claim_id:
      typeof input?.claim?.claim_id === 'string'
        ? input.claim.claim_id.slice(0, 100)
        : 'INVALID-CLAIM',
    domain: 'auto',
    evidences: [],
    fraud: { score: 0.05, signals: [], details: [], assessment: 'incomplete', threshold: 0.5 },
    consistency: { status: 'ambiguous', issues: [] },
    errors: [],
    clauses: [],
    contract_profile_verified: false,
  };
  const ev = (field, value, source = 'claim.json', sourceType = 'form', extra = {}) => {
    store.evidences.push({
      evidence_id: `ev-${source === 'policy.json' ? 'policy' : 'form'}-${field.replaceAll('_', '-')}`,
      source_type: sourceType,
      source_ref: source,
      claim: `${field}: ${JSON.stringify(value)}`,
      confidence: 1,
      attributes: { field, value, method: 'validated-structured-input', ...extra },
    });
  };
  const error = (code, stage, message, source_ref) =>
    store.errors.push({ code, stage, message, ...(source_ref ? { source_ref } : {}) });
  const stage = async (name, fn) => {
    const at = performance.now(),
      before = store.errors.length;
    const result = await fn();
    stages.push({
      name,
      duration_ms: Math.round((performance.now() - at) * 100) / 100,
      status: store.errors.length > before ? 'error' : 'ok',
    });
    return result;
  };
  const parsed = await stage('input_validation', async () => {
    const result = Bundle.safeParse(input);
    if (!result.success)
      error(
        'invalid_input',
        'input_validation',
        result.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ')
          .slice(0, 1500),
      );
    else {
      const bytes = result.data.attachments.reduce(
        (n, a) => n + Buffer.byteLength(a.base64, 'base64'),
        0,
      );
      if (bytes > 12_000_000) {
        error('invalid_input', 'input_validation', 'Combined attachments exceed 12 MB');
        return null;
      }
      if (result.data.claim.policy_id !== result.data.policy.policy_id) {
        error('invalid_input', 'input_validation', 'Claim and policy identifiers do not match');
        return null;
      }
      if (
        new Set(result.data.attachments.map((a) => a.name)).size !== result.data.attachments.length
      ) {
        error('invalid_input', 'input_validation', 'Attachment filenames must be unique');
        return null;
      }
    }
    return result.success ? result.data : null;
  });
  if (parsed) {
    const { claim, policy } = parsed;
    await stage('form_extraction', async () => {
      ev('incident_date', claim.incident.date);
      ev('incident_type', claim.incident.type);
      ev('incident_description', claim.incident.description);
      ev('declared_regions', regions(claim.incident.description));
      ev('declared_amount', claim.estimated_amount_eur);
      for (const [field, val] of Object.entries({
        effective_from: policy.effective_from,
        effective_to: policy.effective_to,
        coverage: policy.coverage,
        deductible: policy.deductible_eur,
      }))
        ev(field, val, 'policy.json', 'contract');
    });
    await stage('contract_indexing', async () => {
      try {
        const result = parseContract(parsed.contract);
        store.clauses = result.clauses;
        store.contract_profile_verified = result.verified;
        for (const c of result.clauses)
          store.evidences.push({
            evidence_id: c.evidence_id,
            source_type: 'contract',
            source_ref: 'contract.md',
            claim: c.text,
            confidence: 1,
            attributes: {
              field: 'contract_clause',
              value: c.text,
              clause_id: c.clause_id,
              title: c.title,
              excerpt: c.text,
              method: 'exact-clause-index',
            },
          });
        if (!result.verified)
          error(
            'contract_unverified',
            'contract_indexing',
            'Contract does not exactly match the implemented five-clause synthetic policy. Automatic policy interpretation is disabled.',
          );
      } catch (e) {
        error('extraction_failed', 'contract_indexing', e.message);
      }
    });
    const manifest = [];
    await stage('attachment_extraction', async () => {
      // Sequential and bounded: predictable resource use, stable evidence IDs.
      for (const [index, attachment] of parsed.attachments.entries()) {
        try {
          const result = await extractAttachment(attachment, index, extractionOptions);
          store.evidences.push(...result.evidences);
          if (options.photoAnalyzer && result.usage) usages.push(result.usage);
          manifest.push({
            name: attachment.name,
            status: 'extracted',
            evidence_ids: result.evidences.map((e) => e.evidence_id),
          });
        } catch (e) {
          const prefix = e.message?.split(':')[0];
          const code = [
            'low_quality',
            'invalid_input',
            'invalid_output',
            'model_unavailable',
            'extraction_failed',
          ].includes(prefix)
            ? prefix
            : 'extraction_failed';
          // Do not expose provider response bodies, credentials, or stacks.
          error(
            code,
            'attachment_extraction',
            e.message?.slice(0, 500) || 'Attachment extraction failed',
            attachment.name,
          );
          manifest.push({ name: attachment.name, status: code, evidence_ids: [] });
        }
      }
    });
    ev('attachment_manifest', manifest, 'attachment-manifest');
  }
  ev(
    'processing_status',
    {
      valid: store.errors.length === 0,
      errors: store.errors.map((e) => `${e.code}: ${e.message}`),
    },
    'pipeline-validation',
  );
  await stage('consistency_and_fraud', async () => assess(store));
  const validatedStore = Store.parse(store);
  const retrieved = await stage('clause_retrieval', async () => retrieveClauses(validatedStore));
  let decision;
  await stage('blind_arbitration_and_output_validation', async () => {
    try {
      const candidate = await (options.arbiter ?? decide)(structuredClone(validatedStore));
      decision = validateDecision(candidate, validatedStore);
    } catch (e) {
      const code = e.message?.startsWith('citation_invalid')
        ? 'citation_invalid'
        : 'invalid_output';
      const entry = {
        code,
        stage: 'blind_arbitration_and_output_validation',
        message:
          'The proposed output was rejected by schema, citation, or rule-support validation. Human review is required.',
      };
      store.errors.push(entry);
      validatedStore.errors.push(entry);
      const status = validatedStore.evidences.find(
        (e) => e.attributes.field === 'processing_status',
      );
      status.attributes.value = {
        valid: false,
        errors: validatedStore.errors.map((e) => `${e.code}: ${e.message}`),
      };
      status.claim = `processing_status: ${JSON.stringify(status.attributes.value)}`;
      assess(validatedStore);
      decision = decide(validatedStore);
    }
  });
  const knownCost =
    modelAttempts === usages.length && usages.every((u) => u.estimated_cost_usd !== null);
  return {
    decision,
    evidence_store: validatedStore,
    retrieved_clauses: retrieved,
    stages,
    metrics: {
      latency_ms: Math.round((performance.now() - started) * 100) / 100,
      estimated_model_cost_usd: knownCost
        ? usages.reduce((n, u) => n + u.estimated_cost_usd, 0)
        : null,
      cost_scope: 'External model tokens only. Local compute and hosting excluded.',
      model_calls: modelAttempts,
      input_tokens: usages.reduce((n, u) => n + (u.input_tokens ?? 0), 0),
      output_tokens: usages.reduce((n, u) => n + (u.output_tokens ?? 0), 0),
      evidence_count: validatedStore.evidences.length,
      citation_integrity: true,
    },
    limitations: [
      'Coverage rules support only the supplied synthetic five-clause contract. Other contracts require human review.',
      'SVG examples use exact supplied fixture annotations; they are not a computer-vision benchmark.',
      'Photographs require a configured vision provider. Image confidence is self-assessed and uncalibrated.',
      'Fraud score is a heuristic risk index, not a probability or proof of fraud.',
      'Text PDFs are supported; scanned PDFs require OCR and are sent to review.',
      'No verified real-world fraud labels or production insurance validation are available.',
    ],
  };
}
