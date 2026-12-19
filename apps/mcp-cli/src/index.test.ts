import { describe, expect, it } from 'vitest';
import { MCP_CLI_PACKAGE_VERSION } from './index.js';

describe('@noteboard/mcp-cli', () => {
  it('exports package version placeholder', () => {
    expect(MCP_CLI_PACKAGE_VERSION).toBe('0.1.0');
  });
});
