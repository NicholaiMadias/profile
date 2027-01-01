export function createPad(canvas) {
  const ctx = canvas.getContext('2d');
  let drawing = false;
  let dirty = false;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#141414';

  function pos(event) {
    const box = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) * canvas.width / box.width,
      y: (event.clientY - box.top) * canvas.height / box.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    drawing = true;
    canvas.setPointerCapture(event.pointerId);
    const point = pos(event);
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(point.x + 0.1, point.y);
    ctx.stroke();
    dirty = true;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drawing) return;
    const point = pos(event);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, () => { drawing = false; });
  }

  return {
    clear() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      dirty = false;
    },
    get dirty() { return dirty; },
    toPng() {
      return canvas.toDataURL('image/png');
    },
    typeName(name, font = '64px "Segoe UI", sans-serif') {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#141414';
      ctx.font = font;
      ctx.textBaseline = 'middle';
      ctx.fillText(name, 16, canvas.height / 2, canvas.width - 32);
      dirty = Boolean(name.trim());
    },
  };
}

export function typedPng(text, width = 600, height = 160) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#141414';
  ctx.font = '64px "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 16, height / 2, width - 32);
  return canvas.toDataURL('image/png');
}
