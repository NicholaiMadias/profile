import test from 'node:test';
import assert from 'node:assert/strict';
import { signaturePlacement, placementOnPage, parsePageList } from '../nexus-public/extension/signature-layout.js';

const image = { imageWidth: 600, imageHeight: 200 };
const at = { left: 10, bottom: 20, width: 30, ...image };

// Where a point drawn at (x, y) in PDF user space appears to the reader, for a page
// whose crop box is `box` and which the viewer rotates clockwise by `turn` degrees.
function visible({ x, y }, box, turn) {
  const px = x - box.x, py = y - box.y;
  return {
    0: [px, py], 90: [py, box.width - px], 180: [box.width - px, box.height - py], 270: [box.height - py, px],
  }[turn];
}

test('flat placement is unchanged for ordinary pages', () => {
  assert.deepEqual(signaturePlacement({ pageWidth: 600, pageHeight: 800, ...at }), { x: 60, y: 160, width: 180, height: 60 });
  assert.deepEqual(placementOnPage({ box: { x: 0, y: 0, width: 600, height: 800 }, rotation: 0, ...at }),
    { x: 60, y: 160, width: 180, height: 60, rotate: 0 });
});

test('cropped pages are measured from the visible crop box', () => {
  const placement = placementOnPage({ box: { x: 36, y: 72, width: 540, height: 720 }, rotation: 0, ...at });
  assert.deepEqual(placement, { x: 36 + 54, y: 72 + 144, width: 162, height: 54, rotate: 0 });
});

for (const turn of [90, 180, 270, -90, 450]) {
  test(`rotated page (${turn}°) puts the mark's corner where the reader expects it, upright`, () => {
    const box = { x: 10, y: 20, width: 612, height: 792 };
    const normal = ((turn % 360) + 360) % 360;
    const placement = placementOnPage({ box, rotation: turn, ...at });
    assert.equal(placement.rotate, normal);
    const sideways = normal === 90 || normal === 270;
    const visibleWidth = sideways ? box.height : box.width, visibleHeight = sideways ? box.width : box.height;
    const [u, v] = visible(placement, box, normal);
    assert.ok(Math.abs(u - visibleWidth * 0.10) < 1e-9, `left edge for ${turn}`);
    assert.ok(Math.abs(v - visibleHeight * 0.20) < 1e-9, `bottom edge for ${turn}`);
    assert.ok(Math.abs(placement.width - visibleWidth * 0.30) < 1e-9);
    assert.ok(Math.abs(placement.height - placement.width / 3) < 1e-9);
  });
}

test('marks that do not fit, odd rotations and broken boxes are refused', () => {
  assert.throws(() => placementOnPage({ box: { x: 0, y: 0, width: 600, height: 800 }, rotation: 45, ...at }), /rotation/);
  assert.throws(() => placementOnPage({ box: { x: 0, y: 0, width: 0, height: 800 }, ...at }), /invalid size/);
  assert.throws(() => placementOnPage({ box: { x: 0, y: 0, width: 600, height: 800 }, ...at, left: 80 }), /fit/);
  assert.throws(() => placementOnPage({ box: { x: 0, y: 0, width: 600, height: 100 }, ...at, bottom: 90 }), /too tall/);
});

test('page lists accept numbers, ranges, first and last', () => {
  assert.deepEqual(parsePageList('1', 5), [0]);
  assert.deepEqual(parsePageList(' 3-4, 1 ,last, 4 ', 5), [0, 2, 3, 4]);
  assert.deepEqual(parsePageList('first-last', 3), [0, 1, 2]);
  assert.throws(() => parsePageList('', 5), /Enter the pages/);
  assert.throws(() => parsePageList('6', 5), /between 1 and 5/);
  assert.throws(() => parsePageList('4-2', 5), /between 1 and 5/);
  assert.throws(() => parsePageList('two', 5), /not a page number/);
  assert.throws(() => parsePageList('1-2-3', 5), /not a page range/);
  assert.throws(() => parsePageList('1', 0), /valid PDF/);
});
