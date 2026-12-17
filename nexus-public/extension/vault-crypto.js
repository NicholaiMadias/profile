// Nexus Vault cryptography. Runs only on the user's device with the WebCrypto API.
//
// Two-secret key derivation (master password + Secret Key), in the style of the
// design plan's zero-knowledge model:
//   passwordBits = PBKDF2-SHA256(masterPassword, salt, iterations)
//   secretBits   = HKDF-SHA256(SecretKey, salt, "nexus-vault/secret-key/v1")
//   KEK          = AES-256-GCM key from (passwordBits XOR secretBits)
// The KEK wraps a random 256-bit vault key. Every item is encrypted separately
// with the vault key using AES-256-GCM, a random 96-bit nonce and the item ID as
// additional data. Nothing here is ever sent anywhere: callers store only the
// ciphertext envelope this module returns.
//
// The KDF is recorded in the vault header so it can be upgraded (for example to
// Argon2id through a reviewed WASM build) without breaking existing vaults.

export const VAULT_FORMAT = 'nexus-vault';
export const VAULT_VERSION = 1;
export const DEFAULT_KDF = Object.freeze({ name: 'PBKDF2-SHA256', iterations: 600000 });
export const MIN_MASTER_PASSWORD_LENGTH = 12;
const SECRET_KEY_PREFIX = 'NX1';
const BASE32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0, 1
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function subtle() {
  if (!globalThis.crypto?.subtle) throw new Error('This browser does not provide WebCrypto.');
  return globalThis.crypto.subtle;
}

export function randomBytes(length) {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export function toBase64(bytes) {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(text) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) throw new Error('Vault data is damaged.');
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

// A Secret Key holds 130 random bits as 26 base32 characters, shown in groups.
export function generateSecretKey() {
  const bytes = randomBytes(26);
  const characters = Array.from(bytes, byte => BASE32[byte & 31]).join('');
  return `${SECRET_KEY_PREFIX}-${characters.match(/.{1,5}/g).join('-')}`;
}

export function normalizeSecretKey(value) {
  const compact = String(value || '').toUpperCase().replace(/[\s-]/g, '');
  if (!compact.startsWith(SECRET_KEY_PREFIX)) throw new Error('Enter the Secret Key from your Emergency Kit.');
  const body = compact.slice(SECRET_KEY_PREFIX.length);
  if (body.length !== 26 || [...body].some(character => !BASE32.includes(character))) {
    throw new Error('That Secret Key is not valid. Check it against your Emergency Kit.');
  }
  return `${SECRET_KEY_PREFIX}-${body.match(/.{1,5}/g).join('-')}`;
}

function validateKdf(kdf) {
  if (!kdf || kdf.name !== 'PBKDF2-SHA256' || !Number.isInteger(kdf.iterations)
      || kdf.iterations < 100000 || kdf.iterations > 10000000) {
    throw new Error('This vault uses an unsupported key derivation setting.');
  }
}

async function deriveKeyEncryptionKey(masterPassword, secretKey, salt, kdf) {
  validateKdf(kdf);
  if (typeof masterPassword !== 'string' || !masterPassword) throw new Error('Enter your master password.');
  const normalizedKey = normalizeSecretKey(secretKey);
  const passwordMaterial = await subtle().importKey('raw', encoder.encode(masterPassword.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const passwordBits = new Uint8Array(await subtle().deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: kdf.iterations }, passwordMaterial, 256));
  const secretMaterial = await subtle().importKey('raw', encoder.encode(normalizedKey), 'HKDF', false, ['deriveBits']);
  const secretBits = new Uint8Array(await subtle().deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info: encoder.encode('nexus-vault/secret-key/v1') }, secretMaterial, 256));
  const combined = passwordBits.map((byte, index) => byte ^ secretBits[index]);
  passwordBits.fill(0);
  secretBits.fill(0);
  const key = await subtle().importKey('raw', combined, 'AES-GCM', false, ['wrapKey', 'unwrapKey']);
  combined.fill(0);
  return key;
}

function headerAdditionalData(header) {
  return encoder.encode(`${VAULT_FORMAT}/${header.version}/${header.vaultId}`);
}

async function wrapVaultKey(vaultKey, masterPassword, secretKey, header) {
  const kek = await deriveKeyEncryptionKey(masterPassword, secretKey, fromBase64(header.salt), header.kdf);
  const iv = randomBytes(12);
  const wrapped = await subtle().wrapKey('raw', vaultKey, kek,
    { name: 'AES-GCM', iv, additionalData: headerAdditionalData(header) });
  return { wrappedKeyIv: toBase64(iv), wrappedKey: toBase64(wrapped) };
}

