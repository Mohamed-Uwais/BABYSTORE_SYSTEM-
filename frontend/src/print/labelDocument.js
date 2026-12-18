import { barcodeDots, barcodeSvg, DOTS_PER_MM } from './barcode.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const labelCode = item => String(item.barcode_value || item.sku || '');

export function pageSize(s) {
  return { width: s.columns * s.width + (s.columns - 1) * s.columnGap, height: s.height };
}

// Area available to content; a rotated label swaps the two sides.
export function printableArea(s) {
  const w = s.width - s.marginLeft - s.marginRight;
  const h = s.height - s.marginTop - s.marginBottom;
  return s.orientation === 'rotated' ? { width: h, height: w } : { width: w, height: h };
}

export function barcodeFit(value, s) {
  const available = Math.floor(printableArea(s).width * DOTS_PER_MM);
  try {
    const needed = barcodeDots(value, s.barcodeType, s.barDots);
    return { ok: needed <= available, needed, available };
  } catch {
    return { ok: false, needed: null, available };
  }
}

export const tooWideForLabel = (items, s) => items.filter(item => !barcodeFit(labelCode(item), s).ok);

function labelHTML(item, s, shopName) {
  const area = printableArea(s);
  const code = labelCode(item);
  const fit = barcodeFit(code, s);
  let barcode = `<div class="error">Barcode does not fit</div>`;
  if (fit.ok) {
    // Start the bars on a whole printer dot so they stay sharp.
    const left = Math.floor((fit.available - fit.needed) / 2) / DOTS_PER_MM;
    barcode = `<div style="margin-left:${left}mm;align-self:flex-start;line-height:0">${barcodeSvg(code, { type: s.barcodeType, barDots: s.barDots, heightMm: s.barcodeHeight })}</div><div class="line">${esc(code)}</div>`;
  }
  // Only retail_price is ever read here: cost must never reach a label.
  const price = item.retail_price != null ? `Rs. ${Number(item.retail_price).toFixed(2)}` : '';
  const lines = [
    s.show.shop && `<div class="line"><b>${esc(shopName)}</b></div>`,
    s.show.name && `<div class="name">${esc(item.name)}</div>`,
    s.show.variant && item.variant_label && `<div class="line">${esc(item.variant_label)}</div>`,
    barcode,
    s.show.sku && item.sku !== code && `<div class="line">${esc(item.sku)}</div>`,
    s.show.price && price && `<div class="line price">${price}</div>`,
  ].filter(Boolean).join('');
  const rotate = s.orientation === 'rotated' ? `left:${s.marginLeft + area.height}mm;transform:rotate(90deg);transform-origin:0 0;` : `left:${s.marginLeft}mm;`;
  return `<div class="content" style="${rotate}top:${s.marginTop}mm;width:${area.width}mm;height:${area.height}mm"><div class="inner">${lines}</div></div>`;
}

// Run against the rendered document: true when any label has more content than fits its height.
export const overflowsHeight = doc => Array.from(doc.querySelectorAll('.content'))
  .some(box => box.firstElementChild.offsetHeight > box.clientHeight + 1);

export function buildLabelHTML(items, s, shopName = '') {
  const page = pageSize(s);
  const pages = [];
  for (let i = 0; i < items.length; i += s.columns) {
    const cells = items.slice(i, i + s.columns).map((item, column) =>
      `<div class="label" style="left:${column * (s.width + s.columnGap)}mm"><div style="position:absolute;left:${s.offsetX}mm;top:${s.offsetY}mm">${labelHTML(item, s, shopName)}</div></div>`);
    pages.push(`<div class="page">${cells.join('')}</div>`);
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Labels</title><style>
@page{size:${page.width}mm ${page.height}mm;margin:0}
*{margin:0;padding:0;box-sizing:border-box}
body{width:${page.width}mm;font-family:Arial,sans-serif;font-size:${s.fontSize}px;line-height:1.15;color:#000;background:#fff}
.page{position:relative;width:${page.width}mm;height:${page.height}mm;overflow:hidden;break-after:page}
.page:last-child{break-after:auto}
.label{position:absolute;top:0;width:${s.width}mm;height:${s.height}mm;overflow:hidden}
.content{position:absolute;display:flex;flex-direction:column;justify-content:center;text-align:center;overflow:hidden}
.inner{display:flex;flex-direction:column;align-items:center;flex-shrink:0}
.inner>*{flex-shrink:0;max-width:100%}
.name{font-weight:bold;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}
.line{white-space:nowrap;overflow:hidden}
.price{font-weight:bold;font-size:1.2em}
.error{font-weight:bold;border:1px solid #000}
</style></head><body>${pages.join('')}</body></html>`;
}
