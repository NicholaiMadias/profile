import { hashToken, newId, randomToken, tokensMatch } from './crypto.mjs';
import {
  EMAIL_PATTERN,
  FIELD_TYPES,
  MAX_FIELDS,
  MAX_PDF_BYTES,
  MAX_SIGNERS,
  addDays,
  isExpired,
  retentionDays,
} from './limits.mjs';
import { readPdfPageCount, stampEnvelope } from './stamp.mjs';

export class EnvelopeError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'EnvelopeError';
    this.status = status;
  }
}

function publicEnvelope(envelope) {
  return {
    id: envelope.id,
    filename: envelope.filename,
    status: envelope.status,
    createdAt: envelope.createdAt,
    completedAt: envelope.completedAt,
    expiresAt: envelope.expiresAt,
    pageCount: envelope.pageCount,
    signers: envelope.signers.map(({ id, email, signedAt, status }) => ({ id, email, signedAt, status })),
    fields: envelope.fields.map(({ id, type, page, left, bottom, width, signerId, required, value }) => ({
      id, type, page, left, bottom, width, signerId, required,
      filled: Boolean(value),
    })),
    audit: envelope.audit,
  };
}

function normalizeEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 200) throw new EnvelopeError(400, 'Each signer needs a valid email address.');
  return email;
}

function validateFields(fields, signers, pageCount) {
  if (!Array.isArray(fields) || fields.length < 1) throw new EnvelopeError(400, 'Place at least one field on the PDF.');
  if (fields.length > MAX_FIELDS) throw new EnvelopeError(400, `Use at most ${MAX_FIELDS} fields.`);
  const signerIds = new Set(signers.map((signer) => signer.id));
  return fields.map((field, index) => {
    const type = String(field?.type || '');
    if (!FIELD_TYPES.includes(type)) throw new EnvelopeError(400, `Field ${index + 1} has an unknown type.`);
    const page = Number(field.page);
    const left = Number(field.left);
    const bottom = Number(field.bottom);
    const width = Number(field.width);
    if (!Number.isInteger(page) || page < 0 || page >= pageCount) throw new EnvelopeError(400, `Field ${index + 1} is on a missing page.`);
    if (![left, bottom, width].every(Number.isFinite) || left < 0 || bottom < 0 || width <= 0 || left + width > 100 || bottom >= 100) {
      throw new EnvelopeError(400, `Field ${index + 1} does not fit on the page.`);
    }
    const signerId = String(field.signerId || '');
    if (!signerIds.has(signerId)) throw new EnvelopeError(400, `Field ${index + 1} is not assigned to a signer.`);
    return {
      id: typeof field.id === 'string' && field.id ? field.id.slice(0, 40) : `f${index + 1}`,
      type,
      page,
      left,
      bottom,
      width,
      signerId,
      required: field.required !== false,
      value: null,
    };
  });
}

