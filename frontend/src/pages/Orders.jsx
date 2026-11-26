import {WebsiteCollectionsControl} from '../components/ReleaseControls';
import {previewReceipt} from '../components/receiptPrint';
import OrderProgress from '../components/OrderProgress';
import {WarrantyDetails} from '../components/Warranty';
import Receipt from '../components/Receipt';
import { useEffect, useState, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import client from '../api/client';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import PageWrapper from '../components/PageWrapper';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';
import { ListSkeleton } from '../components/Skeleton';
import ShippingLabel from '../components/ShippingLabel';
import OrderTimeline from '../components/OrderTimeline';

function money(n, symbol = 'Rs.') {
  return `${symbol} ${Number(n || 0).toFixed(2)}`;
}

function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' }) +
    ' ' + d.toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' });
}

const STATUS_STYLES = {
  pending: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  confirmed: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  processing: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  refunded: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  partially_refunded: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
};

const PAYMENT_LABELS = {
  cash: 'Cash', card: 'Card', bank_transfer: 'Bank Transfer',
  store_credit: 'Store Credit', pay_later: 'Credit (Pay Later)',
  online_gateway: 'Online', cod: 'Cash on Delivery',
};

const REJECT_REASONS = ['Out of stock', 'Invalid address', 'Suspicious order', 'Customer requested cancellation'];

function AllocationReview({order,onSaved,isOwner}) {
  const [reason,setReason]=useState('');
  const [values,setValues]=useState({});
  const [error,setError]=useState('');
  if(!order.items.some(i=>i.remaining_refund_cents===null))return null;
  return <section className="rounded border p-3"><strong>Original discount allocation unavailable</strong>
    <p>Refunds require an owner to reconcile the original merchandise payment using supporting evidence.</p>
    {isOwner && <form onSubmit={async e=>{
      e.preventDefault();
      try{await client.post('/orders/'+order.id+'/refund-allocation',{reason,amounts:order.items.map(i=>({id:i.id,cents:Math.round(Number(values[i.id])*100)}))});onSaved()}
      catch(err){setError(err.response?.data?.message||'Review could not be saved')}
    }}>
      {order.items.map(i=><label key={i.id} className="block">{i.product_name} · {i.variant_label} — paid for all {i.quantity}
        <input required type="number" min="0" max={i.line_total} step=".01" value={values[i.id]??''} onChange={e=>setValues({...values,[i.id]:e.target.value})}/>
      </label>)}
      <label>Supporting evidence <input required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>
      <button>Approve refund allocation</button><p role="alert">{error}</p>
    </form>}</section>
}

