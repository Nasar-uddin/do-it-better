import { InMemoryStorageAdapter } from './inMemoryAdapter.js';
import { runStorageAdapterContractTests } from './testing/storageAdapterContract.js';

runStorageAdapterContractTests('InMemoryStorageAdapter', (seed) => ({
  adapter: new InMemoryStorageAdapter(seed),
}));
