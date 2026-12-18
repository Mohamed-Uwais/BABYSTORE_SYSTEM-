import { useCallback, useEffect, useState } from 'react';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import PageWrapper from '../components/PageWrapper';
import DirectPrintPanel from '../components/DirectPrintPanel';
import { agentRequest, buildLabelJob, loadDirectSettings, nameIsCut } from '../print/directPrint';
import { DEFAULT_LABEL, DEFAULT_RECEIPT } from '../print/defaults';
import { buildReceiptHTML, receiptWidth } from '../print/receiptDocument';
import { barcodeFit, buildLabelHTML, labelCode, overflowsHeight, pageSize, tooWideForLabel } from '../print/labelDocument';
import { DOTS_PER_MM } from '../print/barcode';
import { printDocument } from '../print/printDocument';
import { SAMPLE_LABEL_ITEM, SAMPLE_ORDER } from '../print/sample';
import { fuzzySearchProducts } from '../utils/fuzzySearch';

const input = 'w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white';
const card = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';
const action = 'rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium disabled:opacity-50 dark:border-slate-600';

const FIELDS = {
  receipt: [
    ['paperWidth', 'Paper width (mm)', [[58, '58'], [80, '80']]],
    ['marginLeft', 'Left margin (mm)'], ['marginRight', 'Right margin (mm)'], ['marginTop', 'Top margin (mm)'], ['marginBottom', 'Bottom margin (mm)'],
    ['fontFamily', 'Font', [['courier', 'Courier (monospace)'], ['consolas', 'Consolas (monospace)'], ['arial', 'Arial (sans)'], ['verdana', 'Verdana (sans)']]],
    ['baseFont', 'Base font size (px)'], ['itemFont', 'Item name size (px)'],
    ['weight', 'Text weight', [['normal', 'Normal'], ['bold', 'Bold'], ['extrabold', 'Extra bold']]],
    ['barcode.position', 'Bill barcode position', [['top', 'Top'], ['bottom', 'Bottom']]],
    ['barcode.height', 'Barcode height (mm)'],
    ['barcode.barDots', 'Bar width (dots)', [[1, '1'], [2, '2'], [3, '3']]],
  ],
  label: [
    ['width', 'Label width (mm)'], ['height', 'Label height (mm)'], ['gap', 'Gap between rows (mm)'],
    ['columns', 'Columns'], ['columnGap', 'Column gap (mm)'],
    ['marginLeft', 'Left margin (mm)'], ['marginRight', 'Right margin (mm)'], ['marginTop', 'Top margin (mm)'], ['marginBottom', 'Bottom margin (mm)'],
    ['offsetX', 'Nudge right (mm)'], ['offsetY', 'Nudge down (mm)'],
    ['orientation', 'Orientation', [['normal', 'Normal'], ['rotated', 'Rotated 90°']]],
    ['barcodeType', 'Barcode type', [['CODE128', 'Code 128'], ['CODE39', 'Code 39']]],
    ['barcodeHeight', 'Barcode height (mm)'], ['barDots', 'Bar width (dots)'], ['fontSize', 'Font size (direct: 5-9 small, 10-11 medium, 12-15 large)'],
    ['density', 'Direct: density (0-15)'], ['speed', 'Direct: speed (1-6)'],
    ['direction', 'Direct: direction', [[0, '0'], [1, '1']]],
    ['directX', 'Direct: X offset (dots)'], ['directY', 'Direct: Y offset (dots)'],
  ],
};

const read = (object, path) => path.split('.').reduce((o, k) => o[k], object);
const write = (object, path, value) => {
  const [head, ...rest] = path.split('.');
  return { ...object, [head]: rest.length ? write(object[head], rest.join('.'), value) : value };
};
// Profiles saved before a setting existed get its default.
const complete = p => p && (p.type === 'label' ? { ...p, settings: { ...DEFAULT_LABEL, ...p.settings } } : p);
const words = key => key.replace(/([A-Z])/g, ' $1').toLowerCase();

