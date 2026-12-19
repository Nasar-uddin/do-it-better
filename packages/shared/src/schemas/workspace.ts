import { z } from 'zod';

export const WorkspaceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

/** Optional coding project container layered on top of standard workspaces. */
export const ProjectSpaceSchema = z.object({
  id: z.string().min(1),
  workspaceId: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens.'),
  name: z.string().min(1),
  description: z.string().optional(),
  repoUrl: z.string().url().optional(),
  localSyncPath: z.string().min(1).optional(),
  syncEnabled: z.boolean(),
  defaultBranch: z.string().min(1).optional(),
  contextDocIds: z.array(z.string().min(1)),
  boardIds: z.array(z.string().min(1)),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Workspace = z.infer<typeof WorkspaceSchema>;
export type ProjectSpace = z.infer<typeof ProjectSpaceSchema>;
