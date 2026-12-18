// Local helper for the shop PC: takes label jobs from the POS and sends raw TSPL to the printer.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { buildLabels, buildCalibration } = require('./tspl');
const { sendRaw } = require('./spooler');

const sameToken = (a, b) => {
  const hash = v => crypto.createHash('sha256').update(String(v)).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
};

function createServer(config, send = sendRaw) {
  if (!config.token || config.token.length < 16) throw Error('config.json needs a token of at least 16 characters');
  const server = http.createServer(async (req, res) => {
    const reply = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    try {
      // The Host check stops another website reaching the helper by pointing its own domain at 127.0.0.1.
      const port = server.address().port;
      if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) return reply(403, { message: 'Unknown host' });
      if (req.headers.origin !== config.allowedOrigin) return reply(403, { message: 'This origin is not allowed. Check allowedOrigin in config.json.' });
      res.setHeader('Access-Control-Allow-Origin', config.allowedOrigin);
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type, X-Print-Token',
          'Access-Control-Allow-Private-Network': 'true',
        });
        return res.end();
      }
      if (!sameToken(req.headers['x-print-token'] || '', config.token)) return reply(401, { message: 'Wrong helper token' });
      if (req.method === 'GET' && req.url === '/status') return reply(200, { ok: true, printer: config.printerName || null });
      if (req.method !== 'POST' || !['/labels', '/calibrate'].includes(req.url)) return reply(404, { message: 'Not found' });

      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 2e6) return reply(413, { message: 'Job is too large' });
        chunks.push(chunk);
      }
      let job;
      try { job = JSON.parse(Buffer.concat(chunks)); } catch { return reply(400, { message: 'Invalid job' }); }
      const bytes = req.url === '/labels' ? buildLabels(job) : buildCalibration(job?.profile);
      if (!config.printerName) return reply(409, { message: 'No printer name is set in the helper config.json' });
      await send(config.printerName, bytes);
      reply(200, { ok: true });
    } catch (error) {
      if (!error.status) console.error(error.message);
      reply(error.status || 502, { message: error.message });
    }
  });
  return server;
}

function loadConfig(file = path.join(__dirname, 'config.json')) {
  if (!fs.existsSync(file)) {
    const example = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.example.json'), 'utf8'));
    fs.writeFileSync(file, JSON.stringify({ ...example, token: crypto.randomBytes(24).toString('hex') }, null, 2));
    console.log(`Created ${file}. Set allowedOrigin and printerName, then start again.`);
    process.exit(0);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
}

if (require.main === module) {
  const config = loadConfig();
  createServer(config).listen(config.port || 9310, '127.0.0.1', () =>
    console.log(`Print helper on http://127.0.0.1:${config.port || 9310} for ${config.allowedOrigin}; printer: ${config.printerName || '(not set)'}`));
}

module.exports = { createServer };
