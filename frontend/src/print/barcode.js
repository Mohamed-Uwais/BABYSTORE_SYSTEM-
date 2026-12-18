import JsBarcode from 'jsbarcode';

export const DOTS_PER_MM = 8; // 203 dpi
export const QUIET_MODULES = 10;

// CODE128 picks its subsets automatically, so digit runs use the compact Code C.
export function modules(value, type = 'CODE128') {
  const target = {};
  JsBarcode(target, String(value), { format: type });
  return target.encodings.map(e => e.data).join('');
}

export function barcodeDots(value, type, barDots) {
  return (modules(value, type).length + 2 * QUIET_MODULES) * barDots;
}

export const mm = dots => `${dots / DOTS_PER_MM}mm`;

export function barcodeSvg(value, { type = 'CODE128', barDots = 2, heightMm = 8 } = {}) {
  const bits = modules(value, type);
  const width = (bits.length + 2 * QUIET_MODULES) * barDots;
  const height = Math.round(heightMm * DOTS_PER_MM);
  let rects = '';
  for (let i = 0; i < bits.length;) {
    if (bits[i] !== '1') { i++; continue; }
    let j = i;
    while (bits[j] === '1') j++;
    rects += `<rect x="${(QUIET_MODULES + i) * barDots}" y="0" width="${(j - i) * barDots}" height="${height}"/>`;
    i = j;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${mm(width)}" height="${mm(height)}" shape-rendering="crispEdges" fill="#000">${rects}</svg>`;
}
