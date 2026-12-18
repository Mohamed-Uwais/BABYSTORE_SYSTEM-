import { useEffect, useMemo, useRef, useState } from 'react';
import client from '../api/client';
import { useToast } from '../context/ToastContext';
import { buildReceiptHTML, receiptWidth } from '../print/receiptDocument';
import { printDocument } from '../print/printDocument';
import { DEFAULT_RECEIPT } from '../print/defaults';

const printedKey = id => `receipt-printed-${id}`;

export default function Receipt({ orderId, onClose }) {
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [settings, setSettings] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [whatsappBusy, setWhatsappBusy] = useState(false);
  const frameRef = useRef(null);
  // The first print in this browser session is the original; every later one is a copy.
  const [printed, setPrinted] = useState(() => sessionStorage.getItem(printedKey(orderId)) === '1');

  useEffect(() => {
    Promise.all([
      client.get(`/orders/${orderId}`),
      client.get('/settings'),
      client.get('/print-profiles').then(r => r.data.data.find(p => p.type === 'receipt' && p.is_default)?.settings).catch(() => null),
    ]).then(([orderRes, settingsRes, saved]) => {
      setOrder(orderRes.data.data);
      setSettings(settingsRes.data.data);
      setProfile(saved || DEFAULT_RECEIPT);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [orderId]);

  const html = useMemo(() => order && profile ? buildReceiptHTML(order, settings, profile, { copy: printed }) : '', [order, settings, profile, printed]);

  function print() {
    const document = buildReceiptHTML(order, settings, profile, { copy: printed });
    printDocument(document, { widthMm: receiptWidth(profile) })
      .then(() => { sessionStorage.setItem(printedKey(orderId), '1'); setPrinted(true); })
      .catch(() => toast.error('Sale saved. Use the print button to try again.'));
  }

  async function handleWhatsApp() {
    const body = frameRef.current?.contentDocument?.body;
    if (!body) return;
    setWhatsappBusy(true);
    let phone = order.customer_phone?.replace(/[^0-9]/g, '') || '';
    if (phone.startsWith('0')) phone = '94' + phone.substring(1);
    const waUrl = phone ? `https://wa.me/${phone}` : 'https://wa.me/';
    try {
      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(body, { backgroundColor: '#ffffff', scale: 2, useCORS: true, logging: false });
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      const file = new File([blob], `receipt-${order.order_number}.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Receipt ${order.order_number}` });
      } else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = file.name;
        link.click();
        URL.revokeObjectURL(link.href);
        window.open(waUrl, '_blank');
        toast.info('Receipt downloaded! Attach it in the WhatsApp chat that just opened.');
      }
    } catch (err) {
      if (err.name !== 'AbortError') window.open(`${waUrl}?text=${encodeURIComponent(body.innerText)}`, '_blank');
    } finally { setWhatsappBusy(false); }
  }

  const button = 'rounded-lg px-4 py-2.5 text-sm font-semibold';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative flex w-full max-w-sm flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Receipt</h2>
          <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600">✕</button>
        </div>
        <div className="max-h-[70vh] overflow-auto bg-slate-100 py-3">
          {loading ? <p className="p-6 text-center text-sm text-slate-500">Loading receipt…</p>
            : !html ? <p className="p-6 text-center text-sm text-red-600">Could not load order.</p>
              : <iframe ref={frameRef} scrolling="no" title="Receipt preview" sandbox="allow-same-origin" srcDoc={html}
                  className="mx-auto block border-0 bg-white shadow" style={{ width: `${receiptWidth(profile)}mm` }}
                  onLoad={e => { e.target.style.height = `${e.target.contentDocument.body.scrollHeight}px`; }} />}
        </div>
        <div className="flex gap-2 border-t border-slate-200 px-5 py-4">
          <button onClick={print} disabled={!html} className={`${button} flex-1 bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50`}>
            {printed ? 'Print copy' : 'Print'}
          </button>
          <button onClick={handleWhatsApp} disabled={!html || whatsappBusy} className={`${button} flex-1 bg-green-600 text-white hover:bg-green-700 disabled:opacity-50`}>
            {whatsappBusy ? 'Generating...' : 'WhatsApp'}
          </button>
          <button onClick={onClose} className={`${button} border border-slate-300 text-slate-600 hover:bg-slate-50`}>Close</button>
        </div>
      </div>
    </div>
  );
}
