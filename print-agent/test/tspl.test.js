const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildLabels, buildCalibration } = require('../tspl');
const samples = require('./samples');

for (const [name, job] of Object.entries(samples)) {
  test(`TSPL snapshot for ${name}`, () => {
    const expected = fs.readFileSync(path.join(__dirname, 'fixtures', `${name}.tspl`), 'utf8').replace(/\r?\n/g, '\r\n');
    assert.equal(buildLabels(job).toString('ascii'), expected);
  });
}
const job = change => ({ ...samples['38x25'], ...change });
const withItem = change => job({ items: [{ ...samples['38x25'].items[0], ...change }] });

test('cost never appears and text cannot inject printer commands', () => {
  const out = buildLabels(withItem({ name: 'A"\r\nPRINT 99\r\n' })).toString();
  assert.ok(!out.includes('700'));
  assert.equal(out.split('\r\n').filter(line => line.startsWith('PRINT')).length, 1);
  assert.ok(out.includes('\\["]'));
});

test('non-ASCII names are sent as BITMAP with the exact bytes', () => {
  assert.throws(() => buildLabels(withItem({ name: 'කිරි බෝතලය' })), /bitmap/);
  const data = Buffer.from([0xff, 0x00, 0x0d, 0x0a]);
  const out = buildLabels(withItem({ name: 'කිරි', bitmaps: { name: { widthBytes: 2, height: 2, data: data.toString('base64') } } }));
  const at = out.indexOf('BITMAP ');
  const header = /^BITMAP \d+,\d+,2,2,0,/.exec(out.subarray(at).toString('latin1'))[0];
  assert.deepEqual(out.subarray(at + header.length, at + header.length + 4), data);
});

test('refuses a barcode or layout that does not fit, and negative offsets stay valid', () => {
  assert.throws(() => buildLabels(withItem({ barcode_value: null, sku: 'VERY-LONG-SKU-VALUE-123' })), /needs \d+ dots/);
  assert.throws(() => buildLabels(job({ profile: { ...samples['38x25'].profile, barcodeHeight: 25 } })), /tall/);
  const out = buildLabels(job({ profile: { ...samples['38x25'].profile, directX: -8, directY: 4 } })).toString();
  assert.match(out, /REFERENCE 0,4\r\n/);
});

test('calibration sends GAPDETECT and prints nothing', () => {
  assert.equal(buildCalibration(samples['30x20'].profile).toString(), 'SIZE 30 mm,20 mm\r\nGAP 2 mm,0\r\nGAPDETECT\r\n');
});
