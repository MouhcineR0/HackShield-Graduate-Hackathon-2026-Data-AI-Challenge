// This version implements the supplied synthetic policy only. Clause IDs alone
// are never sufficient authority to apply a rule to a different contract.
export const PROFILE = {
  'C-01':
    'Collision damage is covered when the incident occurs between the policy effective dates and the reported damage is consistent with the declared event.',
  'C-02':
    'Mechanical failure without an insured collision is excluded from `collision_damage` coverage.',
  'C-03':
    'The claimant must provide a description of the incident and reasonable evidence of the damage. Missing evidence does not prove fraud; it requires human review.',
  'C-04':
    'Material contradictions between the declared date, the damage description, the repair estimate and available history require a fraud review. A fraud signal is not, by itself, proof of fraud.',
  'C-05':
    'When a covered claim is accepted, the deductible stated in the policy is subtracted from the eligible repair amount.',
};
const normalize = (s) => s.replace(/\s+/g, ' ').trim();
export function parseContract(text) {
  const clauses = [
    ...text.matchAll(
      /^##\s+Clause\s+(C-\d+)\s*-\s*([^\r\n]+)\r?\n([\s\S]*?)(?=^##\s|$(?![\s\S]))/gm,
    ),
  ].map((m) => ({
    clause_id: m[1],
    evidence_id: `ev-contract-${m[1].toLowerCase()}`,
    title: m[2].trim(),
    text: m[3].trim(),
  }));
  if (new Set(clauses.map((c) => c.clause_id)).size !== clauses.length)
    throw new Error('Duplicate contract clause identifiers');
  const verified =
    clauses.length === 5 &&
    Object.entries(PROFILE).every(([id, body]) =>
      clauses.some((c) => c.clause_id === id && normalize(c.text) === normalize(body)),
    );
  return { clauses, verified };
}

export function retrieveClauses(store) {
  const type = store.evidences.find((e) => e.attributes.field === 'incident_type')?.attributes
    .value;
  const ids =
    type === 'mechanical_failure'
      ? ['C-02']
      : type === 'collision'
        ? ['C-01', 'C-03', 'C-04', 'C-05']
        : ['C-03'];
  return store.clauses.filter((c) => ids.includes(c.clause_id));
}
