import test from 'node:test';
import assert from 'node:assert/strict';
import { agentRequest, buildLabelJob, nameIsCut, packBitmap } from '../src/print/directPrint.js';

const profile = { show: { name: true, variant: true, shop: false } };

test('a job carries no cost and only renders bitmaps for non-ASCII text', () => {
  const job = buildLabelJob([{ sku: 'A', name: 'කිරි', variant_label: 'Blue', retail_price: '10.00', cost_price: 7, copies: 2 }], profile, 'Shop', text => ({ text }));
  assert.equal(job.items[0].price, 10);
  assert.ok(!JSON.stringify(job).includes('cost'));
  assert.deepEqual(job.items[0].bitmaps, { name: { text: 'කිරි' } });
});

test('black pixels become 0 bits and padding stays white', () => {
  const rgba = new Uint8Array(10 * 4).fill(255);
  rgba[0] = 0;
  const { widthBytes, data } = packBitmap(rgba, 10, 1);
  assert.equal(widthBytes, 2);
  assert.deepEqual([...atob(data)].map(c => c.charCodeAt(0)), [0x7f, 0xff]);
});

test('an unreachable helper is reported, never swallowed', async () => {
  const dead = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(agentRequest({ port: '9310', token: 't' }, '/status', undefined, dead), /not reachable/);
  await assert.rejects(agentRequest({ port: '9310', token: 't' }, '/labels', {}, dead), /Check the printer before printing again/);
});

test('warns only when a name needs more than two printed lines', () => {
  const label = { width: 38, marginLeft: 1, marginRight: 1, fontSize: 10, show: { name: true } };
  const long = 'Extra Long Adjustable Baby Carrier with Padded Shoulder Straps';
  assert.equal(nameIsCut('Feeding Bottle Premium', label), false);
  assert.equal(nameIsCut(long, label), true);
  assert.equal(nameIsCut(long, { ...label, show: { name: false } }), false);
  assert.equal(nameIsCut('කිරි බෝතලය', label, text => text.length * 10), false);
});
