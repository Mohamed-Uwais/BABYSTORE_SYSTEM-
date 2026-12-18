import test from 'node:test';
import assert from 'node:assert/strict';
import { barcodeFit, buildLabelHTML, tooWideForLabel } from '../src/print/labelDocument.js';
import { DEFAULT_LABEL } from '../src/print/defaults.js';

const small = { ...DEFAULT_LABEL, width: 30, height: 20 };
const longSku = { sku: 'LTPBPL30', name: 'Bottle', retail_price: 1250, cost_price: 777 };
const numbered = { ...longSku, barcode_value: 100001 };

test('a barcode wider than the label is blocked, not squeezed', () => {
  const fit = barcodeFit('LTPBPL30', small);
  assert.equal(fit.ok, false);
  assert.ok(fit.needed > fit.available);
  assert.deepEqual(tooWideForLabel([longSku, numbered], small), [longSku]);
  const html = buildLabelHTML([longSku], small);
  assert.match(html, /Barcode does not fit/);
  assert.doesNotMatch(html, /<svg/);
});

test('a short barcode number fits the same label and cost is never printed', () => {
  const html = buildLabelHTML([numbered], small);
  assert.match(html, /<svg/);
  assert.doesNotMatch(html, /777/);
});
