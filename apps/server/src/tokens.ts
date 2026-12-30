import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const TOKEN_PREFIX = 'nb_';
const TOKEN_RANDOM_BYTES = 32;
const DISPLAY_PREFIX_LENGTH = 10;

export interface GeneratedToken {
  plainToken: string;
  tokenHash: string;
  tokenPrefix: string;
}

/** Computes a lowercase hex SHA-256 digest of a raw Bearer token. */
export function hashToken(plainToken: string): string {
  return createHash('sha256').update(plainToken, 'utf8').digest('hex');
}

/** Generates a cryptographically strong opaque token and its SHA-256 hash. */
export function generateAgentToken(): GeneratedToken {
  const secret = randomBytes(TOKEN_RANDOM_BYTES).toString('base64url');
  const plainToken = `${TOKEN_PREFIX}${secret}`;
  return {
    plainToken,
    tokenHash: hashToken(plainToken),
    tokenPrefix: plainToken.slice(0, DISPLAY_PREFIX_LENGTH),
  };
}

/** Constant-time verification of a plaintext token against a stored SHA-256 hex digest. */
export function verifyTokenHash(plainToken: string, expectedHash: string): boolean {
  const actualHex = hashToken(plainToken);
  const actualBuf = Buffer.from(actualHex, 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(actualBuf, expectedBuf);
}
