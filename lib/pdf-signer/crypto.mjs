// Envelope encryption and token hashing for Open Doors PDF Signer.
// AES-256-GCM at rest. Tokens are stored only as SHA-256 hashes.

import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

export function parseEncryptionKey(value) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error('PDF_SIGNER_ENCRYPTION_KEY is missing.');
  }
  const trimmed = value.trim();
  let key;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) key = Buffer.from(trimmed, 'hex');
  else key = Buffer.from(trimmed, 'base64');
  if (key.length !== KEY_BYTES) {
    throw new Error('PDF_SIGNER_ENCRYPTION_KEY must be 32 bytes (base64 or 64 hex characters).');
  }
  return key;
}

export function generateEncryptionKey() {
  return randomBytes(KEY_BYTES).toString('base64');
}

export function encryptBytes(plain, key) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]);
}

export function decryptBytes(payload, key) {
  const buf = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
  if (buf.length < IV_BYTES + TAG_BYTES) throw new Error('Encrypted envelope is truncated.');
  const iv = buf.subarray(0, IV_BYTES);
  const tag = buf.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const ciphertext = buf.subarray(IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function encryptJson(value, key) {
  return encryptBytes(Buffer.from(JSON.stringify(value), 'utf8'), key);
}

export function decryptJson(payload, key) {
  return JSON.parse(decryptBytes(payload, key).toString('utf8'));
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}

export function hashToken(token) {
  return createHash('sha256').update(String(token), 'utf8').digest('hex');
}

export function tokensMatch(token, expectedHash) {
  if (typeof token !== 'string' || typeof expectedHash !== 'string') return false;
  const actual = Buffer.from(hashToken(token), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function newId() {
  return randomBytes(16).toString('hex');
}
