const { execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

// The printer name travels as its own argument, never inside a command string.
async function sendRaw(printer, bytes, run = execFile) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'littora-label-'));
  const file = path.join(dir, 'job.tspl');
  try {
    await fs.writeFile(file, bytes);
    await new Promise((resolve, reject) => run('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'raw-print.ps1'), '-Printer', printer, '-Path', file],
      { timeout: 30000, windowsHide: true },
      (error, stdout, stderr) => error
        ? reject(Error(`Windows could not send the job to "${printer}": ${String(stderr || error.message).split('\n')[0].trim()}`))
        : resolve()));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

module.exports = { sendRaw };
