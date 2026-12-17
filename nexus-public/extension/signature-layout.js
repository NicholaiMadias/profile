export function signaturePlacement({ pageWidth, pageHeight, left, bottom, width, imageWidth, imageHeight }) {
  const values = [pageWidth, pageHeight, left, bottom, width, imageWidth, imageHeight];
  if (!values.every(Number.isFinite) || pageWidth <= 0 || pageHeight <= 0 || imageWidth <= 0 || imageHeight <= 0
      || left < 0 || bottom < 0 || width <= 0 || left + width > 100 || bottom >= 100) {
    throw new Error('Choose a position and width that fit on the page.');
  }
  const result = {
    x: pageWidth * left / 100,
    y: pageHeight * bottom / 100,
    width: pageWidth * width / 100,
    height: pageWidth * width / 100 * imageHeight / imageWidth
  };
  if (result.y + result.height > pageHeight) throw new Error('The signature is too tall for this position.');
  return result;
}

/**
 * Placement on a real PDF page. Positions are percentages of the page as the
 * reader sees it (after cropping and rotation). `box` is the page's crop box in
 * PDF user space ({ x, y, width, height }) and `rotation` its /Rotate value.
 * Returns pdf-lib drawImage options: x, y, width, height and a counter-clockwise
 * `rotate` in degrees, so the mark appears upright where the reader expects it.
 */
export function placementOnPage({ box, rotation = 0, left, bottom, width, imageWidth, imageHeight }) {
  if (!box || ![box.x, box.y, box.width, box.height].every(Number.isFinite) || box.width <= 0 || box.height <= 0) {
    throw new Error('This page has an invalid size.');
  }
  if (!Number.isFinite(Number(rotation)) || Number(rotation) % 90 !== 0) throw new Error('This page has an unsupported rotation.');
  const turn = ((Number(rotation) % 360) + 360) % 360;
  const sideways = turn === 90 || turn === 270;
  const flat = signaturePlacement({ pageWidth: sideways ? box.height : box.width, pageHeight: sideways ? box.width : box.height,
    left, bottom, width, imageWidth, imageHeight });
  // Map the mark's visible bottom-left corner (u, v) back into the unrotated page.
  const u = flat.x, v = flat.y;
  const local = { 0: [u, v], 90: [box.width - v, u], 180: [box.width - u, box.height - v], 270: [v, box.height - u] }[turn];
  return { x: box.x + local[0], y: box.y + local[1], width: flat.width, height: flat.height, rotate: turn };
}

/** Parse "1, 3-5, last" into sorted, unique, zero-based page indexes. */
export function parsePageList(value, pageCount) {
  if (!Number.isInteger(pageCount) || pageCount < 1) throw new Error('Choose a valid PDF first.');
  const text = String(value || '').trim().toLowerCase();
  if (!text) throw new Error('Enter the pages to sign, for example 1, or 1, 3-4, or last.');
  const resolve = token => {
    if (token === 'last') return pageCount;
    if (token === 'first') return 1;
    if (!/^\d+$/.test(token)) throw new Error(`"${token}" is not a page number.`);
    return Number(token);
  };
  const pages = new Set();
  for (const part of text.split(',').map(piece => piece.trim()).filter(Boolean)) {
    const [startText, endText, extra] = part.split('-').map(piece => piece.trim());
    if (extra !== undefined) throw new Error(`"${part}" is not a page range.`);
    const start = resolve(startText);
    const end = endText === undefined ? start : resolve(endText);
    if (start < 1 || end > pageCount || start > end) throw new Error(`Pages must be between 1 and ${pageCount}.`);
    for (let page = start; page <= end; page += 1) pages.add(page - 1);
  }
  return [...pages].sort((a, b) => a - b);
}

/** Today's date in the signer's own format, for the optional date line. */
export function signingDate(date = new Date(), locale = undefined) {
  return date.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' });
}
