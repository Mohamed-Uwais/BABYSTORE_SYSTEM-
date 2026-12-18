// Builds TSPL for a 203 dpi printer from a POS label profile. Returns bytes, because BITMAP data is binary.
const DOTS_PER_MM = 8;
const HEAD_DOTS = 608; // 76mm
// Built-in TSPL fonts: [name, width, height] in dots.
const FONTS = [['1', 8, 12], ['2', 12, 20], ['3', 16, 24], ['4', 24, 32], ['5', 32, 48]];
const SPACING = 2;
const TEXT_INSET = 16; // kept clear on each side of text; wider lines were cut off on the XP-365B

const fail = message => { throw Object.assign(Error(message), { status: 400 }); };
const isAscii = s => /^[\x20-\x7e]*$/.test(s);
// Control characters are removed so no field can start a new printer command.
const clean = v => String(v ?? '').replace(/[\x00-\x1f\x7f]+/g, ' ').trim();
const quote = s => `"${s.replace(/"/g, '\\["]')}"`;

function number(value, name, min, max, fallback) {
  const v = value ?? fallback;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) fail(`Invalid label setting: ${name}`);
  return v;
}

function readProfile(p = {}) {
  const s = {
    width: number(p.width, 'width', 15, 76), height: number(p.height, 'height', 10, 150),
    gap: number(p.gap, 'gap', 0, 10), columns: number(p.columns, 'columns', 1, 4, 1), columnGap: number(p.columnGap, 'columnGap', 0, 10, 0),
    marginTop: number(p.marginTop, 'marginTop', 0, 15, 1), marginBottom: number(p.marginBottom, 'marginBottom', 0, 15, 1),
    marginLeft: number(p.marginLeft, 'marginLeft', 0, 15, 1), marginRight: number(p.marginRight, 'marginRight', 0, 15, 1),
    barcodeHeight: number(p.barcodeHeight, 'barcodeHeight', 3, 40), barDots: number(p.barDots, 'barDots', 1, 4, 2),
    fontSize: number(p.fontSize, 'fontSize', 5, 20, 8),
    direction: number(p.direction, 'direction', 0, 1, 0), density: number(p.density, 'density', 0, 15, 8), speed: number(p.speed, 'speed', 1, 6, 4),
    directX: number(p.directX, 'directX', -80, 80, 0), directY: number(p.directY, 'directY', -80, 80, 0),
    barcodeType: p.barcodeType === 'CODE39' ? 'CODE39' : 'CODE128',
    show: { name: true, variant: true, price: true, sku: false, shop: false, ...p.show },
  };
  if (p.orientation === 'rotated') fail('Rotated labels are not supported by direct print. Use browser print for this profile.');
  if (!Number.isInteger(s.barDots)) fail('Bar width must be whole dots');
  if ((s.columns * s.width + (s.columns - 1) * s.columnGap) * DOTS_PER_MM > HEAD_DOTS) fail('Columns are wider than the 76mm print head');
  return s;
}

// Upper-bound width in dots, used for centring and to refuse a barcode that cannot fit.
function barcodeWidth(code, s) {
  if (s.barcodeType === 'CODE39') return ((code.length + 2) * (6 * s.barDots + 9 * s.barDots) + (code.length + 1) * s.barDots);
  const symbols = /^\d+$/.test(code) && code.length >= 4
    ? (code.length % 2 ? (code.length - 1) / 2 + 2 : code.length / 2)
    : code.length;
  return (11 * symbols + 35) * s.barDots;
}

function wrap(text, chars) {
  const lines = [''];
  for (let word of text.split(' ')) {
    while (word) {
      const line = lines[lines.length - 1];
      if (!line && word.length > chars) { lines[lines.length - 1] = word.slice(0, chars); word = word.slice(chars); lines.push(''); }
      else if ((line ? line.length + 1 : 0) + word.length <= chars) { lines[lines.length - 1] = line ? `${line} ${word}` : word; word = ''; }
      else lines.push('');
    }
  }
  return lines.filter(Boolean).slice(0, 2);
}

function readBitmap(b, maxWidth) {
  const data = Buffer.from(String(b?.data || ''), 'base64');
  if (!Number.isInteger(b?.widthBytes) || !Number.isInteger(b?.height) || b.widthBytes < 1 || b.height < 1
    || b.widthBytes * 8 > maxWidth + 7 || b.height > 400 || data.length !== b.widthBytes * b.height) fail('Invalid text bitmap');
  return { widthBytes: b.widthBytes, height: b.height, data };
}

