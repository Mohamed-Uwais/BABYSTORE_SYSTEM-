// Talks to the print helper on this PC. Method, port and token are per computer, so they stay in localStorage.
const KEYS = { method: 'littora_print_method', port: 'littora_agent_port', token: 'littora_agent_token' };
export const loadDirectSettings = () => ({
  method: localStorage.getItem(KEYS.method) === 'direct' ? 'direct' : 'browser',
  port: localStorage.getItem(KEYS.port) || '9310',
  token: localStorage.getItem(KEYS.token) || '',
});
export const saveDirectSettings = settings => Object.entries(KEYS).forEach(([key, name]) => localStorage.setItem(name, settings[key]));

export async function agentRequest({ port, token }, path, body, fetcher = fetch) {
  let response;
  try {
    response = await fetcher(`http://127.0.0.1:${Number(port)}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'X-Print-Token': token.trim(), ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(body ? 40000 : 5000),
    });
  } catch {
    throw Error(body
      ? 'No answer from the print helper. Check the printer before printing again, in case the job went through.'
      : 'Print helper is not reachable. Check it is running on this PC and that the port is right.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.message || `Print helper error ${response.status}`);
  return data;
}

// Same text rules as print-agent/tspl.js, so the page can warn before a name loses its end.
const TEXT_INSET = 16;
const FONTS = [[8, 12], [12, 20], [16, 24], [24, 32], [32, 48]];
const textDots = profile => Math.floor((profile.width - profile.marginLeft - profile.marginRight) * 8) - 2 * TEXT_INSET;

function lineCount(words, fits) {
  let lines = 0, line = '';
  for (const word of words) {
    const joined = line ? `${line} ${word}` : word;
    if (line && fits(joined)) { line = joined; continue; }
    lines += 1;
    line = word;
    while (line.length > 1 && !fits(line)) {
      let end = line.length - 1;
      while (end > 1 && !fits(line.slice(0, end))) end -= 1;
      line = line.slice(end);
      lines += 1;
    }
  }
  return lines;
}

export function nameIsCut(name, profile, measure = measureText) {
  const text = String(name ?? '').trim();
  if (!profile.show.name || !text) return false;
  const size = profile.fontSize * 8 * 25.4 / 96;
  if (isAscii(text)) {
    const [width] = [...FONTS].reverse().find(f => f[1] <= size) || FONTS[0];
    const chars = Math.floor(textDots(profile) / width);
    return lineCount(text.split(/\s+/), line => line.length <= chars) > 2;
  }
  const px = Math.max(16, Math.round(size));
  return lineCount(text.split(/\s+/), line => measure(line, px) <= textDots(profile)) > 2;
}

function measureText(text, px) {
  const context = document.createElement('canvas').getContext('2d');
  context.font = `bold ${px}px Arial, sans-serif`;
  return context.measureText(text).width;
}

const isAscii = text => /^[\x20-\x7e]*$/.test(text);

// TSPL BITMAP: one bit per dot, most significant first; 0 prints black.
export function packBitmap(rgba, width, height) {
  const widthBytes = Math.ceil(width / 8);
  const data = new Uint8Array(widthBytes * height).fill(0xff);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4] < 128) data[y * widthBytes + (x >> 3)] &= ~(0x80 >> (x & 7));
    }
  }
  return { widthBytes, height, data: btoa(String.fromCharCode(...data)) };
}

// The browser shapes Sinhala and Tamil correctly, so non-ASCII text is drawn here and sent as a picture.
export function textBitmap(text, profile, maxLines = 1) {
  const maxWidth = textDots(profile);
  const size = Math.max(16, Math.round(profile.fontSize * 8 * 25.4 / 96));
  const lineHeight = Math.ceil(size * 1.35);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const font = `bold ${size}px Arial, sans-serif`;
  context.font = font;
  const lines = [''];
  for (const word of String(text).trim().split(/\s+/)) {
    const joined = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (context.measureText(joined).width <= maxWidth || !lines.at(-1)) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  const shown = lines.slice(0, maxLines);
  canvas.width = Math.max(8, Math.min(maxWidth, Math.ceil(Math.max(...shown.map(l => context.measureText(l).width)))));
  canvas.height = lineHeight * shown.length;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  context.font = font;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  shown.forEach((line, i) => context.fillText(line, canvas.width / 2, lineHeight * (i + 0.5), canvas.width));
  return packBitmap(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
}

// Only these fields leave the browser: never cost.
export function buildLabelJob(items, profile, shopName = '', render = textBitmap) {
  return {
    profile,
    shopName,
    items: items.map(item => {
      const texts = { name: item.name, variant: item.variant_label, shop: profile.show.shop ? shopName : '' };
      const bitmaps = Object.fromEntries(Object.entries(texts)
        .filter(([key, text]) => text && profile.show[key] && !isAscii(text))
        .map(([key, text]) => [key, render(text, profile, key === 'name' ? 2 : 1)]));
      return {
        barcode_value: item.barcode_value ?? null, sku: item.sku, name: item.name, variant_label: item.variant_label,
        price: item.retail_price == null ? null : Number(item.retail_price), copies: item.copies,
        ...(Object.keys(bitmaps).length && { bitmaps }),
      };
    }),
  };
}
