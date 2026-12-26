export function arrange(tables, columns = Math.ceil(Math.sqrt(tables.length * 1.5))) {
  return tables.map((table, i) => ({
    floor: 'Salon',
    seats: 4,
    shape: 'square',
    angle: 0,
    zone: '',
    ...table,
    x: (100 * ((i % columns) + 0.5)) / columns,
    y: (100 * (Math.floor(i / columns) + 0.5)) / Math.ceil(tables.length / columns),
  }));
}

export function reconcile(layout, tables) {
  const saved = new Map(layout.tables.map((t) => [t.tableNo, t]));
  const missing = tables.filter((t) => !saved.has(t.tableNo));
  const auto = arrange(missing.map((t) => ({ tableNo: t.tableNo })));
  const retained = tables.map((t) => saved.get(t.tableNo)).filter(Boolean);
  if (retained.length && auto.length) {
    let label = 'Yeni masalar';
    while (retained.some((t) => t.floor === label)) label += '+';
    auto.forEach((t) => {
      t.floor = label;
    });
  }
  return { ...layout, tables: [...retained, ...auto] };
}

// Extract isolated table symbols from high-contrast, overhead floor plans locally.
export function symbols(rgba, w, h) {
  const mask = new Uint8Array(w * h),
    queue = new Int32Array(w * h),
    result = [];
  for (let i = 0; i < mask.length; i++) {
    const p = i * 4;
    mask[i] = rgba[p + 3] > 100 && rgba[p] + rgba[p + 1] + rgba[p + 2] < 410;
  }
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    let left = w,
      right = 0,
      top = h,
      bottom = 0,
      count = 1;
    mask[i] = 0;
    queue[0] = i;
    for (let k = 0; k < count; k++) {
      const n = queue[k],
        x = n % w,
        y = Math.floor(n / w);
      left = Math.min(x, left);
      right = Math.max(x, right);
      top = Math.min(y, top);
      bottom = Math.max(y, bottom);
      for (const a of [n - w, n + w, x ? n - 1 : -1, x < w - 1 ? n + 1 : -1]) {
        if (mask[a]) {
          mask[a] = 0;
          queue[count++] = a;
        }
      }
    }
    const dx = right - left + 1,
      dy = bottom - top + 1;
    if (
      dx >= w * 0.035 &&
      dy >= h * 0.035 &&
      dx < w * 0.32 &&
      dy < h * 0.32 &&
      dx / dy < 3 &&
      dy / dx < 3 &&
      count >= (dx + dy) * 1.5
    )
      result.push({ x: ((left + right) * 50) / w, y: ((top + bottom) * 50) / h });
  }
  return result.sort((a, b) => Math.round(a.y / 8) - Math.round(b.y / 8) || a.x - b.x);
}

export async function scanPlan(file) {
  if (!file || file.size > 10 * 1024 * 1024) throw Error('10 MB altında bir kroki seçin.');
  const img = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = 700 / Math.max(img.width, img.height);
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return symbols(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
}
