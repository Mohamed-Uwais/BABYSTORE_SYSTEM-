const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createServer } = require('../server');
const { sendRaw } = require('../spooler');
const samples = require('./samples');

const config = { allowedOrigin: 'https://pos.test', token: 'test-token-0123456789', printerName: 'Mock Printer' };

async function start(t, settings = config) {
  const jobs = [];
  const server = createServer(settings, async (printer, bytes) => jobs.push({ printer, bytes }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const call = (path, { method = 'GET', origin = config.allowedOrigin, token = config.token, body } = {}) =>
    fetch(`http://127.0.0.1:${server.address().port}${path}`, { method, headers: { Origin: origin, 'X-Print-Token': token }, body: body && JSON.stringify(body) });
  return { jobs, call, server };
}

test('only the POS origin with the token can print', async t => {
  const { jobs, call, server } = await start(t);
  assert.equal(server.address().address, '127.0.0.1');
  const body = samples['30x20'];
  assert.equal((await call('/labels', { method: 'POST', body, origin: 'https://evil.test' })).status, 403);
  assert.equal((await call('/labels', { method: 'POST', body, token: 'wrong' })).status, 401);
  assert.equal(jobs.length, 0);
  const preflight = await call('/labels', { method: 'OPTIONS', token: '' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-private-network'), 'true');
  assert.equal((await call('/labels', { method: 'POST', body })).status, 200);
  assert.equal(jobs[0].printer, 'Mock Printer');
  assert.match(jobs[0].bytes.toString(), /^SIZE 30 mm,20 mm\r\n/);
});

test('nothing is sent without a configured printer name', async t => {
  const { jobs, call } = await start(t, { ...config, printerName: '' });
  assert.equal((await call('/labels', { method: 'POST', body: samples['30x20'] })).status, 409);
  assert.equal(jobs.length, 0);
});

test('the spooler passes the printer name as an argument and removes the job file', async () => {
  let seen;
  await sendRaw('Name; with "quotes"', Buffer.from('CLS'), (file, args, options, done) => {
    seen = { file, args, content: fs.readFileSync(args.at(-1), 'utf8') };
    done(null, '', '');
  });
  assert.equal(seen.file, 'powershell.exe');
  assert.equal(seen.args[seen.args.indexOf('-Printer') + 1], 'Name; with "quotes"');
  assert.equal(seen.content, 'CLS');
  assert.ok(!fs.existsSync(seen.args.at(-1)));
  await assert.rejects(sendRaw('p', Buffer.from('x'), (f, a, o, done) => done(Error('boom'), '', 'Printer not found\n')), /Printer not found/);
});
