import { describe, expect, it } from 'vitest';
import { NoteboardService } from './application/index.ts';
import { InMemoryStorageAdapter, createSeedDataset } from './infrastructure/index.ts';

describe('NoteboardService (apps/web baseline)', () => {
  it('loads seeded boards through StorageAdapter', async () => {
    const service = new NoteboardService(new InMemoryStorageAdapter(createSeedDataset()));
    const boards = await service.listBoards();
    expect(boards).toHaveLength(1);
    expect(boards[0]?.title).toBe('Human + Agent Noteboard');
  });
});
