import { join } from 'node:path';
import { parseEncryptionKey } from '../pdf-signer/crypto.mjs';
import { createBillingService } from '../pdf-signer/billing.mjs';
import { createBlobRecords, createFsRecords } from '../pdf-signer/record-store.mjs';
import { createStripeClient } from '../pdf-signer/stripe.mjs';
import { createArcadeService } from './service.mjs';

function recordsFromEnv(env) {
  if (env.BLOB_READ_WRITE_TOKEN) return createBlobRecords(env.BLOB_READ_WRITE_TOKEN);
  if (env.PDF_SIGNER_DATA_DIR || env.PDF_SIGNER_ALLOW_FS === '1' || env.ARCADE_ALLOW_FS === '1') {
    return createFsRecords(join(env.PDF_SIGNER_DATA_DIR || join(process.cwd(), '.pdf-signer-data'), 'billing'));
  }
  return null;
}

export function createArcadeRuntime(env = process.env) {
  const records = recordsFromEnv(env);
  if (!records) {
    return {
      ready: false,
      reason: 'Arcade storage is not configured. Set BLOB_READ_WRITE_TOKEN, or PDF_SIGNER_ALLOW_FS=1 for local development.',
    };
  }
  let key;
  try {
    key = parseEncryptionKey(env.PDF_SIGNER_ENCRYPTION_KEY || env.ARCADE_ENCRYPTION_KEY);
  } catch (error) {
    return { ready: false, reason: error.message };
  }
  const billing = createBillingService({ records, encryptionKey: key, env });
  return {
    ready: true,
    service: createArcadeService({
      records,
      encryptionKey: key,
      billing,
      env,
      stripe: createStripeClient(env.STRIPE_SECRET_KEY),
    }),
    webhookSecret: env.ARCADE_STRIPE_WEBHOOK_SECRET || env.STRIPE_WEBHOOK_SECRET || '',
    publicOrigin: env.ARCADE_PUBLIC_ORIGIN || env.PDF_SIGNER_PUBLIC_ORIGIN || '',
  };
}
