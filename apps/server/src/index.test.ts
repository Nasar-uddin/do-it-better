import { describe, expect, it } from 'vitest';
import { SERVER_PACKAGE_VERSION } from './index.js';

describe('@noteboard/server', () => {
  it('exports package version placeholder', () => {
    expect(SERVER_PACKAGE_VERSION).toBe('0.1.0');
  });
});
