import test from 'node:test';
import assert from 'node:assert/strict';
import { createBillScanReader, findScannedBill } from '../src/print/billScan.js';

class Field {
  constructor(type, value) { this.tagName = 'INPUT'; this.type = type; this._value = value; }
  get value() { return this._value; }
  set value(v) { this._value = v; }
  dispatchEvent() {}
}

// Plays keystrokes the way a wedge scanner does; an unprevented key is typed into the field.
function scan(text, field = { tagName: 'BODY' }, gapMs = 10) {
  const scans = [];
  let clock = 1000, enterSwallowed = false;
  const read = createBillScanReader(number => scans.push(number), () => clock);
  for (const key of [...text, 'Enter']) {
    clock += gapMs;
    let prevented = false;
    read({ key, target: field, preventDefault: () => { prevented = true; }, stopImmediatePropagation: () => {} });
    if (key === 'Enter') enterSwallowed = prevented;
    else if (!prevented && field instanceof Field && (field.type === 'text' || /\d/.test(key))) field.value += key;
  }
  return { scans, enterSwallowed };
}

test('Billing: a bill number is reported and its Enter never reaches the page', () => {
  assert.deepEqual(scan('ORD-2026-000045'), { scans: ['ORD-2026-000045'], enterSwallowed: true });
});

test('Billing: a focused text box is left as it was', () => {
  const search = new Field('text', 'wipes');
  scan('ORD-2026-000045', search);
  assert.equal(search.value, 'wipes');
});

test('a number box does not absorb any of a scanned bill number', () => {
  const quantity = new Field('number', '2');
  const result = scan('ORD-2026-000045', quantity);
  assert.equal(quantity.value, '2');
  assert.deepEqual(result.scans, ['ORD-2026-000045']);
});

test('product scans and slow typing are not intercepted', () => {
  const quantity = new Field('number', '');
  assert.deepEqual(scan('100001', quantity), { scans: [], enterSwallowed: false });
  assert.equal(quantity.value, '100001');
  assert.deepEqual(scan('ORD-2026-000045', new Field('text', ''), 250).scans, []);
});

test('Returns: a full bill number opens exactly that bill', () => {
  const orders = [{ id: 1, order_number: 'ORD-2026-000044' }, { id: 2, order_number: 'ORD-2026-000045' }];
  assert.equal(findScannedBill(' ord-2026-000045 ', orders).id, 2);
  assert.equal(findScannedBill('ORD-2026', orders), undefined);
  assert.equal(findScannedBill('ORD-2026-000099', orders), undefined);
});
