import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function encryptionKey() {
  const raw = process.env.LLM_ENCRYPTION_KEY || '';
  if (!/^[a-f0-9]{64}$/i.test(raw)) {
    throw new Error('LLM_ENCRYPTION_KEY wajib berupa 64 karakter hex (32 byte).');
  }
  return Buffer.from(raw, 'hex');
}

export function encryptLLMKey(plaintext) {
  if (typeof plaintext !== 'string' || plaintext.length < 20 || plaintext.length > 512) {
    throw new Error('Format API key tidak valid.');
  }
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), nonce);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return ['v1', nonce.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join(':');
}

export function decryptLLMKey(payload) {
  const [version, nonce, tag, ciphertext, extra] = String(payload || '').split(':');
  if (version !== 'v1' || !nonce || !tag || !ciphertext || extra) throw new Error('Format ciphertext LLM tidak valid.');
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(nonce, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64url')), decipher.final()]).toString('utf8');
}
