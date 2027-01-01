import { decryptBytes, encryptBytes } from './crypto.mjs';

export function createEncryptedStore(inner, key) {
  return {
    kind: `${inner.kind}+aes-256-gcm`,
    async get(id) {
      const payload = await inner.get(id);
      if (!payload) return null;
      return decryptBytes(payload, key);
    },
    async put(id, bytes) {
      await inner.put(id, encryptBytes(Buffer.from(bytes), key));
    },
    async delete(id) {
      await inner.delete(id);
    },
    async list() {
      return inner.list();
    },
  };
}
