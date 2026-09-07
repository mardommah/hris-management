/**
 * Password hashing utilities using Web Crypto API.
 * Compatible with Cloudflare Workers runtime (no Node.js built-ins required).
 *
 * Uses PBKDF2 with SHA-256: 100,000 iterations, 32-byte key, 16-byte salt.
 * Hash format: "pbkdf2:<iterations>:<hex_salt>:<hex_key>"
 */

const ITERATIONS = 100_000;
const KEY_LENGTH = 32; // bytes
const SALT_LENGTH = 16; // bytes
const HASH_ALG = 'SHA-256';

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBuf(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<ArrayBuffer> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  return crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: HASH_ALG,
    },
    keyMaterial,
    KEY_LENGTH * 8,
  );
}

/**
 * Hash a plain-text password. Returns a storable string.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const key = await deriveKey(password, salt, ITERATIONS);
  return `pbkdf2:${ITERATIONS}:${bufToHex(salt)}:${bufToHex(key)}`;
}

/**
 * Verify a plain-text password against a stored hash.
 * Supports both the new PBKDF2 format and bcryptjs hashes (legacy migration path).
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (stored.startsWith('pbkdf2:')) {
    const parts = stored.split(':');
    if (parts.length !== 4) return false;
    const iterations = parseInt(parts[1], 10);
    const salt = hexToBuf(parts[2]);
    const expectedKey = parts[3];
    const derivedKey = await deriveKey(password, salt, iterations);
    return bufToHex(derivedKey) === expectedKey;
  }

  // Legacy bcryptjs hash — use dynamic import so it only runs in environments
  // that support it (e.g. during a one-time migration script outside of Workers).
  try {
    const bcrypt = await import('bcryptjs');
    return bcrypt.compare(password, stored);
  } catch {
    console.error('verifyPassword: unsupported hash format and bcryptjs unavailable');
    return false;
  }
}
