export const DEFAULT_RECEIPT = {
  paperWidth: 80, marginLeft: 2, marginRight: 2, marginTop: 2, marginBottom: 4,
  fontFamily: 'courier', baseFont: 12, itemFont: 13, weight: 'bold',
  show: { logo: true, shop: true, billNo: true, customer: true, cashier: true, discount: true, savings: true, payments: true, loyalty: true, footer: true },
  barcode: { enabled: true, position: 'bottom', height: 10, barDots: 2, showNumber: true },
};

export const DEFAULT_LABEL = {
  width: 50, height: 30, gap: 2, columns: 1, columnGap: 2,
  marginTop: 1, marginBottom: 1, marginLeft: 1, marginRight: 1, offsetX: 0, offsetY: 0,
  orientation: 'normal', barcodeType: 'CODE128', barcodeHeight: 10, barDots: 2, fontSize: 10,
  density: 8, speed: 4, direction: 1, directX: 0, directY: 0,
  show: { sku: true, name: true, variant: true, price: true, shop: false },
};
