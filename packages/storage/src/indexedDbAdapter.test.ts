import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { DomainEvent } from '@noteboard/shared';
import { IndexedDbAdapter } from './indexedDbAdapter.js';
import {
  CONTRACT_AGENT,
  CONTRACT_HUMAN,
  createContractSeed,
  runStorageAdapterContractTests,
} from './testing/storageAdapterContract.js';

let testDbCounter = 0;

function uniqueDbName(): string {
  testDbCounter += 1;
  return `noteboard-test-${Date.now()}-${testDbCounter}`;
}

runStorageAdapterContractTests('IndexedDbAdapter', (seed) => {
  const dbName = uniqueDbName();
  const adapter = new IndexedDbAdapter({ dbName, seed });
  return {
    adapter,
    cleanup: async () => {
      await adapter.close();
      indexedDB.deleteDatabase(dbName);
    },
  };
});

describe('IndexedDbAdapter persistence and cross-tab sync', () => {
  it('persists edits across adapter reopen and does not re-seed over existing data', async () => {
    const dbName = uniqueDbName();
    const first = new IndexedDbAdapter({ dbName, seed: createContractSeed() });

    await first.updateNote({
      noteId: 'note-seed',
      expectedVersion: 1,
      actor: CONTRACT_HUMAN,
      title: 'Persisted Title',
      markdown: 'Persisted body.',
    });
    await first.close();

    const reopened = new IndexedDbAdapter({ dbName, seed: createContractSeed() });
    const note = await reopened.getNote('note-seed');
    expect(note?.title).toBe('Persisted Title');
    expect(note?.version).toBe(2);
    expect(await reopened.listBoards()).toHaveLength(1);

    await reopened.close();
    indexedDB.deleteDatabase(dbName);
  });

  it('broadcasts live mutations to another tab via BroadcastChannel', async () => {
    const dbName = uniqueDbName();
    const channelName = `noteboard-sync-${dbName}`;
    const tabA = new IndexedDbAdapter({ dbName, channelName, seed: createContractSeed() });
    const tabB = new IndexedDbAdapter({ dbName, channelName });

    const receivedByB: DomainEvent[] = [];
    const received = new Promise<DomainEvent>((resolve) => {
      tabB.subscribe('board-1', (event) => {
        receivedByB.push(event);
        resolve(event);
      });
    });

    const created = await tabA.createNote({
      boardId: 'board-1',
      columnId: 'col-backlog',
      title: 'Cross-tab note',
      markdown: 'Created in tab A.',
      author: CONTRACT_AGENT,
      audience: 'human',
    });

    const event = await received;
    expect(event.type).toBe('note.created');
    expect(event.noteId).toBe(created.id);
    expect(receivedByB).toHaveLength(1);

    // Verify tab B can also read the persisted note from IndexedDB
    const noteInB = await tabB.getNote(created.id);
    expect(noteInB?.title).toBe('Cross-tab note');

    await tabA.close();
    await tabB.close();
    indexedDB.deleteDatabase(dbName);
  });
});