export default function Orders() {
  const toast = useToast();
  const { user } = useAuth();
  const detailRequest = useRef(0);
  const [receiptId,setReceiptId] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [pendingOrders, setPendingOrders] = useState([]);
  const [accepting, setAccepting] = useState(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectOrderId, setRejectOrderId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectCustom, setRejectCustom] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const [refundOpen, setRefundOpen] = useState(false);
  const [refundItem, setRefundItem] = useState(null);
  const [refundQty, setRefundQty] = useState(1);
  const [refundBusinessDate,setRefundBusinessDate]=useState(()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date()));
  const [refundReason, setRefundReason] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundRestock, setRefundRestock] = useState(true);
  const [refundDisposition,setRefundDisposition]=useState('');
  const [refundError, setRefundError] = useState('');
  const [refundSubmitting, setRefundSubmitting] = useState(false);

  const [showLabel, setShowLabel] = useState(false);
  const [couriers, setCouriers] = useState([]);
  const [assignCourier, setAssignCourier] = useState('');
  const [assignTracking, setAssignTracking] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustTotal, setAdjustTotal] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustSubmitting, setAdjustSubmitting] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await client.get('/orders');
      setOrders(res.data.data || []);
    } catch { toast.error('Unable to load orders. Please retry.'); }
    finally { setLoading(false); }
  }, [toast]);

  async function loadPending() {
    try {
      const res = await client.get('/orders/pending');
      setPendingOrders(res.data.data || []);
    } catch {}
  }

  useEffect(() => {
    loadOrders();
    loadPending();
    client.get('/couriers').then(r => setCouriers(r.data.data || [])).catch(() => {});
  }, [loadOrders]);

  async function handleAdjustTotal() {
    if (!adjustTotal || !adjustReason.trim()) return;
    setAdjustSubmitting(true);
    try {
      await client.patch(`/orders/${selectedOrder.id}/adjust-total`, { grand_total: Number(adjustTotal), reason: adjustReason.trim() });
      toast.success('Order total updated');
      setAdjustOpen(false);
      setAdjustTotal('');
      setAdjustReason('');
      openOrder(selectedOrder.id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update total');
    } finally { setAdjustSubmitting(false); }
  }

  async function handleAccept(orderId) {
    setAccepting(orderId);
    try {
      await client.post(`/orders/${orderId}/accept`);
      toast.success('Order accepted — stock deducted');
      loadPending();
      loadOrders();
      if (selectedOrder?.id === orderId) openOrder(orderId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to accept order');
    } finally { setAccepting(null); }
  }

  function openRejectModal(orderId) {
    setRejectOrderId(orderId);
    setRejectReason('');
    setRejectCustom('');
    setRejectOpen(true);
  }

  async function submitReject(e) {
    e.preventDefault();
    const reason = rejectReason === '__custom' ? rejectCustom : rejectReason;
    if (!reason.trim()) return;
    setRejecting(true);
    try {
      await client.post(`/orders/${rejectOrderId}/reject`, { reason });
      toast.success('Order rejected');
      setRejectOpen(false);
      loadPending();
      loadOrders();
      if (selectedOrder?.id === rejectOrderId) openOrder(rejectOrderId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject order');
    } finally { setRejecting(false); }
  }

  async function openOrder(id) {
    setDetailLoading(true);
    setRefundOpen(false);
    const version = ++detailRequest.current;
    try {
      const res = await client.get(`/orders/${id}`);
      if (version === detailRequest.current) setSelectedOrder(res.data.data);
    } catch { toast.error('Unable to load order details. Please retry.'); }
    finally { if (version === detailRequest.current) setDetailLoading(false); }
  }

  function getMaxReturnable(item) {
    if (!selectedOrder?.returns) return item.quantity;
    const returned = selectedOrder.returns
      .filter((r) => r.order_item_id === item.id)
      .reduce((sum, r) => sum + r.quantity, 0);
    return item.quantity - returned;
  }

  function startRefund(item) {
    const max = getMaxReturnable(item);
    if (max <= 0) return;
    setRefundItem(item);
    setRefundQty(1);setRefundBusinessDate(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date()));
    setRefundReason('');
    const perUnit = Math.round(item.remaining_refund_cents / max)/100;
    setRefundAmount(perUnit.toFixed(2));
    setRefundRestock(true);setRefundDisposition('');
    setRefundError('');
    setRefundOpen(true);
  }

  async function submitRefund(e) {
    e.preventDefault();
    setRefundError('');
    setRefundSubmitting(true);
    try {
      const response=await client.post(`/orders/${selectedOrder.id}/refund`, {
        order_item_id: refundItem.id,
        quantity: refundQty,
        reason: refundReason,business_date:refundBusinessDate,
        refund_amount: parseFloat(refundAmount),
        restock: refundRestock,disposition:refundRestock?'saleable':refundDisposition,
      });
      setRefundOpen(false);
      toast.success(response.data.data?.credit_return_policy?`Credit adjusted: debt reduced ${money(response.data.data.debt_relief)}, held balance ${money(response.data.data.stored_credit)}. No cash refund.`:'Return recorded successfully');
      await openOrder(selectedOrder.id);
      loadOrders();
    } catch (err) {
      setRefundError(err.response?.data?.message || 'Refund failed');
    } finally {
      setRefundSubmitting(false);
    }
  }

  async function handleAssignCourier() {
    if (!assignCourier || !selectedOrder) return;
    const reason=selectedOrder.delivery?.courier_id?window.prompt('Explain the courier/tracking correction for the audit history'):undefined;
    if(selectedOrder.delivery?.courier_id&&!reason?.trim())return;
    setAssigning(true);
    try {
      await client.post('/couriers/assign', {
        order_id: selectedOrder.id,
        courier_code: assignCourier,
        tracking_number: assignTracking || null,
        reason,
      });
      toast.success('Courier assigned');
      await openOrder(selectedOrder.id);
      setAssignCourier('');
      setAssignTracking('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Assignment failed');
    } finally { setAssigning(false); }
  }

  async function printRefundReceipt(ret) {
    const win=window.open('','_blank','width=800,height=650');if(!win){toast.error('Allow receipt previews in this browser');return;}
    try{const settings=(await client.get('/settings')).data.data,content=document.createElement('div');const rows=[['',settings?.store_name||'LITTORA'],['','REFUND RECEIPT'],['Order',selectedOrder.order_number],['Date',fmtDate(ret.created_at)],['Processed by',ret.processed_by_name||'Unknown'],['Product',ret.product_name],['Variant / SKU',(ret.variant_label||'')+' / '+ret.sku],['Quantity',ret.quantity],['Reason',ret.reason||'—'],['Business date',ret.credit_adjustment?.business_date||'Not separately recorded'],['Debt reduced',ret.credit_adjustment?money(ret.credit_adjustment.debt_relief):'See original financial evidence'],['Store credit issued',ret.credit_adjustment?money(ret.credit_adjustment.stored_credit):'See original financial evidence'],['Pending courier backing at return',ret.credit_adjustment?money(ret.credit_adjustment.pending_courier_credit||0):'See original financial evidence'],['Disposition',ret.disposition||(ret.restock?'Saleable restoration':'Historical disposition not recorded')],['Approved return',money(ret.refund_amount)],['','Payment evidence is recorded separately; this receipt does not assert another cash payout.']];for(const [label,value] of rows){const row=document.createElement('p');row.textContent=(label?label+': ':'')+String(value??'Unknown');content.appendChild(row);}previewReceipt(content,settings,true,win);}catch{win.close();toast.error('Could not load receipt settings');}
  }

  return (
    <PageWrapper className="flex h-full flex-col bg-slate-50 dark:bg-slate-950"><WebsiteCollectionsControl/>

      <div className="flex flex-1 overflow-hidden flex-col md:flex-row">
        {/* Left: order list */}
        <div className={`${selectedOrder ? 'hidden md:block' : ''} overflow-y-auto border-r border-slate-200 p-4 dark:border-slate-800 md:w-1/2 md:p-5`}>
          <h1 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">Order history</h1>

          {pendingOrders.length > 0 && (
            <div className="mb-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">{pendingOrders.length}</span>
                <h2 className="text-sm font-semibold text-amber-700 dark:text-amber-400">Awaiting Approval</h2>
              </div>
              <div className="space-y-2">
                {pendingOrders.map((o) => (
                  <div key={o.id} onClick={() => openOrder(o.id)}
                    className={`cursor-pointer rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm transition hover:shadow-md dark:border-amber-700 dark:bg-amber-900/20 ${selectedOrder?.id === o.id ? 'ring-2 ring-amber-500' : ''}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono font-medium text-slate-900 dark:text-white">{o.order_number}</span>
                        <span className="ml-2 rounded-full bg-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-800 dark:text-amber-200">{o.channel || 'website'}</span>
                      </div>
                      <span className="font-mono font-medium text-slate-700 dark:text-slate-300">{money(o.grand_total)}</span>
                    </div>
                    {o.has_stock_issue && (
                      <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">⚠️ Some items may be out of stock</p>
                    )}
                    <div className="mt-2 flex gap-2">
                      <button onClick={(e) => { e.stopPropagation(); handleAccept(o.id); }}
                        disabled={accepting === o.id}
                        className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50">
                        {accepting === o.id ? 'Accepting...' : 'Accept'}
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); openRejectModal(o.id); }}
                        className="flex-1 rounded-lg border border-red-300 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20">
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {loading ? <ListSkeleton /> : orders.length === 0 ? (
            <EmptyState icon="📋" title="No orders yet" description="Completed sales will appear here" />
          ) : (
            <div className="space-y-2">
              {orders.map((o) => (
                <button key={o.id} onClick={() => openOrder(o.id)}
                  className={`w-full rounded-xl border px-4 py-3 text-left text-sm transition hover:shadow-sm ${
                    selectedOrder?.id === o.id ? 'border-brand-500 bg-brand-50 dark:border-brand-600 dark:bg-brand-900/20' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                  }`}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-medium text-slate-900 dark:text-white">{o.order_number}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[o.status] || ''}`}>
                      {o.fulfilment_status||o.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>{fmtDate(o.created_at)}</span>
                    <span className="font-mono font-medium text-slate-700 dark:text-slate-300">{money(o.grand_total)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: order detail */}
        <div className={`${selectedOrder ? '' : 'hidden md:block'} flex-1 overflow-y-auto p-4 md:p-5`}>
          {selectedOrder && (
            <button onClick={() => setSelectedOrder(null)} className="mb-3 text-xs text-brand-600 dark:text-brand-400 md:hidden">← Back to list</button>
          )}
          {detailLoading ? (
            <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" /></div>
          ) : !selectedOrder ? (
            <EmptyState icon="📦" title="Select an order" description="Click an order from the list to view details" />
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <AllocationReview key={selectedOrder.id} order={selectedOrder} isOwner={user?.role==='owner'} onSaved={()=>openOrder(selectedOrder.id)} />
                  {receiptId && <Receipt orderId={receiptId} onClose={()=>setReceiptId(null)} />}
                  <button onClick={()=>setReceiptId(selectedOrder.id)}>View receipt</button>
                  <h2 className="font-mono text-lg font-semibold text-slate-900 dark:text-white">{selectedOrder.order_number}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{fmtDate(selectedOrder.created_at)}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[selectedOrder.status] || ''}`}>
                  {selectedOrder.fulfilment_status||selectedOrder.status.replace('_', ' ')}
                </span>
              </div>

              {selectedOrder.status === 'pending' && (
                <div className="flex items-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-900/20">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Awaiting approval</p>
                    <p className="text-xs text-amber-600 dark:text-amber-400">This order was placed via {selectedOrder.channel || 'website'} and needs your review.</p>
                  </div>
                  <button onClick={() => handleAccept(selectedOrder.id)} disabled={accepting === selectedOrder.id}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                    {accepting === selectedOrder.id ? 'Accepting...' : 'Accept'}
                  </button>
                  <button onClick={() => openRejectModal(selectedOrder.id)}
                    className="rounded-lg border border-red-300 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20">
                    Reject
                  </button>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 dark:border-slate-700 dark:bg-slate-900">
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Order Timeline</h3>
                <OrderTimeline orderId={selectedOrder.id} fulfillmentType={selectedOrder.fulfillment_type} />
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Cashier</span><span className="text-slate-900 dark:text-white">{selectedOrder.cashier_name || '—'}</span></div>
                {selectedOrder.customer_name && (
                  <div className="mt-1 flex justify-between"><span className="text-slate-500 dark:text-slate-400">Customer</span><span className="text-slate-900 dark:text-white">{selectedOrder.customer_name} · {selectedOrder.customer_phone}</span></div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Items</h3>
                <div className="space-y-2">
                  {selectedOrder.items.map((item) => {
                    const maxRet = getMaxReturnable(item);
                    return (
                      <div key={item.id} className="flex items-center justify-between text-sm">
                        <div className="flex-1">
                          <p className="font-medium text-slate-900 dark:text-white">{item.product_name}</p>
                          <WarrantyDetails item={item}/>
                          {item.warranty_snapshot&&!item.warranty_start_date&&<button onClick={async()=>{
                            const reason=window.prompt('Owner/admin: evidence that the configured warranty event occurred TODAY. Do not use for a historical event.');if(!reason)return;
                            const raw=window.prompt('Serial numbers, one per line (leave blank if none required)');if(raw===null)return;
                            try{await client.post('/orders/'+selectedOrder.id+'/warranty/'+item.id,{reason,serial_numbers:raw.split('\n').map(s=>s.trim()).filter(Boolean)});await openOrder(selectedOrder.id)}catch(e){window.alert(e.response?.data?.message||'Warranty activation failed')}
                          }}>Record warranty event today (owner/admin)</button>}
                          <p className="text-xs text-slate-500 dark:text-slate-400">{item.variant_label} · <span className="font-mono">{item.sku}</span> · qty {item.quantity} × <span className="font-mono">{money(item.unit_price)}</span></p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-slate-900 dark:text-white">{money(item.line_total)}</span>
                          {maxRet > 0 && !['refunded', 'cancelled'].includes(selectedOrder.status) && (
                            <button disabled={item.remaining_refund_cents==null} onClick={() => startRefund(item)} className="rounded-lg border border-red-200 px-2 py-0.5 text-xs font-medium text-red-600 transition hover:bg-red-50 active:scale-[0.97] dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-900/20">
                              Refund
                            </button>
                          )}
                          {maxRet <= 0 && <span className="text-xs text-orange-600 dark:text-orange-400">returned</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Subtotal</span><span className="font-mono">{money(selectedOrder.subtotal)}</span></div>
                {Number(selectedOrder.discount_total) > 0 && (
                  <div className="flex justify-between text-red-600 dark:text-red-400"><span>Discount</span><span className="font-mono">-{money(selectedOrder.discount_total)}</span></div>
                )}
                <div className="mt-1 flex items-center justify-between font-semibold text-slate-900 dark:text-white">
                  <span>Total</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono">{money(selectedOrder.grand_total)}</span>
                    {user?.role === 'owner' && (
                      <button onClick={() => { setAdjustTotal(Number(selectedOrder.grand_total).toFixed(2)); setAdjustReason(''); setAdjustOpen(true); }}
                        className="rounded-lg border border-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800">
                        Edit
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Payments</h3>
                {selectedOrder.payments.map((p, i) => (
                  <div key={i} className="flex justify-between"><span className="text-slate-600 dark:text-slate-400">{PAYMENT_LABELS[p.payment_method] || p.payment_method}</span><span className="font-mono dark:text-white">{money(p.amount)}</span></div>
                ))}
              </div>

              {/* Delivery & Courier */}
              {selectedOrder.fulfillment_type && selectedOrder.fulfillment_type !== 'pickup' && (
                <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Delivery</h3>
                  <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Type</span><span className="text-slate-900 dark:text-white">{selectedOrder.fulfillment_type.replace('_', ' ')}</span></div>
                  {selectedOrder.delivery_address && <div className="mt-1 flex justify-between"><span className="text-slate-500 dark:text-slate-400">Address</span><span className="text-slate-900 dark:text-white">{selectedOrder.delivery_address}</span></div>}
                  {Number(selectedOrder.delivery_fee) > 0 && <div className="mt-1 flex justify-between"><span className="text-slate-500 dark:text-slate-400">Fee</span><span className="font-mono text-slate-900 dark:text-white">{money(selectedOrder.delivery_fee)}</span></div>}
                  {selectedOrder.delivery && (
                    <div className="mt-2 rounded-lg bg-slate-50 p-2 dark:bg-slate-800/50">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedOrder.delivery.receiver_name && <span>To: {selectedOrder.delivery.receiver_name} </span>}
                        {selectedOrder.delivery.tracking_number && <span className="font-mono">· #{selectedOrder.delivery.tracking_number}</span>}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <OrderProgress order={selectedOrder} actions onChanged={()=>openOrder(selectedOrder.id)}/>
              {selectedOrder.delivery_calculation&&<p className="text-sm">Saved parcel: {selectedOrder.delivery_calculation.total_grams} g · {selectedOrder.delivery_calculation.billable_kg} kg · Rate #{selectedOrder.delivery_calculation.rate_id} · Charge {money(selectedOrder.delivery_fee)}</p>}
              {/* Courier assignment + shipping label */}
              <div className="flex flex-wrap gap-2">
                {couriers.length > 0 && (
                  <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                    <select value={assignCourier} onChange={e => setAssignCourier(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                      <option value="">Assign courier...</option>
                      {couriers.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                    </select>
                    <input type="text" placeholder="Tracking #" value={assignTracking} onChange={e => setAssignTracking(e.target.value)}
                      className="w-28 rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-xs outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                    <button onClick={handleAssignCourier} disabled={!assignCourier || assigning}
                      className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-40">
                      {assigning ? '...' : 'Assign'}
                    </button>
                  </div>
                )}
                <button onClick={() => setShowLabel(true)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800">
                  Shipping Label
                </button>
              </div>

              {selectedOrder.returns?.length > 0 && (
                <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 dark:border-orange-900/40 dark:bg-orange-900/10">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-orange-600 dark:text-orange-400">Returns</h3>
                  {selectedOrder.returns.map((r) => (
                    <div key={r.id} className="mb-2 flex items-start justify-between rounded-lg bg-white p-2 text-sm last:mb-0 dark:bg-slate-900">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">{r.product_name} · {r.variant_label}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">qty {r.quantity} · {r.reason || 'No reason'} · {r.restock ? 'restocked' : 'not restocked'}</p>
                        <p className="text-xs text-slate-400">{fmtDate(r.created_at)} by {r.processed_by_name}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium text-orange-700 dark:text-orange-400">{money(r.refund_amount)}</span>
                        <button onClick={() => printRefundReceipt(r)} className="rounded-lg border border-slate-200 px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">Print</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>

      {/* Refund modal */}
      <Modal open={refundOpen && !!refundItem} onClose={() => setRefundOpen(false)} title="Process refund">
        {refundItem && (
          <form onSubmit={submitRefund} className="space-y-4">
            {selectedOrder?.credit_returns_no_cash&&<p className="rounded border p-3 text-sm">Credit invoice: this return reduces the original unpaid debt first, with any paid remainder held as customer credit. No cash refund. Use Billing → Returns for an exchange. Debt reduction cannot fund the replacement; only surplus credit can.</p>}
            <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/50">
              <p className="font-medium text-slate-900 dark:text-white">{refundItem.product_name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{refundItem.variant_label} · <span className="font-mono">{refundItem.sku}</span></p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Line total: <span className="font-mono">{money(refundItem.line_total)}</span> · Max returnable: {getMaxReturnable(refundItem)}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Quantity</label>
                <input type="number" min="1" max={getMaxReturnable(refundItem)} value={refundQty}
                  onChange={(e) => { const q = Number(e.target.value); setRefundQty(q); setRefundAmount((Math.round(refundItem.remaining_refund_cents*q/getMaxReturnable(refundItem))/100).toFixed(2)); }}
                  required className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Refund amount</label>
                <input type="number" step="0.01" min="0" max={refundItem.line_total} value={refundAmount}
                  readOnly required
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Reason</label>
              <label className="block">Actual business date<input type="date" value={refundBusinessDate} onChange={e=>setRefundBusinessDate(e.target.value)} className="ml-2 border rounded p-2 dark:bg-slate-900" /></label><input type="text" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Customer changed mind, defective, etc."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input type="checkbox" checked={refundRestock} onChange={(e) => setRefundRestock(e.target.checked)} className="rounded" />
              Return items to stock
            </label>
            {!refundRestock&&<label>Actual disposition<select required value={refundDisposition} onChange={e=>setRefundDisposition(e.target.value)}><option value="">Choose disposition</option><option value="quarantine">Received into quarantine</option><option value="disposed">Disposed / not held</option></select></label>}
            {refundError && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">{refundError}</div>}
            <button type="submit" disabled={refundSubmitting}
              className="w-full rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 active:scale-[0.98] disabled:opacity-50">
              {refundSubmitting ? 'Processing...' : 'Process refund'}
            </button>
          </form>
        )}
      </Modal>

      {/* Reject modal */}
      <Modal open={rejectOpen} onClose={() => setRejectOpen(false)} title="Reject order">
        <form onSubmit={submitReject} className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">Select a reason for rejecting this order. The customer will see this reason on their tracking page.</p>
          <div className="space-y-2">
            {REJECT_REASONS.map((r) => (
              <label key={r} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input type="radio" name="reject_reason" value={r} checked={rejectReason === r}
                  onChange={() => { setRejectReason(r); setRejectCustom(''); }} className="text-brand-600" />
                {r}
              </label>
            ))}
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input type="radio" name="reject_reason" value="__custom" checked={rejectReason === '__custom'}
                onChange={() => setRejectReason('__custom')} className="text-brand-600" />
              Other
            </label>
            {rejectReason === '__custom' && (
              <input type="text" value={rejectCustom} onChange={(e) => setRejectCustom(e.target.value)}
                placeholder="Enter reason..." autoFocus
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
            )}
          </div>
          <button type="submit" disabled={rejecting || (!rejectReason || (rejectReason === '__custom' && !rejectCustom.trim()))}
            className="w-full rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 active:scale-[0.98] disabled:opacity-50">
            {rejecting ? 'Rejecting...' : 'Reject Order'}
          </button>
        </form>
      </Modal>

      <Modal open={adjustOpen} onClose={() => setAdjustOpen(false)} title="Adjust Order Total">
        <div className="space-y-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">Change the grand total for order <span className="font-mono font-semibold">{selectedOrder?.order_number}</span></p>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">New Total (Rs.)</label>
            <input type="number" step="0.01" min="0" value={adjustTotal} onChange={e => setAdjustTotal(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-mono text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Reason for adjustment *</label>
            <input type="text" value={adjustReason} onChange={e => setAdjustReason(e.target.value)} placeholder="e.g. Customer negotiated price"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          </div>
          <button onClick={handleAdjustTotal} disabled={adjustSubmitting || !adjustTotal || !adjustReason.trim()}
            className="w-full rounded-xl bg-brand-600 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 active:scale-[0.98] disabled:opacity-50">
            {adjustSubmitting ? 'Updating...' : 'Update Total'}
          </button>
        </div>
      </Modal>

      {showLabel && selectedOrder && selectedOrder.fulfillment_type!=='pickup' && (
        <ShippingLabel order={selectedOrder} onClose={() => setShowLabel(false)} />
      )}
    </PageWrapper>
  );
}
