import { describe, expect, it } from 'vitest';
import { SHARED_PACKAGE_VERSION } from './index.js';

describe('@noteboard/shared', () => {
  it('exports package version placeholder', () => {
    expect(SHARED_PACKAGE_VERSION).toBe('0.1.0');
  });
});
