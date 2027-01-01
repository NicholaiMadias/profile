import { randomBytes } from 'node:crypto';

const CODE_PATTERN = /^ARC-[A-F0-9]{20}$/;

export function newCertificateCode() {
  return `ARC-${randomBytes(10).toString('hex').toUpperCase()}`;
}

export function normalizeCertificateCode(value) {
  return String(value || '').trim().toUpperCase();
}

export function isCertificateCode(value) {
  return CODE_PATTERN.test(normalizeCertificateCode(value));
}

export function certificateIndexKey(code) {
  return `acert-${normalizeCertificateCode(code).toLowerCase()}`;
}

export function normalizeDisplayName(value) {
  const name = String(value || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (name.length < 2) return '';
  if (name.includes('@')) return '';
  return name;
}

export function publicCertificate(certificate) {
  if (!certificate) return null;
  return {
    code: certificate.code,
    displayName: certificate.displayName || 'Arcade player',
    game: certificate.game,
    gameName: certificate.gameName,
    achievement: certificate.achievement,
    issuedAt: certificate.issuedAt,
    date: certificate.issuedAt,
  };
}

export function formatCertificateDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}
