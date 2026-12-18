import { useCallback, useEffect, useState } from 'react';
import { agentRequest, saveDirectSettings } from '../print/directPrint';

const input = 'rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white';
const action = 'rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium disabled:opacity-50 dark:border-slate-600';

export default function DirectPrintPanel({ settings, onChange, onTest, onCalibrate, disabled }) {
  const [status, setStatus] = useState({ text: 'Checking the print helper…' });
  const { method, port, token } = settings;
  const check = useCallback(async () => {
    setStatus({ text: 'Checking the print helper…' });
    try {
      const { printer } = await agentRequest({ port, token }, '/status');
      setStatus(printer ? { ok: true, text: `Connected. Printer: ${printer}` } : { text: 'Connected, but no printer name is set in the helper config.' });
    } catch (e) { setStatus({ text: e.message }); }
  }, [port, token]);
  useEffect(() => {
    if (method !== 'direct') return undefined;
    const timer = setTimeout(check, 400);
    return () => clearTimeout(timer);
  }, [method, check]);

  const set = (key, value) => { const next = { ...settings, [key]: value }; saveDirectSettings(next); onChange(next); };

  return <div className="space-y-2 text-sm">
    <label className="block">Print method on this PC{' '}
      <select className={input} value={method} onChange={e => set('method', e.target.value)}>
        <option value="browser">Browser</option>
        <option value="direct">Direct (label printer)</option>
      </select>
    </label>
    {method === 'direct' && <>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs">Helper port<input className={`${input} block w-24`} inputMode="numeric" value={port} onChange={e => set('port', e.target.value.replace(/\D/g, ''))} /></label>
        <label className="min-w-0 flex-1 text-xs">Helper token<input className={`${input} block w-full font-mono`} type="password" autoComplete="off" value={token} onChange={e => set('token', e.target.value)} /></label>
      </div>
      <p role="status" className={status.ok ? 'text-emerald-600' : 'text-red-600'}>● {status.text}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={action} onClick={check}>Recheck</button>
        <button type="button" className={action} disabled={disabled} onClick={onTest}>Test label</button>
        <button type="button" className={action} disabled={disabled} onClick={onCalibrate}>Calibrate gap</button>
      </div>
    </>}
  </div>;
}