export default function PrintLabels() {
  const { user } = useAuth();
  const toast = useToast();
  const canEdit = ['owner', 'admin'].includes(user?.role);
  const [profiles, setProfiles] = useState([]);
  const [draft, setDraft] = useState(null);
  const [store, setStore] = useState(null);
  const [variants, setVariants] = useState([]);
  const [search, setSearch] = useState('');
  const [quantities, setQuantities] = useState({});
  const [copies, setCopies] = useState(1);
  const [loadError, setLoadError] = useState('');
  const [tooTall, setTooTall] = useState(false);
  const [direct, setDirect] = useState(loadDirectSettings);
  const [directError, setDirectError] = useState(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async selectId => {
    try {
      const [p, s, v] = await Promise.all([client.get('/print-profiles'), client.get('/settings'), client.get('/settings/label-variants')]);
      const all = p.data.data.map(complete);
      setProfiles(all);
      setStore(s.data.data);
      setVariants(v.data.data);
      setDraft(all.find(x => x.id === selectId) || all[0] || null);
    } catch (e) {
      setLoadError(e.response?.data?.message || 'Could not load print profiles. Has 018_print_labels.sql been applied?');
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(request, message) {
    try {
      const res = await request();
      toast.success(message);
      await load(res.data.data?.id);
    } catch (e) { toast.error(e.response?.data?.message || 'Request failed'); }
  }

  const s = draft?.settings;
  const isLabel = draft?.type === 'label';
  const usable = s && FIELDS[draft.type].every(([path]) => read(s, path) !== '' && !Number.isNaN(read(s, path)));
  const fit = usable && isLabel ? barcodeFit(labelCode(SAMPLE_LABEL_ITEM), s) : null;
  const size = usable ? (isLabel ? pageSize(s) : { width: receiptWidth(s), height: null }) : null;
  const preview = !usable ? '' : isLabel
    ? buildLabelHTML(Array(s.columns).fill(SAMPLE_LABEL_ITEM), s, store?.store_name)
    : buildReceiptHTML(SAMPLE_ORDER, store, s);

  const selected = variants.map(v => ({ ...v, quantity: Number(quantities[v.variant_id]) || 0 })).filter(v => v.quantity > 0);
  const tooWide = isLabel && usable ? tooWideForLabel(selected, s) : [];
  const cutNames = isLabel && usable && direct.method === 'direct' ? selected.filter(v => nameIsCut(v.name, s)) : [];
  const total = selected.reduce((n, v) => n + v.quantity, 0) * copies;

  function browserPrint(list) {
    const items = list.flatMap(v => Array(v.copies).fill(v));
    printDocument(buildLabelHTML(items, s, store?.store_name), {
      widthMm: size.width, heightMm: size.height,
      check: doc => overflowsHeight(doc) && 'Some labels are taller than the label size. Lower the barcode height or font size, or hide a field.',
    }).catch(e => toast.error(e.message));
  }

  // A failure stays on screen with a browser-print fallback; nothing is retried automatically.
  async function sendDirect(path, body, done, fallback) {
    setSending(true);
    setDirectError(null);
    try {
      await agentRequest(direct, path, body());
      toast.success(done);
    } catch (e) { setDirectError({ message: e.message, fallback }); }
    finally { setSending(false); }
  }
  const printDirect = list => sendDirect('/labels', () => buildLabelJob(list, s, store?.store_name), 'Sent to the label printer', () => browserPrint(list));

  const chosen = () => selected.map(v => ({ ...v, copies: v.quantity * copies }));
  const printLabels = () => (direct.method === 'direct' ? printDirect : browserPrint)(chosen());

  return (
    <PageWrapper className="h-full overflow-y-auto bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
        <h1 className="text-lg font-semibold text-slate-900 dark:text-white">Print & Labels</h1>
        {loadError && <p role="alert" className="text-sm text-red-600">{loadError}</p>}
        {!canEdit && <p className="text-sm text-slate-500">Read only: ask the owner to change a profile.</p>}

        <div className="grid items-start gap-4 md:grid-cols-[190px_minmax(0,1fr)] lg:grid-cols-[170px_270px_minmax(0,1fr)]">
          <section className={`${card} space-y-2`}>
            {['receipt', 'label'].map(type => <div key={type}>
              <h2 className="text-xs font-semibold uppercase text-slate-400">{type} profiles</h2>
              {profiles.filter(p => p.type === type).map(p => <button key={p.id} onClick={() => setDraft(p)}
                className={`block w-full rounded-lg px-2 py-1.5 text-left text-sm ${draft?.id === p.id ? 'bg-brand-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                {p.name}{p.is_default && ' ★'}
              </button>)}
              {canEdit && <button className={`${action} mt-1 w-full`} onClick={() => setDraft({ type, name: `New ${type}`, settings: type === 'label' ? DEFAULT_LABEL : DEFAULT_RECEIPT })}>+ New {type}</button>}
            </div>)}
          </section>

          {draft && <form className={`${card} space-y-2`} onSubmit={e => {
            e.preventDefault();
            run(() => draft.id ? client.put(`/print-profiles/${draft.id}`, draft) : client.post('/print-profiles', draft), 'Profile saved');
          }}>
            <label className="block text-xs">Name<input className={input} disabled={!canEdit} required maxLength={100} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
            <div className="grid grid-cols-2 gap-2">
              {FIELDS[draft.type].map(([path, title, options]) => <label key={path} className="block text-xs">{title}
                {options
                  ? <select className={input} disabled={!canEdit} value={read(s, path)} onChange={e => setDraft({ ...draft, settings: write(s, path, typeof options[0][0] === 'number' ? Number(e.target.value) : e.target.value) })}>
                    {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                  </select>
                  : <input type="number" step="any" className={input} disabled={!canEdit} value={read(s, path)} onChange={e => setDraft({ ...draft, settings: write(s, path, e.target.value === '' ? '' : Number(e.target.value)) })} />}
              </label>)}
            </div>
            <div className="grid grid-cols-2 gap-1 text-xs">
              {[...Object.keys(s.show).map(k => [`show.${k}`, words(k)]), ...(isLabel ? [] : [['barcode.enabled', 'bill barcode'], ['barcode.showNumber', 'number under barcode']])].map(([path, title]) =>
                <label key={path}><input type="checkbox" disabled={!canEdit} checked={read(s, path)} onChange={e => setDraft({ ...draft, settings: write(s, path, e.target.checked) })} /> {title}</label>)}
            </div>
            {canEdit && <div className="flex flex-wrap gap-2">
              <button className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white">Save</button>
              {draft.id && !draft.is_default && <>
                <button type="button" className={action} onClick={() => run(() => client.post(`/print-profiles/${draft.id}/default`), 'Default changed')}>Set default</button>
                <button type="button" className={action} onClick={() => window.confirm(`Delete "${draft.name}"?`) && run(() => client.delete(`/print-profiles/${draft.id}`), 'Profile deleted')}>Delete</button>
              </>}
            </div>}
          </form>}

          {draft && <section className={`${card} min-w-0 space-y-2 md:col-start-2 lg:col-start-3`}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Preview (true scale)</h2>
              <button type="button" className={action} disabled={!usable} onClick={() => printDocument(preview, { widthMm: size.width, heightMm: size.height ?? undefined })}>Test print</button>
            </div>
            {size && <p className="text-xs text-slate-500">
              {size.width}mm{size.height ? ` x ${size.height}mm` : ' wide, continuous'} = {size.width * DOTS_PER_MM}{size.height ? ` x ${size.height * DOTS_PER_MM}` : ''} dots at 203 dpi
            </p>}
            {fit && !fit.ok && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm font-medium text-red-700">
              {fit.needed ? `Barcode needs ${fit.needed} dots but only ${fit.available} are printable. Widen the label, reduce margins or bar width, or use a shorter barcode number.` : 'This value cannot be encoded in the chosen barcode type.'}
            </p>}
            {isLabel && tooTall && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm font-medium text-red-700">
              The sample label is taller than {s.height}mm and would be clipped. Lower the barcode height or font size, or hide a field.
            </p>}
            <div className="overflow-auto rounded-lg bg-slate-200 p-3 dark:bg-slate-700">
              <iframe title="Print preview" scrolling="no" sandbox="allow-same-origin" srcDoc={preview} className="mx-auto block border-0 bg-white shadow"
                style={{ width: size ? `${size.width}mm` : 0, height: size?.height ? `${size.height}mm` : 600 }}
                onLoad={e => {
                  if (!size?.height) e.target.style.height = `${e.target.contentDocument.body.scrollHeight}px`;
                  setTooTall(isLabel && overflowsHeight(e.target.contentDocument));
                }} />
            </div>
          </section>}
        </div>

        {isLabel && <section className={card}>
          <DirectPrintPanel settings={direct} onChange={next => { setDirect(next); setDirectError(null); }} disabled={!usable || sending}
            onTest={() => printDirect([{ ...SAMPLE_LABEL_ITEM, copies: 1 }])}
            onCalibrate={() => window.confirm('Calibrating feeds a few blank labels. Continue?') && sendDirect('/calibrate', () => ({ profile: s }), 'Calibration sent')} />
          {directError && <div role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-sm font-medium text-red-700">
            {directError.message}
            {directError.fallback && <button type="button" className={`${action} ml-2`} onClick={() => { setDirectError(null); directError.fallback(); }}>Print with browser instead</button>}
          </div>}
        </section>}

        {isLabel && <section className={`${card} space-y-2`}>
          <h2 className="text-sm font-semibold">Print product labels with “{draft.name}”</h2>
          <input className={input} placeholder="Search by name or SKU" value={search} onChange={e => setSearch(e.target.value)} />
          <div className="max-h-64 overflow-y-auto">
            {(search ? fuzzySearchProducts(variants, search) : variants).map(v => <label key={v.variant_id} className="flex items-center justify-between gap-3 py-1 text-sm">
              <span>{v.name} · {v.variant_label} <span className="font-mono text-xs text-slate-400">{v.sku} → {labelCode(v)}</span></span>
              <input aria-label={`Quantity for ${v.sku}`} type="number" min="0" max="500" className={`${input} !w-20`} value={quantities[v.variant_id] ?? ''} onChange={e => setQuantities({ ...quantities, [v.variant_id]: e.target.value })} />
            </label>)}
          </div>
          {tooWide.length > 0 && <p role="alert" className="text-sm font-medium text-red-600">Barcode too wide for this label: {tooWide.map(v => v.sku).join(', ')}. Give these a barcode number in Inventory or use a wider label.</p>}
          {cutNames.length > 0 && <p role="alert" className="text-sm font-medium text-amber-600">Name too long, its end will not print: {cutNames.map(v => v.sku).join(', ')}. Shorten the name or lower the font size.</p>}
          <div className="flex items-center gap-3 text-sm">
            <label>Copies <input type="number" min="1" max="50" className={`${input} !w-20`} value={copies} onChange={e => setCopies(Math.min(50, Math.max(1, Math.trunc(Number(e.target.value)) || 1)))} /></label>
            <button type="button" className={action} disabled={!usable || sending || !total || total > 1000 || tooWide.length > 0} onClick={printLabels}>{sending ? 'Sending…' : `Print ${total} labels`}</button>
          </div>
        </section>}

        <p className="text-xs text-slate-500">In the print dialog choose the Xprinter, scale 100% and no headers or footers. For labels, set the same size and gap in the printer driver.</p>
      </div>
    </PageWrapper>
  );
}
