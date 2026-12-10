import { z } from 'zod';

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Must be a real calendar date');
const money = z.number().finite().min(0).max(100_000_000);
export const Claim = z.object({
  claim_id: z.string().min(1).max(100),
  policy_id: z.string().min(1).max(100),
  incident: z.object({
    date: isoDate,
    type: z.string().min(1).max(80),
    description: z.string().min(5).max(6000),
  }),
  estimated_amount_eur: money,
});
export const Policy = z
  .object({
    policy_id: z.string().min(1).max(100),
    effective_from: isoDate,
    effective_to: isoDate,
    coverage: z.array(z.string().max(100)).min(1).max(30),
    deductible_eur: money,
  })
  .refine((p) => p.effective_from <= p.effective_to, 'Policy dates are reversed');
export const Attachment = z.object({
  name: z
    .string()
    .min(1)
    .max(200)
    .refine((s) => !/[\\/\x00-\x1f]/.test(s), 'Use a filename, not a path'),
  base64: z
    .string()
    .max(8_000_000)
    .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
});
export const Bundle = z.object({
  claim: Claim,
  policy: Policy,
  contract: z.string().min(20).max(100_000),
  attachments: z.array(Attachment).max(12),
});
export const Evidence = z.object({
  evidence_id: z.string().regex(/^ev-[a-z0-9-]+$/),
  source_type: z.enum(['form', 'image', 'pdf', 'audio', 'contract']),
  source_ref: z.string(),
  claim: z.string().min(1),
  confidence: z.number().min(0).max(1),
  attributes: z.record(z.string(), z.unknown()),
});
export const Signal = z.object({
  code: z.string(),
  description: z.string(),
  contribution: z.number().min(0).max(1),
  evidence_ids: z.array(z.string()).min(1),
});
export const Store = z.object({
  claim_id: z.string(),
  domain: z.literal('auto'),
  evidences: z.array(Evidence),
  fraud: z.object({
    score: z.number().min(0).max(1),
    signals: z.array(z.string()),
    details: z.array(Signal),
    assessment: z.enum(['complete', 'incomplete']),
    threshold: z.number(),
  }),
  consistency: z.object({
    status: z.enum(['consistent', 'ambiguous', 'inconsistent']),
    issues: z.array(z.string()),
  }),
  errors: z.array(
    z.object({
      code: z.string(),
      stage: z.string(),
      message: z.string(),
      source_ref: z.string().optional(),
    }),
  ),
  clauses: z.array(
    z.object({
      clause_id: z.string(),
      evidence_id: z.string(),
      title: z.string(),
      text: z.string(),
    }),
  ),
  contract_profile_verified: z.boolean(),
});
export const Decision = z.object({
  claim_id: z.string(),
  decision: z.enum(['covered', 'not_covered', 'undetermined']),
  route: z.enum(['automatic', 'human_review', 'fraud_review']),
  fraud_score: z.number().min(0).max(1),
  fraud_risk: z.enum(['low', 'medium', 'high', 'unknown']),
  fraud_signals: z.array(Signal),
  eligible_amount_eur: money.nullable(),
  citations: z.array(z.string()),
  clause_citations: z.array(z.string()),
  reasons: z.array(
    z.object({
      code: z.string(),
      text: z.string(),
      evidence_ids: z.array(z.string()).min(1),
      clause_ids: z.array(z.string()),
    }),
  ),
  confidence: z.number().min(0).max(1),
  confidence_basis: z.string(),
  needs_human_review: z.boolean(),
  explanation: z.string(),
  next_actions: z.array(z.string()),
  letter: z.string(),
});

export const VisionOutput = z
  .object({
    damage_visible: z.boolean().nullable(),
    regions: z.array(z.enum(['left', 'right', 'front', 'rear', 'unknown'])).max(5),
    damage_types: z
      .array(
        z.enum([
          'dent',
          'scratch',
          'broken_glass',
          'missing_part',
          'puncture',
          'tear',
          'broken_light',
        ]),
      )
      .max(7),
    description: z.string().min(5).max(1500),
    confidence: z.number().min(0).max(1),
    quality: z.enum(['usable', 'unusable']),
  })
  .strict();

export const VisionChecklist = VisionOutput.omit({ damage_types: true })
  .extend({
    damage_checks: z
      .object({
        dent: z.boolean(),
        scratch: z.boolean(),
        broken_glass: z.boolean(),
        missing_part: z.boolean(),
        puncture: z.boolean(),
        tear: z.boolean(),
        broken_light: z.boolean(),
      })
      .strict(),
  })
  .strict();
