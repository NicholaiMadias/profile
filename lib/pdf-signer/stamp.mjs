import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import { placementOnPage } from '../../nexus-public/extension/signature-layout.js';

function dataUrlToBytes(dataUrl) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!match) throw new Error('Signature image must be a PNG data URL.');
  return Buffer.from(match[1], 'base64');
}

export async function stampEnvelope(originalPdf, envelope) {
  const pdf = await PDFDocument.load(originalPdf);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const field of envelope.fields) {
    if (!field.value) continue;
    const page = pdf.getPage(field.page);
    const box = page.getCropBox();
    const rotation = page.getRotation().angle;
    if (field.value.kind === 'png') {
      const image = await pdf.embedPng(dataUrlToBytes(field.value.dataUrl));
      const placement = placementOnPage({
        box,
        rotation,
        left: field.left,
        bottom: field.bottom,
        width: field.width,
        imageWidth: image.width,
        imageHeight: image.height,
      });
      page.drawImage(image, { ...placement, rotate: degrees(placement.rotate) });
    } else if (field.value.kind === 'text') {
      const text = String(field.value.text || '').slice(0, 200);
      const pageWidth = rotation % 180 === 0 ? box.width : box.height;
      const size = Math.max(8, Math.min(16, pageWidth * field.width / 100 / Math.max(text.length, 8) * 1.6));
      const placement = placementOnPage({
        box,
        rotation,
        left: field.left,
        bottom: field.bottom,
        width: field.width,
        imageWidth: 300,
        imageHeight: 60,
      });
      page.drawText(text, {
        x: placement.x,
        y: placement.y + 4,
        size,
        font,
        color: rgb(0.08, 0.08, 0.08),
        rotate: degrees(placement.rotate),
        maxWidth: placement.width,
      });
    }
  }

  const audit = pdf.addPage();
  const { width, height } = audit.getSize();
  let y = height - 56;
  audit.drawText('Open Doors PDF Signer — audit trail', { x: 48, y, size: 16, font, color: rgb(0.1, 0.15, 0.18) });
  y -= 28;
  const lines = [
    `Document: ${envelope.filename}`,
    `Envelope: ${envelope.id}`,
    `Created: ${envelope.createdAt}`,
    `Completed: ${envelope.completedAt || ''}`,
    'This is a visible signature mark, not a certificate-based digital signature.',
    '',
    'Signers:',
    ...envelope.signers.map((signer) => `- ${signer.email}  signed ${signer.signedAt || 'not signed'}`),
    '',
    'Events:',
    ...envelope.audit.map((event) => `${event.at}  ${event.action}  ${event.email || ''}`.trim()),
  ];
  for (const line of lines) {
    if (y < 48) break;
    audit.drawText(line.slice(0, 110), { x: 48, y, size: 10, font, color: rgb(0.15, 0.18, 0.2) });
    y -= 14;
  }
  audit.drawText(`Page size ${Math.round(width)}×${Math.round(height)}`, { x: 48, y: 28, size: 8, font, color: rgb(0.4, 0.45, 0.48) });
  return Buffer.from(await pdf.save());
}

export async function readPdfPageCount(bytes) {
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return pdf.getPageCount();
}
