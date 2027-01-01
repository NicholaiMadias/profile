export const MAX_PDF_BYTES = 3 * 1024 * 1024;
export const MAX_SIGNERS = 10;
export const MAX_FIELDS = 40;
export const DEFAULT_RETENTION_DAYS = 30;
export const FIELD_TYPES = Object.freeze(['signature', 'initials', 'date', 'text']);
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function retentionDays(value = process.env.PDF_SIGNER_RETENTION_DAYS) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_RETENTION_DAYS;
  return Math.min(365, Math.floor(parsed));
}

export function addDays(iso, days) {
  return new Date(Date.parse(iso) + days * 24 * 60 * 60 * 1000).toISOString();
}

export function isExpired(envelope, now = Date.now()) {
  return Date.parse(envelope.expiresAt) <= now;
}
