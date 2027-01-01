import { join } from 'node:path';
import { parseEncryptionKey } from './crypto.mjs';
import { createEnvelopeService } from './envelope.mjs';
import { createEncryptedStore } from './store-encrypted.mjs';
import { createFsStore } from './store-fs.mjs';
import { createBlobStore } from './store-blob.mjs';
import { retentionDays } from './limits.mjs';

export function envelopeStoreFromEnv(env = process.env) {
  if (env.BLOB_READ_WRITE_TOKEN) return createBlobStore(env.BLOB_READ_WRITE_TOKEN);
  if (env.PDF_SIGNER_DATA_DIR || env.PDF_SIGNER_ALLOW_FS === '1') {
    return createFsStore(env.PDF_SIGNER_DATA_DIR || join(process.cwd(), '.pdf-signer-data'));
  }
  return null;
}

export function createRuntime(env = process.env) {
  const store = envelopeStoreFromEnv(env);
  if (!store) {
    return {
      ready: false,
      reason: 'Envelope storage is not configured. Set BLOB_READ_WRITE_TOKEN, or PDF_SIGNER_ALLOW_FS=1 for local development.',
    };
  }
  let key;
  try {
    key = parseEncryptionKey(env.PDF_SIGNER_ENCRYPTION_KEY);
  } catch (error) {
    return { ready: false, reason: error.message };
  }
  const encrypted = createEncryptedStore(store, key);
  return {
    ready: true,
    storeKind: encrypted.kind,
    retentionDays: retentionDays(env.PDF_SIGNER_RETENTION_DAYS),
    service: createEnvelopeService({ store: encrypted, retention: retentionDays(env.PDF_SIGNER_RETENTION_DAYS) }),
    cronSecret: env.PDF_SIGNER_CRON_SECRET || env.CRON_SECRET || '',
  };
}
