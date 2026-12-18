const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

require.cache[require.resolve('../src/config/db')] = { exports: {}, loaded: true };
const writes = [];
const stored = { id: 1, type: 'label', name: 'L', is_default: false, settings: {} };
const modelPath = require.resolve('../src/models/printProfileModel');
require.cache[modelPath] = { id: modelPath, filename: modelPath, loaded: true, exports: {
  list: async () => [stored], get: async () => stored,
  create: async () => writes.push('create'), update: async () => writes.push('update'),
  remove: async () => writes.push('remove'), setDefault: async () => writes.push('setDefault'),
} };

test('a cashier can read print profiles but every write is 403', async t => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => { req.user = { id: 2, role: 'cashier', permissions: ['billing', 'settings'] }; next(); });
  app.use('/', require('../src/routes/printProfileRoutes'));
  const server = app.listen(0);
  t.after(() => server.close());
  const call = (method, url) => fetch(`http://127.0.0.1:${server.address().port}${url}`, {
    method, headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : '{}',
  });

  assert.equal((await call('GET', '/')).status, 200);
  for (const [method, url] of [['POST', '/'], ['PUT', '/1'], ['DELETE', '/1'], ['POST', '/1/default']]) {
    assert.equal((await call(method, url)).status, 403, `${method} ${url}`);
  }
  assert.deepEqual(writes, []);
});
