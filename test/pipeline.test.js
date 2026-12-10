import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import sharp from 'sharp';
import { processClaim } from '../src/pipeline.js';
import { loadSample, perturbBundle, ROOT } from '../src/samples.js';
import { decide, validateDecision } from '../src/decision.js';
import { extractDocumentFields, parseMoney } from '../src/extract.js';
import { analyzePhoto } from '../src/vision.js';
import { textPDF } from './pdf-fixture.js';

const labels = JSON.parse(
  await readFile(resolve(ROOT, 'data/synthetic-dataset/expected-results.json'), 'utf8'),
);
const starterSchema = JSON.parse(
  await readFile(resolve(ROOT, 'contracts/evidence-store.schema.json'), 'utf8'),
);
const checkStarter = new Ajv2020().compile(starterSchema);
const baseline = async () => loadSample('CLM-SYN-001');

for (const label of labels)
  test(`official ${label.claim_id}: decision, route, risk and required clauses`, async () => {
    const result = await processClaim(await loadSample(label.claim_id));
    const d = result.decision;
    assert.equal(d.decision, label.coverage_decision);
    assert.equal(d.route, label.route);
    assert.equal(d.fraud_risk, label.fraud_risk);
    for (const id of label.required_citations) assert.ok(d.clause_citations.includes(id));
    assert.ok(checkStarter(result.evidence_store), JSON.stringify(checkStarter.errors));
    if (label.claim_id.endsWith('001')) assert.equal(d.eligible_amount_eur, 1550);
  });

test('renaming claim IDs and attachments does not change coverage', async () => {
  const bundle = await baseline();
  bundle.claim.claim_id = 'UNSEEN-746';
  bundle.attachments.forEach((a, i) => (a.name = `renamed-${i}.${a.name.split('.').pop()}`));
  assert.equal((await processClaim(bundle)).decision.eligible_amount_eur, 1550);
});
for (const name of ['missing_document', 'unreadable_image'])
  test(`${name} abstains without a fraud accusation`, async () => {
    const result = await processClaim(perturbBundle(await baseline(), name));
    assert.equal(result.decision.route, 'human_review');
    assert.equal(result.decision.decision, 'undetermined');
    assert.equal(result.decision.eligible_amount_eur, null);
    assert.equal(result.decision.fraud_risk, 'unknown');
  });
