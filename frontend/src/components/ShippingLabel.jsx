import {useAuth} from '../context/AuthContext';
import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import client from '../api/client';
import { useToast } from '../context/ToastContext';

function money(n) {
  return `Rs. ${Number(n || 0).toFixed(2)}`;
}

export default function ShippingLabel({ order:initialOrder, onClose }) {
  const {user}=useAuth();const allowed=['owner','admin'].includes(user?.role);
  const [fullOrder,setFullOrder]=useState(null),[loadError,setLoadError]=useState(''),[parcelCount,setParcelCount]=useState('');
  const order=fullOrder||initialOrder;
  const toast = useToast();
  const [settings, setSettings] = useState(null);
  const [whatsappBusy, setWhatsappBusy] = useState(false);
  const barcodeRef = useRef(null);
  const trackingBarcodeRef = useRef(null);
  const labelRef = useRef(null);

  useEffect(()=>{if(!allowed)return;Promise.all([client.get('/settings'),client.get('/settings/operations'),client.get('/orders/'+(initialOrder.order_id||initialOrder.id))]).then(([store,ops,bill])=>{setSettings({...store.data.data,...ops.data.data.content});setFullOrder({...initialOrder,...bill.data.data,delivery:{...initialOrder,...(bill.data.data.delivery||{})}})}).catch(e=>setLoadError(e.response?.data?.message||'Authoritative label information unavailable'));},[initialOrder,allowed]);
  const delivery = order?.delivery || order || {};
  const trackingNum = delivery.tracking_number || '';

  useEffect(() => {
    const opts = { format: 'CODE128', width: 1.5, height: 40, displayValue: true, fontSize: 12, font: 'monospace', margin: 16, background: '#ffffff', lineColor: '#000000' };
    if (barcodeRef.current && order?.order_number) {
      try { JsBarcode(barcodeRef.current, order.order_number, opts); } catch {}
    }
    if (trackingBarcodeRef.current && trackingNum) {
      try { JsBarcode(trackingBarcodeRef.current, trackingNum, { ...opts, height: 50, fontSize: 14 }); } catch {}
    }
  }, [order, settings, trackingNum]);

  function printLabel(){if(!fullOrder||!settings?.sender_address||!settings?.return_address||!Number.isSafeInteger(Number(parcelCount))||Number(parcelCount)<1){toast.error('Load original payment evidence, configure sender/return addresses and enter actual parcel count first');return;}const win=window.open('','_blank','width=650,height=800');if(!win){toast.error('Allow label previews');return;}win.document.write('<!doctype html><html><head><title>Shipping label</title><style>@page{size:100mm 150mm;margin:4mm}body{font-family:Arial,sans-serif;width:92mm;margin:0;overflow-wrap:anywhere}svg{max-width:100%;height:auto}*{box-sizing:border-box}</style></head><body></body></html>');for(const css of document.querySelectorAll('style,link[rel="stylesheet"]'))win.document.head.append(css.cloneNode(true));win.document.body.append(labelRef.current.cloneNode(true));win.document.close();const button=win.document.createElement('button');button.textContent='Print generic label — courier format / hardware verification pending';button.onclick=()=>win.print();win.document.body.prepend(button);}

  async function handleWhatsApp() {
    if (!labelRef.current) return;
    setWhatsappBusy(true);
    try {
      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(labelRef.current, { backgroundColor: '#ffffff', scale: 2, useCORS: true, logging: false });
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      const file = new File([blob], `label-${order.order_number}.jpg`, { type: 'image/jpeg' });

      let phone = (delivery.receiver_phone || order.customer_phone || '').replace(/[^0-9]/g, '');
      if (phone && phone.startsWith('0')) phone = '94' + phone.substring(1);
      const waUrl = phone ? `https://wa.me/${phone}` : 'https://wa.me/';

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Label ${order.order_number}` });
      } else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = file.name;
        link.click();
        URL.revokeObjectURL(link.href);
        window.open(waUrl, '_blank');
        toast.info('Label downloaded! Attach it in the WhatsApp chat that just opened.');
      }
    } catch (err) {
      if (err.name !== 'AbortError') toast.error('Failed to share label');
    } finally { setWhatsappBusy(false); }
  }

  if (!order) return null;
  const store = settings || {};
  const cod=Array.isArray(order.payments)?order.payments.filter(p=>p.payment_method==='cod').reduce((n,p)=>n+Number(p.amount),0):null;
  const isPaid=cod===0&&order.payment_status==='paid';
  const paymentLabel=cod>0?'COD '+money(cod):isPaid?'PREPAID':'Payment verification required';
  const totalItems = order.items?.reduce((s, i) => s + (i.quantity || 1), 0) || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={onClose}>
      <div className="relative mx-4 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900" onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Shipping Label</h2>
          <div className="flex gap-2">
            <label>Parcel count<input className="w-14 border" type="number" min="1" value={parcelCount} onChange={e=>setParcelCount(e.target.value)}/></label><button onClick={printLabel}
              className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700 active:scale-[0.97]">Print</button>
            <button onClick={handleWhatsApp} disabled={whatsappBusy}
              className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50">
              {whatsappBusy ? 'Sharing...' : 'WhatsApp'}
            </button>
            <button onClick={onClose}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">Close</button>
          </div>
        </div>

        <div id="shipping-label-print" ref={labelRef} className="rounded-xl border-2 border-slate-900 dark:border-slate-300">
          {/* Header */}
          <div className="border-b-2 border-slate-900 px-4 py-3 text-center dark:border-slate-300">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{store.store_name || 'LITTORA'}</h3>
            <p className="text-[10px] text-slate-500">{[store.phone, store.address_line1, store.city].filter(Boolean).join(' · ')}</p>
          </div>

          {/* Tracking Number (if available) */}
          {(delivery.tracking_number) && (
            <div className="border-b-2 border-slate-900 bg-slate-900 px-4 py-2 text-center dark:border-slate-300 dark:bg-slate-100">
              <p className="text-[8px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">Tracking / Waybill</p>
              <p className="font-mono text-lg font-black tracking-wider text-white dark:text-slate-900">{delivery.tracking_number}</p>
              {delivery.courier_name && <p className="text-[9px] font-medium text-slate-400 dark:text-slate-500">{delivery.courier_name}</p>}
            </div>
          )}

          {/* Order + COD */}
          <div className="flex items-center justify-between border-b border-slate-300 px-4 py-2 dark:border-slate-600">
            <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">{order.order_number}</span>
            <span className={`rounded border-2 px-2 py-0.5 text-xs font-bold ${
              isPaid
                ? 'border-emerald-500 bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400'
                : 'border-amber-500 bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400'
            }`}>
              {paymentLabel}
            </span>
          </div>

          {/* Receiver */}
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-700">
            <p className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-slate-400">Deliver To</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {delivery.receiver_name || order.customer_name || 'Customer'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {delivery.receiver_phone || order.customer_phone || ''}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {delivery.receiver_address || order.delivery_address || ''}
            </p>
          </div>

          {/* From */}
          <div className="border-b border-slate-200 px-4 py-2 dark:border-slate-700">
            <p className="mb-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-400">From</p>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">{store.store_name || 'LITTORA'}</p>
            <p className="text-[10px] text-slate-500">{store.sender_address||'Sender address not configured'} {store.phone ? `· ${store.phone}` : ''}</p>
          </div>

          <p className="px-4 py-2 text-xs">Return address: {store.return_address||'Not configured'}</p><p className="px-4 text-xs">Generic Code128; verify courier compatibility and physical readability. Parcel count: {parcelCount||'Not recorded'}.</p>{/* Items summary */}
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 text-xs dark:border-slate-700">
            <span className="text-slate-500"><b className="text-slate-700 dark:text-slate-300">{order.items?.length || 0}</b> items</span>
            <span className="text-slate-500"><b className="text-slate-700 dark:text-slate-300">{totalItems}</b> units</span>
            <span className="text-slate-500">Total: <b className="font-mono text-slate-700 dark:text-slate-300">{money(order.grand_total)}</b></span>
          </div>

          {/* Barcode — tracking number if available, otherwise order number */}
          <div className="px-4 py-3 text-center">
            {trackingNum ? (
              <svg ref={trackingBarcodeRef} className="mx-auto" />
            ) : (
              <svg ref={barcodeRef} className="mx-auto" />
            )}
          </div>
          {trackingNum && <svg ref={barcodeRef} className="hidden" />}
        </div>
      </div>
    </div>
  );
}