// One label's commands, positioned from the top-left of its column. Only the listed fields are read: never cost.
function label(item, s, shopName, columnX) {
  const dx = Math.min(0, s.directX), dy = Math.min(0, s.directY); // REFERENCE cannot be negative
  const left = columnX + Math.round(s.marginLeft * DOTS_PER_MM) + dx;
  const width = Math.floor((s.width - s.marginLeft - s.marginRight) * DOTS_PER_MM);
  const height = Math.floor((s.height - s.marginTop - s.marginBottom) * DOTS_PER_MM);
  const code = clean(item.barcode_value || item.sku);
  if (!code || code.length > 50 || !isAscii(code) || code.includes('"')) fail(`Cannot encode barcode value "${code}"`);
  const barWidth = barcodeWidth(code, s);
  if (barWidth > width) fail(`Barcode ${code} needs ${barWidth} dots but the label has ${width}`);

  const dotSize = s.fontSize * DOTS_PER_MM * 25.4 / 96;
  const fontFor = size => [...FONTS].reverse().find(f => f[2] <= size) || FONTS[0];
  const centre = w => left + Math.max(0, Math.floor((width - w) / 2));
  const blocks = [];
  const text = (value, size = dotSize, bitmap, lines = 1) => {
    const string = clean(value);
    if (!string) return;
    if (!isAscii(string)) {
      if (!bitmap) fail(`"${string}" needs a rendered bitmap`);
      const b = readBitmap(bitmap, width);
      blocks.push({ height: b.height, draw: y => [`BITMAP ${centre(b.widthBytes * 8)},${y},${b.widthBytes},${b.height},0,`, b.data] });
      return;
    }
    const [font, w, h] = fontFor(size);
    for (const line of wrap(string, Math.floor((width - 2 * TEXT_INSET) / w)).slice(0, lines)) {
      blocks.push({ height: h, draw: y => [`TEXT ${centre(line.length * w)},${y},"${font}",0,1,1,${quote(line)}`] });
    }
  };

  const bitmaps = item.bitmaps || {};
  if (s.show.shop) text(shopName, dotSize, bitmaps.shop);
  if (s.show.name) text(item.name, dotSize, bitmaps.name, 2);
  if (s.show.variant) text(item.variant_label, dotSize, bitmaps.variant);
  const bars = Math.round(s.barcodeHeight * DOTS_PER_MM);
  const [type, wide] = s.barcodeType === 'CODE39' ? ['39', s.barDots * 3] : ['128', s.barDots];
  blocks.push({ height: bars, draw: y => [`BARCODE ${centre(barWidth)},${y},"${type}",${bars},0,0,${s.barDots},${wide},${quote(code)}`] });
  text(code);
  if (s.show.sku && clean(item.sku) !== code) text(item.sku);
  if (s.show.price && item.price != null && Number.isFinite(Number(item.price))) text(`Rs. ${Number(item.price).toFixed(2)}`, dotSize * 1.2);

  const total = blocks.reduce((n, b) => n + b.height, 0) + SPACING * (blocks.length - 1);
  if (total > height) fail(`Label content for ${code} is ${total} dots tall but only ${height} fit. Lower the barcode height or font size, or hide a field.`);
  let y = Math.round(s.marginTop * DOTS_PER_MM) + dy + Math.floor((height - total) / 2);
  return blocks.flatMap(block => { const out = block.draw(Math.max(0, y)); y += block.height + SPACING; return [out]; });
}

const join = lines => Buffer.concat(lines.flatMap(parts => [...parts.map(p => (Buffer.isBuffer(p) ? p : Buffer.from(p, 'ascii'))), Buffer.from('\r\n')]));

const sizeLines = s => [
  [`SIZE ${s.columns * s.width + (s.columns - 1) * s.columnGap} mm,${s.height} mm`],
  [`GAP ${s.gap} mm,0`],
];

function buildLabels({ profile, items, shopName = '' } = {}) {
  const s = readProfile(profile);
  if (!Array.isArray(items) || !items.length) fail('No labels to print');
  const copies = items.map(i => number(i.copies, 'copies', 1, 500, 1));
  if (copies.some(c => !Number.isInteger(c)) || copies.reduce((a, b) => a + b, 0) > 1000) fail('Print at most 1000 labels at a time');

  const out = [
    ...sizeLines(s),
    [`DIRECTION ${s.direction}`],
    [`REFERENCE ${Math.max(0, s.directX)},${Math.max(0, s.directY)}`],
    [`DENSITY ${s.density}`],
    [`SPEED ${s.speed}`],
  ];
  if (s.columns === 1) {
    items.forEach((item, i) => out.push(['CLS'], ...label(item, s, shopName, 0), [`PRINT 1,${copies[i]}`]));
  } else {
    const cells = items.flatMap((item, i) => Array(copies[i]).fill(item));
    for (let i = 0; i < cells.length; i += s.columns) {
      out.push(['CLS'], ...cells.slice(i, i + s.columns).flatMap((item, column) =>
        label(item, s, shopName, Math.round(column * (s.width + s.columnGap) * DOTS_PER_MM))), ['PRINT 1,1']);
    }
  }
  return join(out);
}

const buildCalibration = profile => join([...sizeLines(readProfile(profile)), ['GAPDETECT']]);

module.exports = { buildLabels, buildCalibration };
