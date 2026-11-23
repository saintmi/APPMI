import { afterEach, describe, expect, it } from 'vitest';
import { decryptLLMKey, encryptLLMKey } from '../api/_lib/llm-crypto.js';

const original = process.env.LLM_ENCRYPTION_KEY;
const key = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
afterEach(() => {
  if (original === undefined) delete process.env.LLM_ENCRYPTION_KEY;
  else process.env.LLM_ENCRYPTION_KEY = original;
});

describe('LLM key encryption', () => {
  it('encrypts with authenticated AES-256-GCM and decrypts the key', () => {
    process.env.LLM_ENCRYPTION_KEY = key;
    const secret = 'AIzaSySyntheticTestKey0123456789';
    const encrypted = encryptLLMKey(secret);
    expect(encrypted).not.toContain(secret);
    expect(encrypted.startsWith('v1:')).toBe(true);
    expect(decryptLLMKey(encrypted)).toBe(secret);
  });

  it('uses a fresh nonce for each encryption', () => {
    process.env.LLM_ENCRYPTION_KEY = key;
    const secret = 'AIzaSySyntheticTestKey0123456789';
    expect(encryptLLMKey(secret)).not.toBe(encryptLLMKey(secret));
  });

  it('rejects missing or malformed encryption configuration', () => {
    delete process.env.LLM_ENCRYPTION_KEY;
    expect(() => encryptLLMKey('AIzaSySyntheticTestKey0123456789')).toThrow(/LLM_ENCRYPTION_KEY/);
    process.env.LLM_ENCRYPTION_KEY = 'short';
    expect(() => encryptLLMKey('AIzaSySyntheticTestKey0123456789')).toThrow(/LLM_ENCRYPTION_KEY/);
  });

  it('rejects tampered ciphertext and malformed keys', () => {
    process.env.LLM_ENCRYPTION_KEY = key;
    const encrypted = encryptLLMKey('AIzaSySyntheticTestKey0123456789');
    const parts = encrypted.split(':');
    parts[3] = Buffer.from('tampered').toString('base64url');
    expect(() => decryptLLMKey(parts.join(':'))).toThrow();
    expect(() => encryptLLMKey('short')).toThrow(/Format API key/);
  });
});
