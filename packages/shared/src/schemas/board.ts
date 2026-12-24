import { z } from 'zod';
import {
  CustomFieldDefinitionSchema,
  HandoffStateSchema,
} from './notePrimitives.js';

export const BoardKindSchema = z.enum(['general', 'coding_project']);

export const ColumnSchema = z.object({
  id: z.string().min(1),
  boardId: z.string().min(1),
  title: z.string().min(1),
  order: z.number().int().nonnegative(),
  wipLimit: z.number().int().positive().optional(),
  color: z.string().min(1).optional(),
  defaultHandoffState: HandoffStateSchema.optional(),
});

export const BoardSchema = z.object({
  id: z.string().min(1),
  workspaceId: z.string().min(1),
  projectSpaceId: z.string().min(1).optional(),
  kind: BoardKindSchema.default('general'),
  title: z.string().min(1),
  description: z.string().optional(),
  requireAgentApproval: z.boolean(),
  columns: z.array(ColumnSchema),
  customFields: z.array(CustomFieldDefinitionSchema).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type BoardKind = z.infer<typeof BoardKindSchema>;
export type Column = z.infer<typeof ColumnSchema>;
export type Board = z.infer<typeof BoardSchema>;