/**
 * Create a new empty vault. Returns the public header (safe to store and sync),
 * the unlocked vault key (keep in memory only) and the new Secret Key (show it
 * once as an Emergency Kit and keep it on this device).
 */
export async function createVault(masterPassword, { kdf = DEFAULT_KDF, secretKey = generateSecretKey(), now = Date.now() } = {}) {
  if (typeof masterPassword !== 'string' || masterPassword.length < MIN_MASTER_PASSWORD_LENGTH) {
    throw new Error(`Use a master password of at least ${MIN_MASTER_PASSWORD_LENGTH} characters.`);
  }
  const header = {
    format: VAULT_FORMAT, version: VAULT_VERSION, vaultId: globalThis.crypto.randomUUID(),
    kdf: { ...kdf }, salt: toBase64(randomBytes(16)), createdAt: now, keyUpdatedAt: now,
  };
  const extractable = await subtle().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  Object.assign(header, await wrapVaultKey(extractable, masterPassword, secretKey, header));
  const vaultKey = await unlockVault(header, masterPassword, secretKey);
  return { header, vaultKey, secretKey: normalizeSecretKey(secretKey) };
}

export function validateHeader(header) {
  if (!header || header.format !== VAULT_FORMAT || header.version !== VAULT_VERSION
      || typeof header.vaultId !== 'string' || typeof header.wrappedKey !== 'string'
      || typeof header.wrappedKeyIv !== 'string' || typeof header.salt !== 'string') {
    throw new Error('This is not a Nexus Vault file, or it was made by a newer version.');
  }
  validateKdf(header.kdf);
  return header;
}

/** Unlock with both secrets. Throws a plain message when either is wrong. */
export async function unlockVault(header, masterPassword, secretKey, { extractable = false } = {}) {
  validateHeader(header);
  const kek = await deriveKeyEncryptionKey(masterPassword, secretKey, fromBase64(header.salt), header.kdf);
  try {
    return await subtle().unwrapKey('raw', fromBase64(header.wrappedKey), kek,
      { name: 'AES-GCM', iv: fromBase64(header.wrappedKeyIv), additionalData: headerAdditionalData(header) },
      { name: 'AES-GCM', length: 256 }, extractable, ['encrypt', 'decrypt']);
  } catch {
    throw new Error('The master password or Secret Key is incorrect.');
  }
}

/** Re-wrap the same vault key under a new master password. Items stay as they are. */
export async function changeMasterPassword(header, currentPassword, newPassword, secretKey, { now = Date.now() } = {}) {
  if (typeof newPassword !== 'string' || newPassword.length < MIN_MASTER_PASSWORD_LENGTH) {
    throw new Error(`Use a master password of at least ${MIN_MASTER_PASSWORD_LENGTH} characters.`);
  }
  const extractable = await unlockVault(header, currentPassword, secretKey, { extractable: true });
  const next = { ...header, salt: toBase64(randomBytes(16)), keyUpdatedAt: now };
  Object.assign(next, await wrapVaultKey(extractable, newPassword, secretKey, next));
  return next;
}

function itemAdditionalData(vaultId, itemId) {
  return encoder.encode(`${VAULT_FORMAT}/item/${vaultId}/${itemId}`);
}

export async function encryptItem(vaultKey, vaultId, item) {
  if (!item || typeof item.id !== 'string') throw new Error('Item is missing an ID.');
  const iv = randomBytes(12);
  const ciphertext = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: itemAdditionalData(vaultId, item.id) },
    vaultKey, encoder.encode(JSON.stringify(item)));
  return { id: item.id, updatedAt: item.updatedAt, iv: toBase64(iv), data: toBase64(ciphertext) };
}

export async function decryptItem(vaultKey, vaultId, record) {
  try {
    const plaintext = await subtle().decrypt(
      { name: 'AES-GCM', iv: fromBase64(record.iv), additionalData: itemAdditionalData(vaultId, record.id) },
      vaultKey, fromBase64(record.data));
    const item = JSON.parse(decoder.decode(plaintext));
    if (item.id !== record.id) throw new Error('mismatch');
    return item;
  } catch {
    throw new Error('A vault item could not be decrypted. The file may be damaged.');
  }
}
