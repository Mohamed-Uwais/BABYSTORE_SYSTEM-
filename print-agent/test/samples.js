// The two seeded label profiles with sample items.
const base = { gap: 2, columns: 1, columnGap: 2, marginTop: 1, marginBottom: 1, marginLeft: 1, marginRight: 1, offsetX: 0, offsetY: 0, orientation: 'normal', barcodeType: 'CODE128', barDots: 2 };
const item = { barcode_value: 100001, sku: 'LTPBPL30', name: 'Feeding Bottle Premium', variant_label: '300ml Blue', price: 1250, copies: 2, cost_price: 700 };
module.exports = {
  '30x20': { profile: { ...base, width: 30, height: 20, barcodeHeight: 7, fontSize: 8, show: { sku: false, name: true, variant: true, price: true, shop: false } }, items: [item] },
  '38x25': { profile: { ...base, width: 38, height: 25, barcodeHeight: 6, fontSize: 10, show: { sku: true, name: true, variant: true, price: true, shop: false } }, items: [item] },
};
