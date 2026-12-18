// Whitelist validation for print profile settings: unknown keys are rejected.
const flags = keys => Object.fromEntries(keys.map(k => [k, 'bool']));
const margin = [0, 15];
const RULES = {
  receipt: {
    paperWidth: [58, 80], marginLeft: margin, marginRight: margin, marginTop: margin, marginBottom: [0, 30],
    fontFamily: ['courier', 'consolas', 'arial', 'verdana'], baseFont: [8, 20], itemFont: [8, 24],
    weight: ['normal', 'bold', 'extrabold'],
    show: flags(['logo', 'shop', 'billNo', 'customer', 'cashier', 'discount', 'savings', 'payments', 'loyalty', 'footer']),
    barcode: { enabled: 'bool', position: ['top', 'bottom'], height: [5, 25], barDots: [1, 3], showNumber: 'bool' },
  },
  label: {
    width: [15, 76], height: [10, 150], gap: [0, 10], columns: [1, 4], columnGap: [0, 10],
    marginTop: margin, marginBottom: margin, marginLeft: margin, marginRight: margin,
    offsetX: [-10, 10], offsetY: [-10, 10], orientation: ['normal', 'rotated'],
    barcodeType: ['CODE128', 'CODE39'], barcodeHeight: [3, 40], barDots: [1, 4], fontSize: [5, 20],
    density: [0, 15], speed: [1, 6], direction: [0, 1], directX: [-80, 80], directY: [-80, 80],
    show: flags(['sku', 'name', 'variant', 'price', 'shop']),
  },
};

function check(rule, value, path) {
  const fail = () => { throw Object.assign(Error(`Invalid ${path}`), { status: 400 }); };
  if (rule === 'bool') { if (typeof value !== 'boolean') fail(); return value; }
  if (Array.isArray(rule)) {
    if (path === 'settings.paperWidth' || typeof rule[0] === 'string') { if (!rule.includes(value)) fail(); return value; }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < rule[0] || value > rule[1]) fail();
    return value;
  }
  if (!value || typeof value !== 'object' || Object.keys(value).some(k => !Object.hasOwn(rule, k))) fail();
  return Object.fromEntries(Object.entries(rule).map(([k, r]) => [k, check(r, value[k], `${path}.${k}`)]));
}

function validateProfile(body) {
  const bad = message => { throw Object.assign(Error(message), { status: 400 }); };
  const { type } = body || {};
  if (!Object.hasOwn(RULES, type)) bad('Profile type must be receipt or label');
  const name = String(body.name || '').trim();
  if (!name || name.length > 100) bad('Profile name is required (up to 100 characters)');
  const settings = check(RULES[type], body.settings, 'settings');
  if (type === 'label') {
    if (settings.columns * settings.width + (settings.columns - 1) * settings.columnGap > 76) bad('Columns are wider than the 76mm print head');
    if (settings.marginLeft + settings.marginRight >= settings.width || settings.marginTop + settings.marginBottom >= settings.height) bad('Margins leave no printable area');
  }
  return { type, name, settings };
}

module.exports = { validateProfile };
