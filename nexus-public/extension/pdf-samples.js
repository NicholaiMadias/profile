// Fictional sample PDFs for the Nexus AI reader demo and tests. Not real people or accounts.

function drawLines(page, font, lines, startY = 740) {
  let y = startY;
  for (const line of lines) {
    page.drawText(line, { x: 50, y, size: 12, font });
    y -= 20;
  }
  return y;
}

export async function buildSamplePdf(PDFLib, kind) {
  const doc = await PDFLib.PDFDocument.create();
  const page = doc.addPage([612, 792]);
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  if (kind === 'form') {
    drawLines(page, font, [
      'Rental Application',
      'Full Name: Jordan Hale',
      'Email: jordan.hale@example.test',
      'Phone: 555-0148',
      'Address: 418 Palm Avenue, Clearwater, FL 33755',
      'Employer: Harbor Light Clinic',
      'Monthly Income: $4,800.00',
    ]);
  } else if (kind === 'invoice') {
    drawLines(page, font, [
      'Invoice',
      'Invoice Number: INV-1042',
      'Invoice Date: 2026-03-12',
      'Bill To: Maya Chen',
      'Address: 90 Oak Street, Tampa, FL 33602',
      'Amount Due: $1,250.00',
      'Due Date: 2026-03-26',
    ]);
    page.drawText('Description', { x: 50, y: 560, size: 12, font });
    page.drawText('Qty', { x: 280, y: 560, size: 12, font });
    page.drawText('Amount', { x: 360, y: 560, size: 12, font });
    page.drawText('Lobby cleaning', { x: 50, y: 540, size: 12, font });
    page.drawText('2', { x: 280, y: 540, size: 12, font });
    page.drawText('$800.00', { x: 360, y: 540, size: 12, font });
    page.drawText('Filter replacement', { x: 50, y: 520, size: 12, font });
    page.drawText('1', { x: 280, y: 520, size: 12, font });
    page.drawText('$450.00', { x: 360, y: 520, size: 12, font });
  } else if (kind === 'lease') {
    drawLines(page, font, [
      'Residential Lease Agreement',
      'Landlord: Open Doors Holdings LLC',
      'Tenant Name: Priya Shah',
      'Property Address: 22 Grove Court, Largo, FL 33770',
      'Lease Start: 2026-04-01',
      'Lease Term: 12 months',
      'Monthly Rent: $1,675.00',
      'Security Deposit: $1,675.00',
    ]);
  } else if (kind === 'scanned') {
    page.drawRectangle({ x: 72, y: 400, width: 460, height: 280, borderWidth: 1 });
  } else {
    throw new Error(`Unknown sample PDF: ${kind}`);
  }
  return doc.save();
}

export const SAMPLE_PDF_KINDS = ['form', 'invoice', 'lease'];