export function createEnvelopeService({ store, now = () => Date.now(), retention = retentionDays() }) {
  async function load(id) {
    const raw = await store.get(id);
    if (!raw) throw new EnvelopeError(404, 'This signing request was not found.');
    const envelope = JSON.parse(raw.toString('utf8'));
    if (isExpired(envelope, now())) {
      await store.delete(id);
      throw new EnvelopeError(410, 'This signing request has expired and was deleted.');
    }
    return envelope;
  }

  async function save(envelope) {
    await store.put(envelope.id, Buffer.from(JSON.stringify(envelope), 'utf8'));
  }

  return {
    async create({ pdfBytes, filename, signers, fields, senderEmail }) {
      if (!Buffer.isBuffer(pdfBytes) && !(pdfBytes instanceof Uint8Array)) throw new EnvelopeError(400, 'Upload a PDF.');
      const bytes = Buffer.from(pdfBytes);
      if (bytes.length < 5 || bytes.subarray(0, 4).toString() !== '%PDF') throw new EnvelopeError(400, 'The file is not a PDF.');
      if (bytes.length > MAX_PDF_BYTES) throw new EnvelopeError(413, `PDFs must be ${MAX_PDF_BYTES / (1024 * 1024)} MB or smaller.`);
      if (!Array.isArray(signers) || signers.length < 1) throw new EnvelopeError(400, 'Add at least one signer.');
      if (signers.length > MAX_SIGNERS) throw new EnvelopeError(400, `Add at most ${MAX_SIGNERS} signers.`);

      let pageCount;
      try {
        pageCount = await readPdfPageCount(bytes);
      } catch {
        throw new EnvelopeError(400, 'Unable to open this PDF. It may be invalid or encrypted.');
      }

      const createdAt = new Date(now()).toISOString();
      const senderToken = randomToken();
      const preparedSigners = signers.map((signer, index) => {
        const token = randomToken();
        const requestedId = String(signer.id || '').trim();
        const id = /^[A-Za-z0-9_-]{1,20}$/.test(requestedId) ? requestedId : `s${index + 1}`;
        return {
          id,
          email: normalizeEmail(signer.email),
          token,
          tokenHash: hashToken(token),
          signedAt: null,
          status: 'pending',
        };
      });
      const emails = new Set(preparedSigners.map((signer) => signer.email));
      if (emails.size !== preparedSigners.length) throw new EnvelopeError(400, 'Each signer email must be unique.');
      const ids = new Set(preparedSigners.map((signer) => signer.id));
      if (ids.size !== preparedSigners.length) throw new EnvelopeError(400, 'Each signer needs a unique id.');

      const envelope = {
        version: 1,
        id: newId(),
        filename: String(filename || 'document.pdf').replace(/[^\w.\- ()]/g, '').slice(0, 120) || 'document.pdf',
        status: 'pending',
        createdAt,
        completedAt: null,
        expiresAt: addDays(createdAt, retention),
        senderTokenHash: hashToken(senderToken),
        senderEmail: senderEmail ? normalizeEmail(senderEmail) : null,
        pageCount,
        signers: preparedSigners.map(({ token, ...rest }) => rest),
        fields: validateFields(fields, preparedSigners, pageCount),
        audit: [{ at: createdAt, action: 'created', email: senderEmail || null }],
        originalPdf: bytes.toString('base64'),
        completedPdf: null,
      };
      await save(envelope);
      return {
        envelope: publicEnvelope(envelope),
        senderToken,
        signers: preparedSigners.map(({ id, email, token }) => ({ id, email, token })),
      };
    },

    async status(id, senderToken) {
      const envelope = await load(id);
      if (!tokensMatch(senderToken, envelope.senderTokenHash)) throw new EnvelopeError(403, 'This sender link is not valid.');
      return publicEnvelope(envelope);
    },

    async signerView(id, signerToken) {
      const envelope = await load(id);
      const signer = envelope.signers.find((entry) => tokensMatch(signerToken, entry.tokenHash));
      if (!signer) throw new EnvelopeError(403, 'This signing link is not valid.');
      return {
        envelope: publicEnvelope(envelope),
        signer: { id: signer.id, email: signer.email, status: signer.status, signedAt: signer.signedAt },
        fields: envelope.fields.filter((field) => field.signerId === signer.id),
        pdfBase64: envelope.originalPdf,
      };
    },

    async documentForSender(id, senderToken) {
      const envelope = await load(id);
      if (!tokensMatch(senderToken, envelope.senderTokenHash)) throw new EnvelopeError(403, 'This sender link is not valid.');
      const pdf = envelope.status === 'complete' && envelope.completedPdf ? envelope.completedPdf : envelope.originalPdf;
      return { filename: envelope.filename, bytes: Buffer.from(pdf, 'base64'), status: envelope.status };
    },

    async sign(id, signerToken, values) {
      const envelope = await load(id);
      if (envelope.status === 'complete') throw new EnvelopeError(409, 'This document is already complete.');
      const signer = envelope.signers.find((entry) => tokensMatch(signerToken, entry.tokenHash));
      if (!signer) throw new EnvelopeError(403, 'This signing link is not valid.');
      if (signer.status === 'signed') throw new EnvelopeError(409, 'You have already signed this document.');
      if (!values || typeof values !== 'object') throw new EnvelopeError(400, 'Submit the completed fields.');

      const mine = envelope.fields.filter((field) => field.signerId === signer.id);
      for (const field of mine) {
        const submitted = values[field.id];
        if (!submitted) {
          if (field.required) throw new EnvelopeError(400, `Fill in the ${field.type} field.`);
          continue;
        }
        if (field.type === 'signature' || field.type === 'initials') {
          if (submitted.kind !== 'png' || typeof submitted.dataUrl !== 'string' || submitted.dataUrl.length > 400_000) {
            throw new EnvelopeError(400, `The ${field.type} field needs a drawn or typed mark.`);
          }
          field.value = { kind: 'png', dataUrl: submitted.dataUrl };
        } else {
          const text = String(submitted.text || '').trim();
          if (!text) throw new EnvelopeError(400, `Fill in the ${field.type} field.`);
          field.value = { kind: 'text', text: text.slice(0, 200) };
        }
      }

      const signedAt = new Date(now()).toISOString();
      signer.status = 'signed';
      signer.signedAt = signedAt;
      envelope.audit.push({ at: signedAt, action: 'signed', email: signer.email });

      if (envelope.signers.every((entry) => entry.status === 'signed')) {
        envelope.completedAt = signedAt;
        envelope.status = 'complete';
        envelope.expiresAt = addDays(signedAt, retention);
        envelope.audit.push({ at: signedAt, action: 'completed', email: envelope.senderEmail });
        const stamped = await stampEnvelope(Buffer.from(envelope.originalPdf, 'base64'), envelope);
        envelope.completedPdf = stamped.toString('base64');
      }
      await save(envelope);
      return publicEnvelope(envelope);
    },

    async completed(id, senderToken) {
      const envelope = await load(id);
      if (!tokensMatch(senderToken, envelope.senderTokenHash)) throw new EnvelopeError(403, 'This sender link is not valid.');
      if (envelope.status !== 'complete' || !envelope.completedPdf) throw new EnvelopeError(409, 'The signed copy is not ready yet.');
      return {
        filename: envelope.filename.replace(/\.pdf$/i, '') + '-signed.pdf',
        bytes: Buffer.from(envelope.completedPdf, 'base64'),
        envelope: publicEnvelope(envelope),
      };
    },

    async remove(id, senderToken) {
      const envelope = await load(id);
      if (!tokensMatch(senderToken, envelope.senderTokenHash)) throw new EnvelopeError(403, 'This sender link is not valid.');
      await store.delete(id);
      return { deleted: true, id };
    },

    async expireDue() {
      const ids = await store.list();
      let deleted = 0;
      for (const id of ids) {
        const raw = await store.get(id);
        if (!raw) continue;
        try {
          const envelope = JSON.parse(raw.toString('utf8'));
          if (isExpired(envelope, now())) {
            await store.delete(id);
            deleted += 1;
          }
        } catch {
          await store.delete(id);
          deleted += 1;
        }
      }
      return { deleted };
    },
  };
}
