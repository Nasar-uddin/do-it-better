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

export const CustomFieldTypeSchema = z.enum([
  'text',
  'number',
  'date',
  'checkbox',
  'select',
  'url',
  'duration',
]);

/**
 * Duration values are stored as non-negative minutes so sorting and formatting stay exact.
 */
export const CustomFieldValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

export const CustomFieldDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: CustomFieldTypeSchema,
  options: z.array(z.string().min(1)).optional(),
  defaultValue: CustomFieldValueSchema.optional(),
});

export const CustomFieldsMapSchema = z.record(z.string(), CustomFieldValueSchema);

export type Audience = z.infer<typeof AudienceSchema>;
export type HandoffState = z.infer<typeof HandoffStateSchema>;
export type Priority = z.infer<typeof PrioritySchema>;
export type RelatedFileRef = z.infer<typeof RelatedFileRefSchema>;
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;
export type CardCodeContext = z.infer<typeof CardCodeContextSchema>;
export type CardClaim = z.infer<typeof CardClaimSchema>;
export type CustomFieldType = z.infer<typeof CustomFieldTypeSchema>;
export type CustomFieldDefinition = z.infer<typeof CustomFieldDefinitionSchema>;
export type CustomFieldValue = z.infer<typeof CustomFieldValueSchema>;
export type CustomFieldsMap = z.infer<typeof CustomFieldsMapSchema>;
