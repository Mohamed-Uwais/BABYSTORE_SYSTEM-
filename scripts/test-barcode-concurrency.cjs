// Needs real MySQL row locks, so it is not part of `npm test`.
// Usage: LABELS_TEST_DB=<migrated local *_test database> node scripts/test-barcode-concurrency.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fromBackend = require('node:module').createRequire(path.resolve(__dirname, '../backend/package.json'));

test('concurrent barcode generation never returns the same number', async t => {
  const database = process.env.LABELS_TEST_DB;
  assert.match(database || '', /^[a-z0-9_]+_test$/, 'set LABELS_TEST_DB to a local *_test database');
  fromBackend('dotenv').config({ path: path.resolve(__dirname, '../backend/.env'), quiet: true });
  const { DB_USER: user, DB_PASSWORD: password, DB_PORT: port } = process.env;
  const db = fromBackend('mysql2/promise').createPool({ host: '127.0.0.1', port, user, password, database, connectionLimit: 10 });
  t.after(() => db.end());
  const configPath = fromBackend.resolve('./src/config/db');
  require.cache[configPath] = { id: configPath, filename: configPath, loaded: true, exports: db };
  const { reserveNext } = fromBackend('./src/models/barcodeValueModel');

  for (let round = 0; round < 20; round++) {
    const [a, b] = await Promise.all([reserveNext(), reserveNext()]);
    assert.notEqual(a, b);
  }
  const many = await Promise.all(Array.from({ length: 40 }, () => reserveNext()));
  assert.equal(new Set(many).size, 40);
});
