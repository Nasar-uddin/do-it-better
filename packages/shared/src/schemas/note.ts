import { z } from 'zod';
import { ActorRefSchema } from './actor.js';
import {
  AudienceSchema,
  CardClaimSchema,
  CardCodeContextSchema,
  CustomFieldsMapSchema,
  HandoffStateSchema,
  PrioritySchema,
} from './notePrimitives.js';

export const NoteCardSchema = z.object({
  id: z.string().min(1),
  boardId: z.string().min(1),
  columnId: z.string().min(1),
  order: z.number().int().nonnegative(),
  title: z.string().min(1),
  markdown: z.string(),
  version: z.number().int().positive(),
  author: ActorRefSchema,
  assignee: ActorRefSchema.optional(),
  audience: AudienceSchema,
  handoffState: HandoffStateSchema,
  priority: PrioritySchema,
  color: z.string().min(1).optional(),
  tags: z.array(z.string().min(1)),
  customFields: CustomFieldsMapSchema.optional(),
  claimedBy: CardClaimSchema.optional(),
  linkedNoteIds: z.array(z.string().min(1)),
  codeContext: CardCodeContextSchema.optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const NoteRevisionSchema = z.object({
  id: z.string().min(1),
  noteId: z.string().min(1),
  version: z.number().int().positive(),
  title: z.string().min(1),
  markdown: z.string(),
  author: ActorRefSchema,
  summary: z.string().optional(),
  createdAt: z.string().datetime(),
});

export type NoteCard = z.infer<typeof NoteCardSchema>;
export type NoteRevision = z.infer<typeof NoteRevisionSchema>;