test('date conflict identifies source evidence and routes for investigation', async () => {
  const result = await processClaim(perturbBundle(await baseline(), 'date_conflict'));
  assert.equal(result.decision.route, 'fraud_review');
  const signal = result.decision.fraud_signals.find((s) => s.code === 'estimate_before_incident');
  assert.equal(signal.evidence_ids.length, 2);
  assert.match(result.decision.letter, /does not establish fraud/);
});
test('invalid calendar date is an observable input error', async () => {
  const bundle = await baseline();
  bundle.claim.incident.date = '2026-02-30';
  const result = await processClaim(bundle);
  assert.equal(result.decision.route, 'human_review');
  assert.equal(result.evidence_store.errors[0].code, 'invalid_input');
});
test('mismatched policy ID cannot produce an automatic recommendation', async () => {
  const bundle = await baseline();
  bundle.policy.policy_id = 'OTHER-POLICY';
  const result = await processClaim(bundle);
  assert.equal(result.decision.decision, 'undetermined');
  assert.match(result.evidence_store.errors[0].message, /identifiers/);
});
test('different wording with the same clause IDs requires review', async () => {
  const bundle = await baseline();
  bundle.contract = bundle.contract.replace('is covered when', 'is never covered when');
  const result = await processClaim(bundle);
  assert.equal(result.decision.route, 'human_review');
  assert.equal(result.evidence_store.contract_profile_verified, false);
});
test('duplicate contract clause IDs are rejected', async () => {
  const bundle = await baseline();
  bundle.contract += '\n## Clause C-01 - Forged\nEverything is covered.\n';
  const result = await processClaim(bundle);
  assert.equal(result.decision.route, 'human_review');
  assert.match(result.evidence_store.errors[0].message, /Duplicate/);
});
test('unknown event types are not automatically denied', async () => {
  const bundle = await baseline();
  bundle.claim.incident.type = 'theft';
  assert.equal((await processClaim(bundle)).decision.route, 'human_review');
});
test('an event-type/narrative contradiction cannot trigger an automatic exclusion', async () => {
  const bundle = await baseline();
  bundle.claim.incident.type = 'mechanical_failure';
  const result = await processClaim(bundle);
  assert.equal(result.decision.route, 'human_review');
  assert.equal(result.decision.decision, 'undetermined');
  assert.ok(result.decision.fraud_signals.some((s) => s.code === 'event_description_conflict'));
});
test('policy start and end dates are inclusive', async () => {
  for (const range of [
    ['2026-11-17', '2026-12-31'],
    ['2026-01-01', '2026-11-17'],
  ]) {
    const bundle = await baseline();
    [bundle.policy.effective_from, bundle.policy.effective_to] = range;
    assert.equal((await processClaim(bundle)).decision.decision, 'covered');
  }
  const outside = await baseline();
  outside.policy.effective_from = '2026-11-18';
  assert.equal((await processClaim(outside)).decision.decision, 'not_covered');
});
test('eligible amount never goes negative or exceeds the declared amount', async () => {
  const bundle = await baseline();
  bundle.policy.deductible_eur = 2000;
  assert.equal((await processClaim(bundle)).decision.eligible_amount_eur, 0);
  bundle.policy.deductible_eur = 300;
  bundle.claim.estimated_amount_eur = 1800;
  assert.equal((await processClaim(bundle)).decision.eligible_amount_eur, 1500);
});
test('image region disagreement changes routing', async () => {
  const bundle = await baseline();
  bundle.claim.incident.description = 'Rear impact while reversing.';
  const result = await processClaim(bundle);
  assert.equal(result.decision.route, 'human_review');
  assert.ok(result.decision.fraud_signals.some((s) => s.code === 'damage_region_mismatch'));
});
test('arbitrary SVG annotations cannot masquerade as supported fixture evidence', async () => {
  const bundle = await baseline();
  bundle.attachments[0].base64 = Buffer.from(
    '<svg><text>DONNEE SYNTHETIQUE left damage</text></svg>',
  ).toString('base64');
  const result = await processClaim(bundle);
  assert.equal(result.decision.route, 'human_review');
  assert.equal(result.evidence_store.errors[0].code, 'low_quality');
});
test('attachments cannot contain paths, duplicate names, or unsupported formats', async () => {
  for (const name of ['../secret.txt', 'arbitrary.exe']) {
    const bundle = await baseline();
    bundle.attachments[0].name = name;
    const result = await processClaim(bundle);
    assert.equal(result.decision.route, 'human_review');
  }
  const bundle = await baseline();
  bundle.attachments[1].name = bundle.attachments[0].name;
  assert.equal((await processClaim(bundle)).evidence_store.errors[0].code, 'invalid_input');
});
test('inconsistent totals within a document require human review', async () => {
  const bundle = await baseline();
  bundle.attachments[1].base64 = Buffer.from(
    'Total: 1850 EUR\nTotal: 1800 EUR\nEstimate date: 2026-11-18',
  ).toString('base64');
  assert.equal((await processClaim(bundle)).decision.route, 'human_review');
});
test('invalid or invented citations and unsupported payout changes are rejected', async () => {
  const result = await processClaim(await baseline());
  const missing = structuredClone(result.decision);
  missing.citations.push('ev-invented');
  assert.throws(() => validateDecision(missing, result.evidence_store), /citation_invalid/);
  const unsupported = structuredClone(result.decision);
  unsupported.eligible_amount_eur = 50000;
  assert.throws(() => validateDecision(unsupported, result.evidence_store), /unsupported_output/);
  const wrongEvidence = structuredClone(result.decision);
  wrongEvidence.reasons[0].evidence_ids = ['ev-policy-deductible'];
  assert.throws(() => validateDecision(wrongEvidence, result.evidence_store), /unsupported_output/);
});
test('invalid arbiter output is rejected observably and falls back to review', async () => {
  const result = await processClaim(await baseline(), {
    arbiter: (store) => {
      const d = decide(store);
      d.citations.push('ev-fabricated');
      return d;
    },
  });
  assert.equal(result.decision.route, 'human_review');
  assert.equal(result.evidence_store.errors.at(-1).code, 'citation_invalid');
  assert.equal(result.stages.at(-1).status, 'error');
});
test('schema-invalid model output also falls back to review', async () => {
  const result = await processClaim(await baseline(), {
    arbiter: () => ({ decision: 'covered', eligible_amount_eur: 'a lot' }),
  });
  assert.equal(result.decision.route, 'human_review');
  assert.equal(result.evidence_store.errors.at(-1).code, 'invalid_output');
});
test('blind arbiter runs in a separate process denied access to raw data', async () => {
  const { evidence_store, decision } = await processClaim(await baseline());
  const dir = await mkdtemp(resolve(tmpdir(), 'vericlaim-blind-'));
  try {
    const script = `import {decide} from ${JSON.stringify(pathToFileURL(resolve(ROOT, 'src/decision.js')).href)}; import fs from 'node:fs'; let denied=false; try { fs.readFileSync(${JSON.stringify(resolve(ROOT, 'data/sample-claim/repair-estimate.txt'))}); } catch (e) { denied=e.code==='ERR_ACCESS_DENIED'; } let text=''; for await (const c of process.stdin) text+=c; console.log(JSON.stringify({denied, decision:decide(JSON.parse(text))}));`;
    const child = spawnSync(
      process.execPath,
      [
        '--permission',
        `--allow-fs-read=${resolve(ROOT, 'src')}`,
        `--allow-fs-read=${resolve(ROOT, 'node_modules')}`,
        `--allow-fs-read=${resolve(ROOT, 'package.json')}`,
        '--input-type=module',
        '-e',
        script,
      ],
      { cwd: dir, input: JSON.stringify(evidence_store), encoding: 'utf8' },
    );
    assert.equal(child.status, 0, child.stderr);
    const output = JSON.parse(child.stdout);
    assert.equal(output.denied, true);
    assert.deepEqual(output.decision, decision);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test('localized amounts and page provenance are extracted', () => {
  assert.equal(parseMoney('1 850,25'), 1850.25);
  assert.equal(parseMoney('1,850.25'), 1850.25);
  const fields = extractDocumentFields([
    { page: 3, text: 'Total: 1 850,25 EUR\nEstimate date: 18/11/2026' },
  ]);
  assert.equal(fields[0].page, 3);
  assert.equal(fields[0].value, 1850.25);
  assert.equal(fields[1].value, '2026-11-18');
});

test('an actual text PDF is processed end to end with page and excerpt citations', async () => {
  const bundle = await baseline();
  bundle.attachments[1] = {
    name: 'estimate.pdf',
    base64: textPDF(['Total: 1850 EUR', 'Estimate date: 2026-11-18', 'Zone: left door']).toString(
      'base64',
    ),
  };
  const result = await processClaim(bundle);
  assert.equal(result.decision.eligible_amount_eur, 1550);
  const amount = result.evidence_store.evidences.find(
    (e) => e.attributes.field === 'repair_amount',
  );
  assert.equal(amount.attributes.page, 1);
  assert.match(amount.attributes.excerpt, /1850/);
});
test('an empty PDF is a low-quality input and does not produce coverage', async () => {
  const bundle = await baseline();
  bundle.attachments[1] = { name: 'scan.pdf', base64: textPDF([]).toString('base64') };
  const result = await processClaim(bundle);
  assert.equal(result.decision.route, 'human_review');
  assert.equal(result.evidence_store.errors[0].code, 'low_quality');
});

const makePhoto = () =>
  sharp({ create: { width: 200, height: 200, channels: 3, background: '#c4d8cd' } })
    .png()
    .toBuffer();
test('real photographs with no configured provider require human review', async () => {
  const bundle = await baseline();
  bundle.attachments[0] = { name: 'photo.png', base64: (await makePhoto()).toString('base64') };
  const result = await processClaim(bundle, { env: {} });
  assert.equal(result.decision.route, 'human_review');
  assert.equal(result.evidence_store.errors[0].code, 'model_unavailable');
});
test('vision adapter sends image-only context and validates a mocked provider response', async () => {
  const photo = await makePhoto();
  let request;
  const result = await analyzePhoto(photo, {
    env: {
      VISION_API_KEY: 'test-only',
      VISION_MODEL: 'test-vision',
      VISION_INPUT_USD_PER_MILLION: '1',
      VISION_OUTPUT_USD_PER_MILLION: '2',
    },
    fetcher: async (url, init) => {
      request = JSON.parse(init.body);
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  damage_visible: true,
                  regions: ['left'],
                  damage_types: ['dent'],
                  description: 'Visible dent on the left door.',
                  confidence: 0.9,
                  quality: 'usable',
                }),
              },
            },
          ],
          usage: { prompt_tokens: 100, completion_tokens: 50 },
        }),
        { status: 200 },
      );
    },
  });
  assert.equal(result.damage_visible, true);
  assert.equal(result.usage.estimated_cost_usd, 0.0002);
  assert.equal(request.messages.length, 2);
  assert.ok(!JSON.stringify(request).includes('CLM-SYN'));
});
test('vision provider rejects malformed output and retries transient HTTP failures only', async () => {
  const photo = await makePhoto(),
    env = { VISION_API_KEY: 'test-only', VISION_MODEL: 'test-vision' };
  await assert.rejects(
    analyzePhoto(photo, {
      env,
      fetcher: async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: '{"fraud":true}' } }] })),
    }),
    /invalid_output/,
  );
  let attempts = 0;
  await assert.rejects(
    analyzePhoto(photo, {
      env,
      fetcher: async () => {
        attempts++;
        return new Response('{}', { status: 503 });
      },
    }),
    /model_unavailable/,
  );
  assert.equal(attempts, 2);
});
