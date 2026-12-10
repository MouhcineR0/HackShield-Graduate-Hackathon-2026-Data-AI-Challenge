import { readFile } from 'node:fs/promises';
import { basename, dirname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
const dataset = resolve(ROOT, 'data/synthetic-dataset');
const readJSON = async (path) => JSON.parse(await readFile(path, 'utf8'));

export async function listSamples() {
  const claims = await readJSON(resolve(dataset, 'claims.json'));
  return claims.map((c) => ({
    claim_id: c.claim_id,
    incident: c.incident,
    estimated_amount_eur: c.estimated_amount_eur,
    attachment_count: c.attachments.length,
  }));
}

export async function loadSample(id) {
  const claims = await readJSON(resolve(dataset, 'claims.json'));
  const claim = claims.find((c) => c.claim_id === id);
  if (!claim) throw new Error('Sample not found');
  const policies = await readJSON(resolve(dataset, 'policies.json'));
  const attachments = [];
  for (const path of claim.attachments) {
    const absolute = resolve(dataset, path);
    const rel = relative(resolve(ROOT, 'data'), absolute);
    if (rel.startsWith('..') || isAbsolute(rel))
      throw new Error('Sample attachment outside data directory');
    attachments.push({
      name: basename(absolute),
      base64: (await readFile(absolute)).toString('base64'),
    });
  }
  return {
    claim,
    policy: policies.find((p) => p.policy_id === claim.policy_id),
    contract: await readFile(resolve(dataset, 'contracts/auto-policy-synthetic.md'), 'utf8'),
    attachments,
  };
}

export function perturbBundle(bundle, perturbation) {
  const copy = structuredClone(bundle);
  if (perturbation === 'missing_document')
    copy.attachments = copy.attachments.filter((a) => !/\.(txt|pdf)$/i.test(a.name));
  else if (perturbation === 'unreadable_image') {
    const index = copy.attachments.findIndex((a) => /\.(svg|png|jpg|jpeg|webp)$/i.test(a.name));
    if (index !== -1)
      copy.attachments[index] = {
        name: 'unreadable.png',
        base64: Buffer.from('not an image').toString('base64'),
      };
    else
      copy.attachments.push({
        name: 'unreadable.png',
        base64: Buffer.from('not an image').toString('base64'),
      });
  } else if (perturbation === 'date_conflict') copy.claim.incident.date = '2026-11-25';
  else if (perturbation && perturbation !== 'none') throw new Error('Unknown perturbation');
  return copy;
}
