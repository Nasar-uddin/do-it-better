/**
 * @noteboard/storage — canonical StorageAdapter port, domain errors, and storage backends.
 */
export const STORAGE_PACKAGE_VERSION = '0.1.0';

export * from './errors.js';
export * from './storageAdapter.js';
export * from './inMemoryAdapter.js';
export * from './indexedDbAdapter.js';
export * from './noteboardService.js';
