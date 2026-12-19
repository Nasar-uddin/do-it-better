import { z } from 'zod';

export const AudienceSchema = z.enum(['human', 'agent', 'shared']);

export const HandoffStateSchema = z.enum([
  'none',
  'needs_agent',
  'agent_working',
  'needs_human_review',
  'blocked',
  'approved',
]);

export const PrioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);

export const RelatedFileRefSchema = z.object({
  path: z.string().min(1),
  startLine: z.number().int().positive().optional(),
  endLine: z.number().int().positive().optional(),
});

export const VerificationStatusSchema = z.enum(['untested', 'passing', 'failing']);

/** Populated only on boards with kind === 'coding_project'. */
export const CardCodeContextSchema = z.object({
  branch: z.string().min(1).optional(),
  relatedFiles: z.array(RelatedFileRefSchema).optional(),
  commitShas: z.array(z.string().min(1)).optional(),
  prUrl: z.string().url().optional(),
  verificationCommand: z.string().min(1).optional(),
  verificationStatus: VerificationStatusSchema.optional(),
});

export const CardClaimSchema = z.object({
  agentId: z.string().min(1),
  expiresAt: z.string().datetime(),
});

export type Audience = z.infer<typeof AudienceSchema>;
export type HandoffState = z.infer<typeof HandoffStateSchema>;
export type Priority = z.infer<typeof PrioritySchema>;
export type RelatedFileRef = z.infer<typeof RelatedFileRefSchema>;
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;
export type CardCodeContext = z.infer<typeof CardCodeContextSchema>;
export type CardClaim = z.infer<typeof CardClaimSchema>;
