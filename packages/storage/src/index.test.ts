import { describe, expect, it } from 'vitest';
import { STORAGE_PACKAGE_VERSION } from './index.js';

describe('@noteboard/storage', () => {
  it('exports package version placeholder', () => {
    expect(STORAGE_PACKAGE_VERSION).toBe('0.1.0');
  });
});
