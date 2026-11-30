import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import BarcodeScanner from '../components/LazyBarcodeScanner';
import Receipt from '../components/Receipt';
import Quotation from '../components/Quotation';
import PageWrapper from '../components/PageWrapper';
import EmptyState from '../components/EmptyState';
import useKeyboardShortcuts from '../hooks/useKeyboardShortcuts';
import { fuzzySearchProducts } from '../utils/fuzzySearch';

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash', icon: 'banknote' },
  { value: 'card', label: 'Card', icon: 'credit-card' },
  { value: 'bank_transfer', label: 'Bank Transfer', icon: 'landmark' },
  { value: 'pay_later', label: 'Credit (Pay Later)', icon: 'gift' },
];

const CREDIT_WARNING_THRESHOLD = 25000;

function money(n) {
  return `Rs. ${Number(n || 0).toFixed(2)}`;
}

function lineDiscount(line) {
  const gross = Math.round(line.unit_price * line.quantity * 100);
  const requested = Math.round((Number(line.discountValue) || 0) * 100) * (line.discountScope === 'unit' ? line.quantity : 1);
  return Math.min(gross, Math.max(0, requested)) / 100;
}

function getTierPrice(priceTiers, quantity, retailPrice) {
  if (!priceTiers?.length) return null;
  let matched = null;
  for (const t of priceTiers) {
    if (quantity >= t.min_quantity) matched = t;
  }
  if (matched) return { tier_price: Number(matched.tier_price), min_quantity: matched.min_quantity, label: matched.label };
  return null;
}

export default function Billing() {
  const { user, hasPermission } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const isOwner = hasPermission('settings');
  const [fromQuotation, setFromQuotation] = useState(null);

  const [products, setProducts] = useState([]);
  const [selectedLine,setSelectedLine] = useState(null);
  const [activeResult,setActiveResult] = useState(0);
  const [confirmPayment,setConfirmPayment] = useState(false);
  const [lastRemoved,setLastRemoved] = useState(null);
  const [search, setSearch] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [cart, setCart] = useState([]);

  const [customerMode, setCustomerMode] = useState('walkin');
  const [phoneInput, setPhoneInput] = useState('');
  const [customer, setCustomer] = useState(null);
  const [customerSearchState, setCustomerSearchState] = useState('idle');
  const [registerAsLoyalty, setRegisterAsLoyalty] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestTimer = useRef(null);

  const [draftPayments, setPayments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const submissionBusy = useRef(false);
  const [error, setError] = useState('');
  const [successOrder, setSuccessOrder] = useState(null);

  const pendingPrint = useRef(null);
  const [receiptOrderId, setReceiptOrderId] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanMessage, setScanMessage] = useState(null);
  const productsRef = useRef([]);
  const searchRef = useRef(null);
  const phoneRef = useRef(null);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const [fulfillment, setFulfillment] = useState('pickup');
  const [deliveryMethod, setDeliveryMethod] = useState('self_delivery');
  const [zones, setZones] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [selectedZone, setSelectedZone] = useState('');
  const [deliveryQuoteError,setDeliveryQuoteError]=useState('');
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [deliveryOverride,setDeliveryOverride]=useState(null);
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [receiverAddress, setReceiverAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');

  const [wholesaleMode, setWholesaleMode] = useState(false);
  const [quotationId, setQuotationId] = useState(null);
  const [generatingQuote, setGeneratingQuote] = useState(false);

  const [appliedPromos, setAppliedPromos] = useState([]);
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [freeDelivery, setFreeDelivery] = useState(false);
  const [redeemPoints,setRedeemPoints]=useState(0);
  const [couponCode, setCouponCode] = useState('');
  const [couponApplied, setCouponApplied] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  const [manualDiscountType, setManualDiscountType] = useState('fixed');
  const [manualDiscountValue, setManualDiscountValue] = useState('');

  const [returnMode, setReturnMode] = useState(false);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnSearch, setReturnSearch] = useState('');
  const [returnSearchResults, setReturnSearchResults] = useState([]);
  const [returnSearching, setReturnSearching] = useState(false);
  const [returnOrder, setReturnOrder] = useState(null);
  const [returnItems, setReturnItems] = useState([]);
  const [returnSelections, setReturnSelections] = useState([]);
  const [returnRefundMethod, setReturnRefundMethod] = useState('cash');
  const [returnBusinessDate,setReturnBusinessDate]=useState(()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date()));
  const [returnProcessing, setReturnProcessing] = useState(false);
  const [returnResult, setReturnResult] = useState(null);
  const [creditReturnQuote,setCreditReturnQuote]=useState(null),[creditReturnQuoteError,setCreditReturnQuoteError]=useState('');

  useEffect(() => {
    const qId = searchParams.get('from_quotation');
    if (!qId) return;
    try {
      const data = JSON.parse(localStorage.getItem('LITTORA_convert_quotation'));
      if (!data || String(data.id) !== String(qId)) return;
      localStorage.removeItem('LITTORA_convert_quotation');
      setFromQuotation(data);
      setCart(data.items.map(i => ({
        variant_id: i.variant_id,
        product_name: i.product_name,
        variant_name: i.variant_name,
        sku: i.sku,
        quantity: i.quantity,
        unit_price: i.unit_price,
        image_url: i.image_url,
      })));
      if (data.pricing_mode === 'wholesale') setWholesaleMode(true);
      if (data.discount_total > 0) {
        setManualDiscountType('fixed');
        setManualDiscountValue(String(data.discount_total));
      }
      if (data.customer_id) {
        client.get(`/customers/${data.customer_id}`).then(r => {
          setCustomer(r.data.data);
          setPhoneInput(r.data.data?.phone || '');
          setCustomerMode('loyalty');
        }).catch(() => {});
      }
      searchParams.delete('from_quotation');
      setSearchParams(searchParams, { replace: true });
      toast.success(`Loaded quotation ${data.quotation_number} — select payment and complete sale`);
    } catch { /* ignore bad data */ }
  }, []);

  useEffect(() => {
    productsRef.current = products;
  }, [products]);

  useEffect(() => {
    if (customer && fulfillment === 'delivery') {
      if (!receiverName) setReceiverName(customer.full_name || '');
      if (!receiverPhone) setReceiverPhone(customer.phone || '');
      if (!receiverAddress && customer.address) setReceiverAddress(customer.address);
    }
  }, [customer, fulfillment]);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await client.get('/products/billing-variants');
      setProducts(res.data.data || []);
    } catch {
      toast.error('Unable to load products. Please retry.');
    } finally {
      setLoadingProducts(false);
    }
  }, [toast]);

  useEffect(() => {
    loadProducts();

    client.get('/delivery/zones').then(r => setZones(r.data.data)).catch(() => {});
    client.get('/couriers').then(r => setCouriers(r.data.data || [])).catch(() => {});
  }, [loadProducts]);

  const filteredProducts = useMemo(() => search.trim()
    ? fuzzySearchProducts(products.filter(p=>p.variant_id),search).slice(0,30) : [], [products,search]);
  function chooseVariant(p) {
    if (!p || p.current_stock <= 0) return;
    addToCart(p);
    setSearch('');
    setActiveResult(0);
    searchRef.current?.focus();
  }

  function addToCart(p) {
    if (!p.variant_id || p.current_stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((l) => l.variant_id === p.variant_id);
      if (existing) {
        if (existing.quantity >= p.current_stock) return prev;
        const newQty = existing.quantity + 1;
        const tier = getTierPrice(existing.price_tiers, newQty, existing.base_price);
        const newPrice = existing.overridePrice ?? (tier ? tier.tier_price / tier.min_quantity : existing.base_price);
        return prev.map((l) =>
          l.variant_id === p.variant_id ? { ...l, quantity: newQty, unit_price: newPrice, active_tier: tier } : l,
        );
      }
      const basePrice = wholesaleMode && p.wholesale_price ? Number(p.wholesale_price) : Number(p.discounted_price ?? p.retail_price);
      const tiers = wholesaleMode ? [] : (p.price_tiers || []);
      return [
        ...prev,
        {
          variant_id: p.variant_id,
          sku: p.sku,
          warranty_terms: p.warranty_terms,
          serial_numbers: [],
          variant_label: p.variant_label,
          product_name: p.name || p.product_name,
          unit_price: basePrice,
          base_price: basePrice,
          mrp: p.mrp,
          quantity: 1,
          max_stock: p.current_stock,
          price_tiers: tiers,
          active_tier: null,
          is_wholesale: wholesaleMode,
        },
      ];
    });
  }

  const addToCartRef = useRef(addToCart);
  addToCartRef.current = addToCart;
  const handleScan = useCallback((code) => {
    const scanned = String(code).trim();
    const match = productsRef.current.find((p) => String(p.barcode || p.sku).trim() === scanned || p.sku === scanned);

    if (!match) {
      setScanMessage({ type: 'error', text: `Barcode not recognized: ${scanned}` });
      return;
    }
    if (match.current_stock <= 0) {
      setScanMessage({ type: 'error', text: `${match.name} — out of stock` });
      return;
    }
    addToCartRef.current(match);
    setScanMessage({ type: 'success', text: `Added: ${match.name} · ${match.variant_label}` });
  }, []);

  useEffect(() => {
    if (confirmPayment || returnModalOpen || showShortcuts || receiptOrderId || scannerOpen || successOrder) return;
    let buffer = '', last = 0, framed = false;
    function read(event) {
      if(event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
      const now=performance.now();
      if(now-last>500){buffer='';framed=false}
      if(event.key==='F9'){framed=true;buffer='';last=now;event.preventDefault();event.stopImmediatePropagation();return}
      if(!framed && event.target.closest?.('input,textarea,select,[contenteditable=true]')) return;
      if(event.key==='Enter' && buffer){
        const exact=productsRef.current.some(p=>p.sku===buffer||p.barcode===buffer);
        if(exact||framed){event.preventDefault();event.stopImmediatePropagation();handleScan(buffer)}
        buffer=''; framed=false;return;
      }
      if(event.key.length===1){
        buffer=(now-last<100||framed?buffer:'')+event.key;last=now;
        if(framed){event.preventDefault();event.stopImmediatePropagation()}
      }
    }
    window.addEventListener('keydown',read,true);
    return ()=>window.removeEventListener('keydown',read,true);
  },[confirmPayment,returnModalOpen,showShortcuts,receiptOrderId,scannerOpen,successOrder,handleScan]);
  function updateQty(variant_id, qty) {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.variant_id !== variant_id) return l;
          const newQty = Math.min(Math.max(qty, 0), l.max_stock);
          const tier = getTierPrice(l.price_tiers, newQty, l.base_price);
          const newPrice = l.overridePrice ?? (tier ? tier.tier_price / tier.min_quantity : (l.base_price ?? l.unit_price));
          return { ...l, quantity: newQty, unit_price: newPrice, active_tier: tier };
        })
        .filter((l) => l.quantity > 0),
    );
  }

  function updateUnitPrice(variant_id, price) {
    setCart((prev) => prev.map((l) => l.variant_id === variant_id ? { ...l, overridePrice: Math.max(0,price), unit_price: Math.max(0, price) } : l));
  }

  function removeLine(variant_id) {
    setLastRemoved(cart.find(l=>l.variant_id===variant_id));
    setCart((prev) => prev.filter((l) => l.variant_id !== variant_id));
  }

  async function searchReturnOrders() {
    if (!returnSearch.trim()) return;
    setReturnSearching(true);
    try {
      const r = await client.get(`/orders/search-for-return?q=${encodeURIComponent(returnSearch.trim())}`);
      setReturnSearchResults(r.data.data || []);
    } catch { setReturnSearchResults([]); }
    finally { setReturnSearching(false); }
  }

  async function selectReturnOrder(order) {
    setReturnOrder(order);
    try {
      const r = await client.get(`/orders/${order.id}/return-items`);
      setReturnItems(r.data.data || []);
      setReturnSelections([]);
      if(r.data.data?.some(i=>i.credit_returns_no_cash)){setReturnRefundMethod('store_credit');const id=r.data.data[0]?.credit_customer_id;if(id){const profile=await client.get('/customers/'+id);setCustomer(profile.data.data);setCustomerMode('existing');setPhoneInput(profile.data.data.phone||'');}}
    } catch { setReturnItems([]); }
  }

  function toggleReturnSelection(item, qty) {
    const quantity = Math.min(qty,item.returnable);
    const unit_price = quantity>0 ? Math.round(item.remaining_refund_cents*quantity/item.returnable)/100/quantity : 0;
    setReturnSelections(prev => {
      const existing = prev.find(s => s.order_item_id === item.order_item_id);
      if (existing) {
        if (qty <= 0) return prev.filter(s => s.order_item_id !== item.order_item_id);
        return prev.map(s => s.order_item_id === item.order_item_id ? { ...s, quantity, unit_price } : s);
      }
      if (qty <= 0) return prev;
      return [...prev, { order_item_id: item.order_item_id, variant_id: item.variant_id, quantity: Math.min(qty, item.returnable), product_name: item.product_name, variant_label: item.variant_label, unit_price, reason: '' }];
    });
  }

  function confirmReturnSelections() {
    const negativeLines = returnSelections.map(s => ({
      variant_id: s.variant_id,
      product_name: s.product_name,
      variant_label: s.variant_label,
      unit_price: s.unit_price,
      quantity: s.quantity,
      order_item_id: s.order_item_id,restock:s.restock!==false,disposition:s.disposition,
      isReturn: true,
    }));
    setCart(prev => [...prev.filter(l => !l.isReturn), ...negativeLines]);
    setReturnMode(true);
    setReturnModalOpen(false);
  }

  const returnTotal = useMemo(
    () => cart.filter(l => l.isReturn).reduce((sum, l) => sum + l.unit_price * l.quantity - lineDiscount(l), 0),
    [cart]
  );
  const newItemsTotal = useMemo(
    () => cart.filter(l => !l.isReturn).reduce((sum, l) => sum + l.unit_price * l.quantity - lineDiscount(l), 0),
    [cart]
  );
  async function processReturn() {
    if (submissionBusy.current) return;
    if(returnItems.some(i=>i.credit_returns_no_cash)&&!creditReturnQuote){setError(creditReturnQuoteError||'Wait for the original credit-return allocation preview');return;}
    submissionBusy.current = true;
    setError('');
    setReturnProcessing(true);
    try {
      const returnLines = cart.filter(l => l.isReturn);
      const newLines = cart.filter(l => !l.isReturn);

      const returnPayload = {
        original_order_id: returnOrder.id,business_date:returnBusinessDate,
        return_items: returnLines.map(l => ({ order_item_id: l.order_item_id, quantity: l.quantity, restock:l.restock!==false, disposition:l.disposition, reason: 'Customer return' })),
        refund_method: returnItems.some(i=>i.credit_returns_no_cash)?'store_credit':netTotal < 0 ? returnRefundMethod : 'none',
        customer_id: customer?.id || null,
        expected_credit_return:creditReturnQuote||undefined,
      };

      if (newLines.length > 0) {
        const exchangeDiscount = promoDiscount + manualDiscount + (creditReturnEnabled?Number(creditReturnQuote?.applied_credit||0):returnTotal);
        const exchangeGrandTotal = Math.max(0, newItemsTotal - exchangeDiscount + effectiveDeliveryFee);
        const exchangePayments = exchangeGrandTotal <= 0
          ? [{ payment_method: 'cash', amount: 0 }]
          : payments.map(p => ({ payment_method: p.method, amount: parseFloat(p.amount) }));
        const payload = {
          channel: 'pos',
          customer_id: customer?.id || null,
          cashier_id: user?.id || null,
          items: newLines.map(l => ({ variant_id: l.variant_id, quantity: l.quantity, unit_price: l.unit_price, discount_amount: lineDiscount(l), serial_numbers:l.serial_numbers||[] })),
          discount_total: promoDiscount + manualDiscount,
          applied_promotions: appliedPromos,
          coupon_code: couponApplied || null,
          payments: exchangePayments,
          fulfillment_type: getEffectiveFulfillmentType(),
          delivery_fee: effectiveDeliveryFee,
          delivery_zone_id: selectedZone || null,
          delivery_address: receiverAddress || null,
          notes: deliveryNotes || `Exchange from ${returnOrder.order_number} (return credit: Rs. ${returnTotal.toFixed(2)})`,
        };
        if (fulfillment === 'delivery') {
          const courier = getSelectedCourier();
          payload.delivery = { courier_id: courier?.id || null, tracking_number: trackingNumber || null, receiver_name: receiverName || null, receiver_phone: receiverPhone || null, receiver_address: receiverAddress || null };
        }
        returnPayload.replacement = payload;
      }

      const returnRes = await client.post('/orders/return-exchange', returnPayload);
      if (returnRes.data.data.replacement) {
        setLastRemoved(null);
      setSuccessOrder(returnRes.data.data.replacement);
        setReceiptOrderId(returnRes.data.data.replacement.orderId);
      }
      const refundAmt = returnRes.data.data.refund_total;
      if(returnRes.data.data.credit_return_policy){toast.success(`Credit return saved. Original debt reduced ${money(returnRes.data.data.debt_relief)}; held balance ${money(returnRes.data.data.residual_amount||0)}. No cash refund.`);}
      else if (netTotal < 0) {
        toast.success(`Return processed! Refund: Rs. ${Math.abs(netTotal).toFixed(2)} via ${returnRefundMethod === 'store_credit' ? 'credit reduction' : 'cash'}`);
      } else if (newLines.length > 0) {
        toast.success('Exchange complete!');
      } else {
        toast.success(`Return processed! Refund: Rs. ${refundAmt.toFixed(2)} via ${returnRefundMethod === 'store_credit' ? 'credit reduction' : 'cash'}`);
      }

      setReturnResult(returnRes.data.data);
      setLastRemoved(null);
      setCart([]);
      setPayments([]);
      setReturnMode(false);
      setReturnOrder(null);
      setReturnSelections([]);
      setReturnItems([]);
      setManualDiscountValue('');
      clearCustomer();
      resetDelivery();
      loadProducts();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Return processing failed');
      toast.error('Return processing failed');
    } finally {
      submissionBusy.current = false;
      setReturnProcessing(false);
    }
  }

  function cancelReturnMode() {
    setCart(prev => prev.filter(l => !l.isReturn));
    setReturnMode(false);
    setReturnOrder(null);
    setReturnSelections([]);
    setReturnItems([]);
    setReturnResult(null);
  }

  useEffect(() => {
    if (cart.length === 0) {
      setAppliedPromos([]); setPromoDiscount(0); setFreeDelivery(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await client.post('/promotions/calculate', {
          items: cart.map(l => ({ variant_id: l.variant_id, quantity: l.quantity, unit_price: l.unit_price, discount_amount:lineDiscount(l) })),
          couponCode: couponApplied || undefined,
        }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setAppliedPromos(r.data.data.appliedPromotions || []);
        setPromoDiscount(r.data.data.totalDiscount || 0);
        setFreeDelivery(r.data.data.freeDelivery || false);
      } catch { /* ignore */ }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [cart, couponApplied]);

  async function applyCoupon() {
    if (!couponCode.trim()) return;
    setCouponLoading(true); setCouponError('');
    try {
      const r = await client.post('/promotions/calculate', {
        items: cart.map(l => ({ variant_id: l.variant_id, quantity: l.quantity, unit_price: l.unit_price, discount_amount:lineDiscount(l) })),
        couponCode: couponCode.trim(),
      });
      if (r.data.data.couponError) {
        setCouponError(r.data.data.couponError);
      } else {
        setCouponApplied(couponCode.trim());
        setCouponError('');
        setAppliedPromos(r.data.data.appliedPromotions || []);
        setPromoDiscount(r.data.data.totalDiscount || 0);
        setFreeDelivery(r.data.data.freeDelivery || false);
        toast.success(`Coupon ${couponCode.trim()} applied!`);
      }
    } catch { setCouponError('Failed to validate coupon'); }
    finally { setCouponLoading(false); }
  }

  function removeCoupon() {
    setCouponApplied(null); setCouponCode(''); setCouponError('');
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, l) => sum + l.unit_price * l.quantity - lineDiscount(l), 0),
    [cart],
  );
  const manualDiscount = useMemo(() => {
    const v = parseFloat(manualDiscountValue) || 0;
    if (v <= 0) return 0;
    if (manualDiscountType === 'percentage') return Math.min(subtotal * v / 100, subtotal);
    return Math.min(v, subtotal);
  }, [subtotal, manualDiscountType, manualDiscountValue]);
  const effectiveDeliveryFee = returnMode&&cart.every(l=>l.isReturn)?0:deliveryOverride?Number(deliveryOverride.amount):freeDelivery ? 0 : deliveryFee;
  const applicablePromo = returnMode && newItemsTotal === 0 ? 0 : promoDiscount;
  const applicableManual = returnMode && newItemsTotal === 0 ? 0 : manualDiscount;
  const redemption=customer && !returnMode && !wholesaleMode ? Number(redeemPoints)||0 : 0;
  const creditReturnEnabled=returnMode&&returnItems.some(i=>i.credit_returns_no_cash);
  const grandTotal = returnMode ? (creditReturnEnabled?Math.max(0,newItemsTotal - applicablePromo - applicableManual + effectiveDeliveryFee - Number(creditReturnQuote?.applied_credit||0)):newItemsTotal - applicablePromo - applicableManual + effectiveDeliveryFee - returnTotal) : subtotal - promoDiscount - manualDiscount - redemption + effectiveDeliveryFee;
  const externalCOD = fulfillment==='delivery' && deliveryMethod!=='self_delivery';
  const courierCustomerCredit=Math.max(0,Math.min(grandTotal,Number(draftPayments.find(p=>p.method==='pay_later')?.amount||0)));
  const payments = useMemo(()=>externalCOD ? [{method:'cod',amount:Math.max(0,grandTotal-courierCustomerCredit).toFixed(2)},...(courierCustomerCredit?[{method:'pay_later',amount:courierCustomerCredit.toFixed(2)}]:[])] : draftPayments,[externalCOD,grandTotal,draftPayments,courierCustomerCredit]);
  const netTotal = newItemsTotal - applicablePromo - applicableManual + effectiveDeliveryFee - returnTotal;
  const creditReturnKey=JSON.stringify(cart.filter(l=>l.isReturn).map(l=>({order_item_id:l.order_item_id,quantity:l.quantity}))),creditReturnNewTotal=cart.some(l=>!l.isReturn)?Math.max(0,newItemsTotal-applicablePromo-applicableManual+effectiveDeliveryFee):0;
  useEffect(()=>{setCreditReturnQuote(null);setCreditReturnQuoteError('');if(!creditReturnEnabled||!returnOrder?.id||creditReturnKey==='[]')return;const controller=new AbortController(),timer=setTimeout(()=>client.post('/orders/'+returnOrder.id+'/credit-return-quote',{return_items:JSON.parse(creditReturnKey),new_total:creditReturnNewTotal},{signal:controller.signal}).then(r=>{if(!controller.signal.aborted)setCreditReturnQuote(r.data.data)}).catch(e=>{if(!controller.signal.aborted)setCreditReturnQuoteError(e.response?.data?.message||'Credit-return preview unavailable')}),250);return()=>{clearTimeout(timer);controller.abort()}},[creditReturnEnabled,returnOrder?.id,creditReturnKey,creditReturnNewTotal]);

  function handleZoneChange(zoneId){setSelectedZone(zoneId);}
  useEffect(()=>{
    if(returnMode&&cart.every(l=>l.isReturn)){setDeliveryQuoteError('');setDeliveryBreakdown(null);return;}
    if(fulfillment==='pickup'){setDeliveryFee(0);setDeliveryOverride(null);setDeliveryBreakdown(null);setDeliveryQuoteError('');return;}
    const controller=new AbortController();setDeliveryQuoteError('Checking parcel weight and delivery rate…');
    client.post('/delivery/quote',{zone_id:selectedZone,courier_id:getSelectedCourier()?.id,items:cart.filter(l=>!l.isReturn).map(l=>({variant_id:l.variant_id,quantity:l.quantity}))},{signal:controller.signal}).then(r=>{if(controller.signal.aborted)return;setDeliveryFee(Number(r.data.data.total_fee));setDeliveryBreakdown(r.data.data);setDeliveryQuoteError('');}).catch(e=>{if(!controller.signal.aborted){setDeliveryQuoteError(e.response?.data?.message||'Cannot calculate delivery');setDeliveryBreakdown(null);}});
    return()=>controller.abort();
  },[fulfillment,deliveryMethod,selectedZone,cart,returnMode]);

  const paidSoFar = useMemo(
    () => payments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0),
    [payments],
  );
  const cashTendered = payments.filter(p=>p.method==='cash').reduce((sum,p)=>sum+(Number(p.amount)||0),0);
  const remaining = grandTotal - paidSoFar;

  function handleCustomerInput(value) {
    setPhoneInput(value);
    setShowSuggestions(false);
    clearTimeout(suggestTimer.current);
    if (value.trim().length < 3) { setSuggestions([]); return; }
    suggestTimer.current = setTimeout(async () => {
      try {
        const res = await client.get(`/customers/search?q=${encodeURIComponent(value.trim())}`);
        setSuggestions(res.data.data || []);
        setShowSuggestions(true);
      } catch { setSuggestions([]); }
    }, 300);
  }

  async function selectSuggestion(c) {
    setShowSuggestions(false);
    setSuggestions([]);
    setPhoneInput(c.phone || '');
    setCustomerMode('loyalty');
    try {
      const res = await client.get(`/customers/${c.id}`);
      setCustomer(res.data.data);
      setCustomerSearchState('idle');
      if (Number(res.data.data.credit_balance) > 0) {
        toast.warning(`Customer owes Rs. ${Number(res.data.data.credit_balance).toFixed(2)}`);
      } else if (Number(res.data.data.credit_balance) < 0) {
        toast.success(`Customer has Rs. ${Math.abs(Number(res.data.data.credit_balance)).toFixed(2)} store credit`);
      }
    } catch { setError('Customer lookup failed'); }
  }

  async function lookupCustomer() {
    if (!phoneInput.trim()) return;
    setShowSuggestions(false);
    setCustomerSearchState('searching');
    setError('');
    try {
      const res = await client.get(`/customers/phone/${encodeURIComponent(phoneInput.trim())}`);
      if (res.data.data) {
        setCustomer(res.data.data);
        setCustomerMode('loyalty');
        setCustomerSearchState('idle');
        if (Number(res.data.data.credit_balance) > 0) {
          toast.warning(`Customer owes Rs. ${Number(res.data.data.credit_balance).toFixed(2)}`);
        } else if (Number(res.data.data.credit_balance) < 0) {
          toast.success(`Customer has Rs. ${Math.abs(Number(res.data.data.credit_balance)).toFixed(2)} store credit`);
        }
      } else {
        setCustomer(null);
        setCustomerSearchState('not_found');
      }
    } catch {
      setCustomerSearchState('idle');
      setError('Customer lookup failed');
    }
  }

  async function createCustomer() {
    try {
      const res = await client.post('/customers', {
        phone: phoneInput.trim(),
        full_name: newCustomerName.trim() || null,
        customer_type: registerAsLoyalty ? 'loyalty' : 'walk_in',
      });
      setCustomer(res.data.data);
      setCustomerSearchState('idle');
      setNewCustomerName('');
      toast.success('Customer created');
    } catch {
      setError('Could not create customer');
    }
  }

  function clearCustomer() {
    setRedeemPoints(0);
    setCustomer(null);
    setPhoneInput('');
    setCustomerSearchState('idle');
    setSuggestions([]);
    setShowSuggestions(false);
    setCustomerMode('walkin');
    setPayments((prev) => prev.filter((p) => p.method !== 'store_credit' && p.method !== 'pay_later'));
  }

  const keepRestoredTender = useRef(false);
  const [splitMode, setSplitMode] = useState(false);

  function setFullCash() {
    setSplitMode(false);
    setPayments([{ method: 'cash', amount: grandTotal.toFixed(2) }]);
  }

  function enableSplit() {
    setSplitMode(true);
    if (payments.length === 0) {
      setPayments([{ method: 'cash', amount: '' }]);
    }
  }

  function togglePaymentMethod(method) {
    if (splitMode) {
      const exists = payments.find((p) => p.method === method);
      if (exists) {
        setPayments((prev) => prev.filter((p) => p.method !== method));
      } else {
        setPayments((prev) => [...prev, { method, amount: '' }]);
      }
    } else {
      setPayments([{ method, amount: grandTotal.toFixed(2) }]);
    }
  }

  function updatePaymentAmount(method, amount) {
    setPayments((prev) => prev.map((p) => (p.method === method ? { ...p, amount } : p)));
  }

  useEffect(() => {
    if(keepRestoredTender.current){keepRestoredTender.current=false;return}
    if (!externalCOD && !splitMode && payments.length === 1 && grandTotal > 0) {
      setPayments(prev => {
        const cur = parseFloat(prev[0]?.amount) || 0;
        if (Math.abs(cur - grandTotal) > 0.01) {
          return [{ ...prev[0], amount: grandTotal.toFixed(2) }];
        }
        return prev;
      });
    }
  }, [grandTotal, splitMode]);

  const hasPayLater = payments.some((p) => p.method === 'pay_later');
  const hasStoreCredit = payments.some((p) => p.method === 'store_credit');
  const payLaterBlocked = hasPayLater && (!customer || customerMode === 'walkin' || customer.customer_type === 'courier');
  const storeCreditBlocked = payLaterBlocked;

  const deliveryFieldsValid = fulfillment === 'pickup' || (
    receiverName.trim() && receiverPhone.trim() && receiverAddress.trim() && (!externalCOD || (customer?.id && trackingNumber.trim() && getSelectedCourier()))
  );

  const draftKey = 'littora.billing.v1.' + user.id;
  const [draftReady,setDraftReady] = useState(false);
  const [held,setHeld] = useState([]);
  const [resumeOpen,setResumeOpen] = useState(false);
  function restoreBill(bill) {
    keepRestoredTender.current=true;
    setCart(bill.cart);
    setCustomerMode(bill.customerMode);
    setPhoneInput(bill.phoneInput);
    setCustomer(bill.customer);setRedeemPoints(bill.redeemPoints||0);
    setCustomerSearchState('idle');
    setNewCustomerName(bill.newCustomerName);
    setRegisterAsLoyalty(bill.registerAsLoyalty);
    setPayments((bill.payments||[]).filter(p=>p.method!=='cod'));
    setSplitMode(bill.splitMode);
    setFulfillment(bill.fulfillment);
    setDeliveryMethod(bill.deliveryMethod);
    setSelectedZone(bill.selectedZone);
    setDeliveryFee(bill.deliveryFee);setDeliveryOverride(bill.deliveryOverride||null);
    setReceiverName(bill.receiverName);
    setReceiverPhone(bill.receiverPhone);
    setReceiverAddress(bill.receiverAddress);
    setDeliveryNotes(bill.deliveryNotes);
    setTrackingNumber(bill.trackingNumber);
    setWholesaleMode(bill.wholesaleMode);
    setFromQuotation(bill.fromQuotation);
    setCouponCode(bill.couponCode);
    setCouponApplied(bill.couponApplied);
    setManualDiscountType(bill.manualDiscountType);
    setManualDiscountValue(bill.manualDiscountValue);
    setReturnMode(bill.returnMode);
    setReturnOrder(bill.returnOrder);
    setReturnItems(bill.returnItems);
    setReturnSelections(bill.returnSelections);
    setReturnRefundMethod(bill.returnRefundMethod);setReturnBusinessDate(bill.returnBusinessDate||new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date()));
    setLastRemoved(null);setSearch('');setSuccessOrder(null);
  }
  const billSnapshot = useMemo(()=>({redeemPoints,cart, customerMode, phoneInput, customer, newCustomerName, registerAsLoyalty, payments, splitMode, fulfillment, deliveryMethod, selectedZone, deliveryFee, deliveryOverride, receiverName, receiverPhone, receiverAddress, deliveryNotes, trackingNumber, wholesaleMode, fromQuotation, couponCode, couponApplied, manualDiscountType, manualDiscountValue, returnMode, returnOrder, returnItems, returnSelections, returnRefundMethod,returnBusinessDate}),[redeemPoints,cart, customerMode, phoneInput, customer, newCustomerName, registerAsLoyalty, payments, splitMode, fulfillment, deliveryMethod, selectedZone, deliveryFee, deliveryOverride, receiverName, receiverPhone, receiverAddress, deliveryNotes, trackingNumber, wholesaleMode, fromQuotation, couponCode, couponApplied, manualDiscountType, manualDiscountValue, returnMode, returnOrder, returnItems, returnSelections, returnRefundMethod,returnBusinessDate]);
  useEffect(()=>{
    try {
      const draft=JSON.parse(sessionStorage.getItem(draftKey)||'null');
      if(draft?.cart?.length && !searchParams.has('from_quotation'))restoreBill(draft);
      setHeld(JSON.parse(sessionStorage.getItem(draftKey+'.held')||'[]'));
    } catch {toast.info('Could not restore the local bill')}
    setDraftReady(true);
  },[draftKey]);
  useEffect(()=>{
    if(!draftReady)return;
    try {
      if(cart.length)sessionStorage.setItem(draftKey,JSON.stringify(billSnapshot));
      else sessionStorage.removeItem(draftKey);
    } catch {toast.error('Browser storage unavailable. Keep this bill open.')}
  },[billSnapshot,draftReady,draftKey]);
  function saveHeld(next) {
    try {sessionStorage.setItem(draftKey+'.held',JSON.stringify(next));setHeld(next);return true}
    catch {toast.error('Could not store held bills');return false}
  }
  function holdBill() {
    if(!cart.length){setResumeOpen(true);return}
    const entry={id:crypto.randomUUID(),time:new Date().toISOString(),bill:billSnapshot};
    if(!saveHeld([entry,...held]))return;
    setCart([]);setLastRemoved(null);clearCustomer();resetDelivery();setFulfillment('pickup');setDeliveryNotes('');
    setPayments([]);setSplitMode(false);setManualDiscountValue('');setCouponCode('');setCouponApplied(null);setPromoDiscount(0);
    setReturnMode(false);setReturnOrder(null);setReturnSelections([]);setReturnItems([]);setFromQuotation(null);setWholesaleMode(false);
    setSearch('');toast.info('Bill held');searchRef.current?.focus();
  }
  const canCompleteSale = !returnMode &&
    cart.length > 0 &&
    payments.length > 0 &&
    payments.every((p) => p.method && parseFloat(p.amount) > 0) &&
    Math.round(remaining*100) <= 0 && Math.round((remaining+cashTendered)*100) >= 0 &&
    !storeCreditBlocked &&
    deliveryFieldsValid &&
    !submitting;

  function getEffectiveFulfillmentType() {
    if (fulfillment === 'pickup') return 'pickup';
    if (deliveryMethod === 'self_delivery') return 'self_delivery';
    return 'courier_delivery';
  }

  function getSelectedCourier() {
    if (fulfillment !== 'delivery' || deliveryMethod === 'self_delivery') return null;
    return couriers.find(c => c.code === deliveryMethod) || null;
  }

  async function generateQuotation() {
    if (cart.length === 0) return;
    setGeneratingQuote(true);
    try {
      const res = await client.post('/quotations', {
        customer_id: customer?.id || null,
        pricing_mode: wholesaleMode ? 'wholesale' : 'retail',
        items: cart.map(l => ({
          variant_id: l.variant_id,
          product_name: l.product_name,
          variant_label: l.variant_label,
          sku: l.sku,
          quantity: l.quantity,
          unit_price: l.unit_price,
        })),
        subtotal,
        delivery_fee: effectiveDeliveryFee,
        discount_total: promoDiscount + manualDiscount,
        grand_total: grandTotal,
        notes: deliveryNotes || null,
      });
      setQuotationId(res.data.data.id);
      toast.success(`Quotation ${res.data.data.quotation_number} created`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create quotation');
    } finally { setGeneratingQuote(false); }
  }

  async function completeSale() {
    if (submissionBusy.current) return;
    setError('');
    
    // Validate cart
    if (!cart || cart.length === 0) {
      toast.error('Cart is empty. Add items to proceed.');
      return;
    }
    
    // Validate payments
    if (!payments || payments.length === 0) {
      toast.error('No payment methods added. Add a payment to proceed.');
      return;
    }
    
    // Validate each payment has valid amount
    const validPayments = payments.filter(p => p.method && p.amount);
    if (validPayments.length === 0) {
      toast.error('All payment methods must have an amount. Please add payment details.');
      return;
    }
    
    // Ensure amounts are valid numbers
    const paymentsWithValidAmounts = validPayments.map(p => ({
      ...p,
      amount: parseFloat(p.amount)
    })).filter(p => Number.isFinite(p.amount) && p.amount > 0);
    
    if (paymentsWithValidAmounts.length === 0) {
      toast.error('All payment amounts must be valid numbers greater than 0.');
      return;
    }
    
    const paymentsTotal = paymentsWithValidAmounts.reduce((sum, p) => sum + p.amount, 0);
    if (Math.round((paymentsTotal-grandTotal)*100)<0 || Math.round((paymentsTotal-cashTendered-grandTotal)*100)>0) {
      toast.error(`Payment total (Rs. ${paymentsTotal.toFixed(2)}) doesn't match order total (Rs. ${grandTotal.toFixed(2)})`);
      return;
    }
    
    submissionBusy.current = true;
    setSubmitting(true);
    try {
      const effectiveFulfillment = getEffectiveFulfillmentType();
      const courier = getSelectedCourier();

      // Validate items structure
      const validItems = cart.filter(l => l.variant_id && l.quantity && l.unit_price !== undefined);
      if (validItems.length !== cart.length) {
        throw new Error('Some items have missing or invalid data');
      }

      const payload = {
        channel: 'pos',
        customer_id: customer?.id || null,
        cashier_id: user?.id || null,
        items: validItems.map((l) => ({
          variant_id: l.variant_id,
          quantity: Number(l.quantity),
          serial_numbers: (l.serial_numbers || []).map(s=>s.trim()).filter(Boolean),
          unit_price: Number(l.unit_price),
          discount_amount: lineDiscount(l),
        })),
        discount_total: Number(promoDiscount + manualDiscount) || 0,
        coupon_code: couponApplied || null,
        wholesale:wholesaleMode, redeem_points:redemption,
        payments: paymentsWithValidAmounts.map((p) => ({
          payment_method: p.method,
          amount: p.amount,
        })),
        fulfillment_type: effectiveFulfillment,
        delivery_fee: Number(effectiveDeliveryFee) || 0,
        delivery_override:deliveryOverride?{reason:deliveryOverride.reason}:undefined,
        delivery_zone_id: selectedZone || null,
        delivery_address: receiverAddress || null,
        notes: deliveryNotes || null,
      };

      if (fulfillment === 'delivery') {
        payload.delivery = {
          courier_id: courier?.id || null,
          tracking_number: trackingNumber || null,
          receiver_name: receiverName || null,
          receiver_phone: receiverPhone || null,
          receiver_address: receiverAddress || null,
        };
      }

      const res = await client.post('/orders/checkout', payload);
      const orderData = res.data.data;
      if (fromQuotation) {
        try {
          await client.post(`/quotations/${fromQuotation.id}/convert`, { order_id: orderData.orderId });
        } catch (convErr) {
          const msg = convErr.response?.data?.message || '';
          if (msg.includes('already been converted')) {
            toast.warning(msg);
          }
        }
        setFromQuotation(null);
      }
      setLastRemoved(null);
      pendingPrint.current = orderData.orderId;
      setSuccessOrder(orderData);
      setReceiptOrderId(orderData.orderId);
      setLastRemoved(null);
      setCart([]);
      setPayments([]);
      clearCustomer();
      resetDelivery();
      setAppliedPromos([]); setPromoDiscount(0); setFreeDelivery(false);
      setCouponApplied(null); setCouponCode(''); setCouponError('');
      setManualDiscountValue('');
      setWholesaleMode(false);
      loadProducts();

      toast.success(`Sale complete — ${orderData.order_number}`);
    } catch (err) {
      setError(err.response?.data?.message ?? 'Checkout failed');
      toast.error('Checkout failed');
    } finally {
      submissionBusy.current = false;
      setSubmitting(false);
    }
  }

  function resetDelivery() {
    setFulfillment('pickup');
    setDeliveryMethod('self_delivery');
    setSelectedZone('');
    setDeliveryFee(0);setDeliveryOverride(null);
    setReceiverName('');
    setReceiverPhone('');
    setReceiverAddress('');
    setDeliveryNotes('');
    setTrackingNumber('');
  }

  const totalQty = useMemo(() => cart.reduce((s, l) => s + l.quantity, 0), [cart]);
  const [deliveryBreakdown, setDeliveryBreakdown] = useState(null);

  useEffect(() => {
    if (fulfillment === 'delivery' && deliveryMethod === 'self_delivery' && totalQty > 0) {
      client.get(`/delivery/calculate-fee?zone_id=${zones[0]?.id || ''}&total_packs=${totalQty}`)
        .then(r => {
          setDeliveryFee(Number(r.data.data.total_fee) || 0);
          setDeliveryBreakdown(r.data.data);
        })
        .catch(() => {});
    }
  }, [fulfillment, deliveryMethod, totalQty, zones]);

  function handleFulfillmentChange(f) {
    setFulfillment(f);
    if (f === 'pickup') {
      setSelectedZone('');
      setDeliveryFee(0);setDeliveryOverride(null);
      setDeliveryBreakdown(null);
    }
  }

  const selectedCourier = getSelectedCourier();
  const ic = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-brand-500';

  const modalActive = submitting || confirmPayment || scannerOpen || receiptOrderId || returnModalOpen || showShortcuts || successOrder || resumeOpen;
  useKeyboardShortcuts([
    { key: 'F1', action: () => setShowShortcuts(v => !v), allowInInput: true },
    { key: 'F2', action: () => { if(!window.confirm('Cancel this bill and clear its items, customer and payment details?')) return; setLastRemoved(null);setCart([]); setSearch(''); clearCustomer(); resetDelivery(); setAppliedPromos([]); setPromoDiscount(0); setFreeDelivery(false); setCouponApplied(null); setCouponCode(''); setPayments([]); setSuccessOrder(null); setManualDiscountValue(''); setReturnMode(false); setReturnOrder(null); setReturnSelections([]); setReturnItems([]); setReturnResult(null); setWholesaleMode(false); searchRef.current?.focus(); toast.info('Bill cancelled'); }, allowInInput: false },
    { key: 'F3', action: () => { toast.info('Cash drawer hardware is not configured'); }, allowInInput: true },
    { key: 'F4', action: () => { setScanMessage(null); setScannerOpen(true); }, allowInInput: true },
    { key: 'Escape', action: () => { if (resumeOpen) setResumeOpen(false); else if (confirmPayment) setConfirmPayment(false); else if(returnModalOpen)setReturnModalOpen(false); else if (showShortcuts) setShowShortcuts(false); else if (scannerOpen) setScannerOpen(false); else if (receiptOrderId) setReceiptOrderId(null); else if (successOrder) setSuccessOrder(null); else setSearch(''); }, allowInInput: true },
    { key: 'Enter', ctrl: true, action: () => { if (canCompleteSale) setConfirmPayment(true); }, allowInInput: true },
    { key: 'k', ctrl: true, action: () => { searchRef.current?.focus(); searchRef.current?.select(); }, allowInInput: true },
    { key: 'Delete', action: () => { if(selectedLine && !confirmPayment)removeLine(selectedLine) }, allowInInput:false },
    { key: 'F7', action: holdBill, allowInInput:true },
    { key: 'F8', action: () => {if(!hasPermission('refunds')){toast.error('Refund permission required');return}setReturnModalOpen(true);setReturnSearch('');setReturnSearchResults([]);setReturnOrder(null)}, allowInInput:true },
    { key: '?', action: () => setShowShortcuts(v => !v) },
  ].filter(shortcut=>!modalActive || shortcut.key==='Escape'), [returnModalOpen, showShortcuts, scannerOpen, receiptOrderId, successOrder, canCompleteSale, fulfillment, search, confirmPayment, cart, selectedLine, billSnapshot, held, resumeOpen]);

  return (
    <PageWrapper className="flex h-full flex-col bg-slate-50 dark:bg-slate-950">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="shrink-0">
          <div className="border-b border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 md:p-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                <input
                  ref={searchRef}
                  type="text"
                  value={search}
                  onChange={(e) => {setSearch(e.target.value);setActiveResult(0)}}
                  aria-label="Search items and variants" role="combobox" aria-expanded={!!search} aria-controls="billing-results"
                  aria-activedescendant={filteredProducts[activeResult] ? 'result-'+activeResult : undefined}
                  onKeyDown={e=>{
                    if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();setActiveResult(i=>Math.max(0,Math.min(filteredProducts.length-1,i+(e.key==='ArrowDown'?1:-1))))}
                    if(e.key==='Enter'){e.preventDefault();chooseVariant(filteredProducts[activeResult])}
                  }}
                  placeholder="Search by name, SKU, or barcode... (Ctrl+K)"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-brand-500 dark:focus:ring-brand-900/40"
                  autoFocus
                />
              </div>
              <button
                onClick={() => { setScanMessage(null); setScannerOpen(true); }}
                className="flex shrink-0 items-center gap-2 rounded-xl bg-brand-600 px-3.5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.97]"
              >
                <ScanIcon />
                <span className="hidden sm:inline">Scan</span>
              </button>
              <button
                disabled={!hasPermission('refunds')} onClick={() => { setReturnModalOpen(true); setReturnSearch(''); setReturnSearchResults([]); setReturnOrder(null); }}
                className="flex shrink-0 items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-amber-600 active:scale-[0.97]"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
                <span className="hidden sm:inline">Return</span>
              </button>
            </div>
          </div>

          {search && <div id="billing-results" role="listbox" className="max-h-56 overflow-auto border-b">
            {filteredProducts.map((p,i)=><button key={p.variant_id} role="option" id={'result-'+i} aria-selected={i===activeResult} disabled={p.current_stock<=0}
              className={'block w-full px-4 py-2 text-left disabled:opacity-50 '+(i===activeResult?'bg-brand-100 dark:bg-slate-700':'')}
              onClick={()=>chooseVariant(p)}>{p.name} · {p.variant_label} · {p.sku} · {money(wholesaleMode && Number(p.wholesale_price)>0?p.wholesale_price:p.retail_price)} · {p.opening_message || `${p.current_stock} available`}{p.price_tiers?.map(t=>` · ${t.min_quantity} for ${money(t.tier_price)}`).join('')}</button>)}
            {!filteredProducts.length && <p className="p-3">{loadingProducts?'Loading variants…':'No matching variants'}</p>}
          </div>}
          <button className="mx-4 text-sm underline" onClick={()=>setShowShortcuts(true)}>Keyboard shortcuts</button>
          <button className="mx-3 underline" onClick={holdBill}>{cart.length?'Hold bill':'Resume held bill'} ({held.length})</button>
          {resumeOpen && <div className="p-3" aria-label="Held bills">
            {held.length===0 && <p>No held bills in this tab.</p>}
            {held.map(h=><button key={h.id} className="block py-1" onClick={()=>{
              if(cart.length){toast.info('Hold the current bill first');return}
              restoreBill(h.bill);saveHeld(held.filter(x=>x.id!==h.id));setResumeOpen(false);
            }}>{new Date(h.time).toLocaleTimeString()} · {h.bill.customer?.full_name||'Walk-in'} · {h.bill.cart[0]?.product_name} · {h.id.slice(0,6)}</button>)}
            <button onClick={()=>setResumeOpen(false)}>Close held bills</button>
          </div>}
          {scanMessage && <span role="status">{scanMessage.text}</span>}
        </div>
        {/* Right: cart + customer + payment + fulfillment */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white dark:bg-slate-900">
          <div className="flex-1 overflow-y-auto p-3 md:p-4">
            {/* Cart */}
            {fromQuotation && (
              <div className="mb-3 flex items-center gap-2 rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2">
                <span className="text-amber-400 text-sm font-medium">Converting Quotation {fromQuotation.quotation_number}</span>
                <button onClick={() => { setFromQuotation(null); setCart([]); clearCustomer(); setManualDiscountValue(''); setWholesaleMode(false); }}
                  className="ml-auto text-xs text-slate-400 hover:text-red-400">Cancel</button>
              </div>
            )}
            <section className="mb-5">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Cart ({cart.length})
              </h3>
              {lastRemoved && <button onClick={()=>{setCart(prev=>prev.some(l=>l.variant_id===lastRemoved.variant_id)?prev:[...prev,lastRemoved]);setLastRemoved(null)}}>Undo removal · {lastRemoved.sku}</button>}
              {cart.length === 0 ? (
                <EmptyState icon="🛒" title="Cart is empty" description="Click a product or scan a barcode to add items" />
              ) : (
                <div className="space-y-2 overflow-x-auto">
                  <div className="grid min-w-[42rem] grid-cols-[minmax(10rem,1fr)_7rem_6rem_9rem_7rem_2rem] gap-2 px-3 text-xs font-bold"><span>Item / variant</span><span>Qty</span><span>MRP</span><span>Discount</span><span>Total</span></div>
                  <AnimatePresence initial={false}>
                    {cart.map((l) => (
                      <motion.div
                        key={l.variant_id}
                        layout
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                        transition={{ duration: 0.2 }}
                        tabIndex={0} onFocus={()=>setSelectedLine(l.variant_id)} onClick={()=>setSelectedLine(l.variant_id)}
                        className={`grid min-w-[42rem] grid-cols-[minmax(10rem,1fr)_7rem_6rem_9rem_7rem_2rem] items-center gap-2 rounded-xl border p-2.5 ${selectedLine===l.variant_id?'ring-1 ring-inset ring-brand-500':''}  ${l.isReturn ? 'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-900/20' : 'border-slate-200 dark:border-slate-700'}`}
                      >
                        <div className="min-w-0 flex-1">
                          {l.isReturn && <span className="text-[10px] font-bold uppercase text-red-500">Return</span>}
                          {l.warranty_terms && <label className="block text-xs">Warranty serials (one per line)<textarea aria-label="Warranty serial numbers" value={(l.serial_numbers||[]).join('\n')} onChange={e=>setCart(prev=>prev.map(x=>x===l?{...x,serial_numbers:e.target.value.split('\n')}:x))} className="block w-full border rounded" /></label>}
                          <p className={`truncate text-sm font-medium ${l.isReturn ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-white'}`}>{l.product_name}</p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {l.variant_label}
                            {l.active_tier && <span className="ml-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">{l.active_tier.label || `${l.active_tier.min_quantity}pk tier`}</span>}
                            {' '}· Selling price
                            {isOwner && !l.isReturn ? (
                              <input aria-label="Selling price" type="number" value={l.unit_price} step="0.01" min="0"
                                onChange={(e) => updateUnitPrice(l.variant_id, parseFloat(e.target.value) || 0)}
                                className="inline-block w-20 rounded border border-transparent bg-transparent px-0.5 font-mono text-xs text-slate-500 outline-none transition hover:border-slate-300 focus:border-brand-400 dark:text-slate-400 dark:hover:border-slate-600" />
                            ) : (
                              <span className="font-mono">{money(l.unit_price)}</span>
                            )}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => updateQty(l.variant_id, l.quantity - 1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:hover:bg-slate-800">
                            −
                          </button>
                          <input aria-label="Quantity" type="number" value={l.quantity} min="1" max={l.max_stock}
                            onChange={(e) => updateQty(l.variant_id, parseInt(e.target.value) || 0)}
                            className="w-10 rounded-lg border border-slate-200 bg-transparent text-center text-sm font-medium outline-none transition focus:border-brand-400 dark:border-slate-700 dark:text-white" />
                          <button onClick={() => updateQty(l.variant_id, l.quantity + 1)}
                            disabled={l.quantity >= l.max_stock}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 active:scale-95 disabled:opacity-30 dark:border-slate-700 dark:hover:bg-slate-800">
                            +
                          </button>
                        </div>
                        <span>{l.mrp==null?'—':money(l.mrp)}</span>
                        {l.isReturn ? <span>—</span> : <div>
                          <select aria-label="Discount basis" value={l.discountScope||'line'} onChange={e=>setCart(prev=>prev.map(x=>x===l?{...x,discountScope:e.target.value}:x))}>
                            <option value="line">Whole line</option><option value="unit">Per unit</option>
                          </select>
                          <input aria-label="Discount amount" className="w-24 border" type="number" min="0" step="0.01" value={l.discountValue??''} placeholder="0.00"
                            onChange={e=>setCart(prev=>prev.map(x=>x===l?{...x,discountValue:e.target.value}:x))}/>
                        </div>}
                        <p className={`w-20 shrink-0 text-right font-mono text-sm font-medium ${l.isReturn ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'}`}>
                          {l.isReturn ? `−${money(l.unit_price * l.quantity)}` : money(l.unit_price * l.quantity-lineDiscount(l))}
                        </p>
                        <button aria-label="Remove line" onClick={() => removeLine(l.variant_id)} className="rounded-lg p-1 text-slate-300 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20">
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </section>

            {/* Wholesale toggle (owner only) */}
            {user?.role === 'owner' && (
              <div className="mb-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Pricing Mode</span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-200 p-0.5 dark:bg-slate-700">
                  <button onClick={() => { if (wholesaleMode) { setWholesaleMode(false); setCart([]); } }}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition ${!wholesaleMode ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}>
                    Retail
                  </button>
                  <button onClick={() => { if (!wholesaleMode) { setWholesaleMode(true); setCart([]); } }}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition ${wholesaleMode ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}>
                    Wholesale
                  </button>
                </div>
              </div>
            )}

            {/* Wholesale mode badge */}
            {wholesaleMode && (
              <div className="mb-3 flex items-center gap-2 rounded-xl bg-amber-100 px-3 py-2 dark:bg-amber-900/30">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">WHOLESALE MODE</span>
                <span className="text-[10px] text-amber-600 dark:text-amber-500">All prices use wholesale rates</span>
              </div>
            )}

            {/* Customer */}
            <section className="mb-5">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Customer</h3>
              {customer ? (
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-brand-100 bg-brand-50 p-3 text-sm dark:border-brand-900/40 dark:bg-brand-900/10">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">
                        {customer.full_name || 'Unnamed'} · {customer.phone}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {customer.customer_type !== 'courier' ? 'Loyalty member' : 'Courier account'} ·{' '}
                        {customer.loyalty_points_balance} pts
                        {Number(customer.credit_balance) > 0 && <> · <span className="font-medium text-red-600 dark:text-red-400">Owes <span className="font-mono">{money(customer.credit_balance)}</span></span></>}
                        {Number(customer.credit_balance) < 0 && <> · <span className="font-medium text-emerald-600 dark:text-emerald-400">Credit <span className="font-mono">{money(Math.abs(customer.credit_balance))}</span></span></>}
                      </p>
                    </div>
                    <button onClick={clearCustomer} className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">Clear</button>
                  </div>
                  {Number(customer.credit_balance) >= CREDIT_WARNING_THRESHOLD && (
                    <div className="mt-2 flex items-center gap-2 rounded-lg border border-red-300 bg-red-100 px-3 py-2.5 dark:border-red-800 dark:bg-red-900/30">
                      <span className="text-sm font-semibold text-red-700 dark:text-red-400">⚠️ This customer has {money(customer.credit_balance)} outstanding</span>
                    </div>
                  )}
                  {Number(customer.credit_balance) > 0 && Number(customer.credit_balance) < CREDIT_WARNING_THRESHOLD && (
                    <div className="mt-2 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 dark:bg-red-900/20">
                      <span className="text-xs font-medium text-red-700 dark:text-red-400">⚠️ This customer owes {money(customer.credit_balance)}</span>
                    </div>
                  )}
                  {Number(customer.credit_balance) < 0 && (
                    <div className="mt-2 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 dark:bg-emerald-900/20">
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">💰 Store credit available: {money(Math.abs(customer.credit_balance))}</span>
                      {!payments.some(p => p.method === 'store_credit') && grandTotal > 0 && (
                        <button onClick={() => {
                          const creditAvail = Math.abs(Number(customer.credit_balance));
                          const applyAmt = Math.min(creditAvail, grandTotal);
                          if (applyAmt <= 0) return;
                          if (splitMode) {
                            setPayments(prev => [...prev.filter(p => p.method !== 'store_credit'), { method: 'store_credit', amount: applyAmt.toFixed(2) }]);
                          } else if (applyAmt >= grandTotal) {
                            setPayments([{ method: 'store_credit', amount: grandTotal.toFixed(2) }]);
                          } else {
                            setSplitMode(true);
                            setPayments([{ method: 'store_credit', amount: applyAmt.toFixed(2) }, { method: 'cash', amount: (grandTotal - applyAmt).toFixed(2) }]);
                          }
                        }}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 active:scale-[0.97]">
                          Apply Store Credit
                        </button>
                      )}
                    </div>
                  )}
                </motion.div>
              ) : (
                <div>
                  {/* Walk-in / Loyalty toggle */}
                  <div className="mb-2 grid grid-cols-2 gap-2">
                    <button onClick={() => { setCustomerMode('walkin'); setPhoneInput(''); setCustomerSearchState('idle'); }}
                      className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${customerMode === 'walkin' ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-900/20' : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'}`}>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">Walk-in</span>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">No details needed</p>
                    </button>
                    <button onClick={() => { setCustomerMode('loyalty'); setTimeout(()=>phoneRef.current?.focus(),100); }}
                      className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${customerMode === 'loyalty' ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-900/20' : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'}`}>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">Loyalty</span>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">Search by phone</p>
                    </button>
                  </div>

                  {/* Credit blocked warning */}
                  {payLaterBlocked && customerMode === 'walkin' && (
                    <div className="mb-2 flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 dark:bg-amber-900/20">
                      <span className="text-xs font-medium text-amber-700 dark:text-amber-400">Credit requires a loyalty customer</span>
                      <button onClick={() => { setCustomerMode('loyalty'); setPayments(prev => prev.filter(p => p.method !== 'pay_later')); setTimeout(() => phoneRef.current?.focus(), 100); }}
                        className="rounded-lg bg-amber-600 px-2 py-1 text-xs font-medium text-white hover:bg-amber-700">Switch to Loyalty</button>
                    </div>
                  )}

                  {/* Phone search — only in loyalty mode */}
                  {customerMode === 'loyalty' && (
                  <>
                  <div className="relative">
                    <div className="flex gap-2">
                      <input
                        ref={phoneRef}
                        type="text"
                        value={phoneInput}
                        onChange={(e) => handleCustomerInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { setShowSuggestions(false); lookupCustomer(); } if (e.key === 'Escape') setShowSuggestions(false); }}
                        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                        placeholder="Phone or name"
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-brand-500"
                      />
                      <button onClick={lookupCustomer}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                        Find
                      </button>
                    </div>
                    {showSuggestions && (
                      <div className="absolute left-0 right-0 top-full z-30 mt-1 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800" style={{ maxHeight: 300 }}>
                        {suggestions.length > 0 ? suggestions.map(s => (
                          <button key={s.id} onMouseDown={() => { selectSuggestion(s); setCustomerMode('loyalty'); }}
                            className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition hover:bg-brand-50 dark:hover:bg-slate-700">
                            <div className="flex-1 min-w-0">
                              <span className="font-medium text-slate-800 dark:text-white">{s.full_name || 'Unnamed'}</span>
                              <span className="ml-2 font-mono text-xs text-slate-500 dark:text-slate-400">{s.phone}</span>
                            </div>
                            {s.customer_type === 'loyalty' && (
                              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                s.loyalty_tier === 'gold' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                                s.loyalty_tier === 'platinum' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' :
                                'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                              }`}>{s.loyalty_tier}</span>
                            )}
                            {Number(s.credit_balance) > 0 && (
                              <span className="shrink-0 text-[10px] font-medium text-red-500">owes {money(s.credit_balance)}</span>
                            )}
                            {Number(s.credit_balance) < 0 && (
                              <span className="shrink-0 text-[10px] font-medium text-emerald-500">credit {money(Math.abs(s.credit_balance))}</span>
                            )}
                          </button>
                        )) : (
                          <div className="px-3 py-3 text-center text-sm text-slate-500 dark:text-slate-400">
                            No customer found
                            <button onMouseDown={() => { setShowSuggestions(false); setCustomerSearchState('not_found'); }}
                              className="ml-1 font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400">— Create new?</button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <AnimatePresence>
                    {customerSearchState === 'not_found' && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                        className="mt-2 overflow-hidden rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900/40 dark:bg-amber-900/10">
                        <p className="mb-2 text-amber-800 dark:text-amber-400">No customer found. Create a new one:</p>
                        <input type="text" value={newCustomerName} onChange={(e) => setNewCustomerName(e.target.value)}
                          placeholder="Name (optional)"
                          className="mb-2 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white" />
                        <p className="mb-2 text-xs text-slate-600">Saved customers earn loyalty points. Anonymous walk-in sales create no profile.</p>
                        <button onClick={createCustomer}
                          className="w-full rounded-lg bg-brand-600 py-1.5 text-sm font-medium text-white hover:bg-brand-700 active:scale-[0.98]">
                          Save customer
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  </>
                  )}
                </div>
              )}
            </section>

            {/* Return mode banner */}
            {returnMode && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                className="mb-3 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 dark:border-amber-700 dark:bg-amber-900/20">
                <div>
                  <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Return / Exchange Mode</p>
                  <p className="text-xs text-amber-600 dark:text-amber-400">Order: {returnOrder?.order_number}</p>
                </div>
                <button onClick={cancelReturnMode} className="rounded-lg bg-amber-200 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-300 dark:bg-amber-800 dark:text-amber-200 dark:hover:bg-amber-700">Cancel</button>
              </motion.div>
            )}

            {customer && !wholesaleMode && !returnMode && <label className="block">Redeem loyalty points (1,000–10,000)
              <input type="number" min="0" max={Math.min(10000,customer.loyalty_points_balance)} value={redeemPoints} onChange={e=>setRedeemPoints(e.target.value)}/></label>}
            {externalCOD && <div className="mb-5"><p>Courier collects {money(Math.max(0,grandTotal-courierCustomerCredit))} on delivery. A saved customer and tracking number are required.</p><label className="block mt-2 text-sm">Separate customer credit (owed to store)<input type="number" min="0" max={Math.max(0,grandTotal)} step="0.01" value={draftPayments.find(p=>p.method==='pay_later')?.amount||''} onChange={e=>setDraftPayments(p=>[...p.filter(x=>x.method!=='pay_later'),{method:'pay_later',amount:e.target.value}])} className="ml-2 rounded border p-2 dark:bg-slate-900" /></label></div>}
            {/* Payments */}
            {cart.length > 0 && !externalCOD && (
              <section className="mb-5">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Payment</h3>
                <div className="mb-3 flex gap-2">
                  <button onClick={setFullCash}
                    className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border-2 px-3 py-1.5 text-xs font-medium transition-all duration-200 active:scale-[0.96] ${
                      !splitMode && payments.length === 1 && payments[0].method === 'cash'
                        ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-900/20 dark:text-brand-300'
                        : 'border-slate-200 text-slate-500 hover:border-slate-300 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-600'
                    }`}>
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M6 12h.01M18 12h.01" />
                    </svg>
                    Full cash
                  </button>
                  <button onClick={enableSplit}
                    className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border-2 px-3 py-1.5 text-xs font-medium transition-all duration-200 active:scale-[0.96] ${
                      splitMode
                        ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-900/20 dark:text-brand-300'
                        : 'border-slate-200 text-slate-500 hover:border-slate-300 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-600'
                    }`}>
                    {splitMode ? (
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : (
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                    )}
                    Split
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((m) => {
                    const isSelected = payments.some((p) => p.method === m.value);
                    return (
                      <motion.button
                        key={m.value}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => togglePaymentMethod(m.value)}
                        className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left transition-all duration-200 ${
                          isSelected
                            ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-900/20'
                            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600'
                        }`}
                      >
                        <PaymentIcon type={m.icon} selected={isSelected} />
                        <span className={`text-sm font-medium transition-colors ${
                          isSelected
                            ? 'text-brand-700 dark:text-brand-300'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}>{m.label}</span>
                      </motion.button>
                    );
                  })}
                </div>
                <AnimatePresence>
                  {payments.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-3 space-y-2 overflow-hidden"
                    >
                      {payments.map((p) => {
                        const label = PAYMENT_METHODS.find((m) => m.value === p.method)?.label || p.method;
                        return (
                          <div key={p.method} className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/50">
                            <span className="flex-1 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
                            <input
                              type="number"
                              value={p.amount}
                              onChange={(e) => updatePaymentAmount(p.method, e.target.value)}
                              placeholder="0.00"
                              className="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right font-mono text-sm outline-none transition focus:border-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                            />
                          </div>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
                {payments.length === 0 && <p className="mt-2 text-sm text-slate-400">Tap a payment method to continue.</p>}
                {payLaterBlocked && (
                  <p className="mt-2 text-xs text-red-600 dark:text-red-400">
                    Only loyalty customers can buy on credit.
                  </p>
                )}
                {hasPayLater && !payLaterBlocked && customer && (() => {
                  const creditAmt = payments.filter(p => p.method === 'pay_later').reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
                  const currentOwed = Math.max(0, Number(customer.credit_balance));
                  const newBalance = currentOwed + creditAmt;
                  return (
                    <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
                      Adding {money(creditAmt)} to outstanding {money(currentOwed)}. New balance: {money(newBalance)}.
                    </div>
                  );
                })()}
              </section>
            )}

            {/* Promotions */}
            {cart.length > 0 && (
              <section className="mb-5">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Promotions</h3>
                {appliedPromos.filter(p => p.promo_type !== 'coupon_code').length > 0 && (
                  <div className="mb-3 space-y-1.5">
                    {appliedPromos.filter(p => p.promo_type !== 'coupon_code').map(p => (
                      <div key={p.id} className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 dark:bg-emerald-900/10">
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          {p.promo_type === 'buy_x_get_y' ? '🎁' : p.promo_type === 'free_delivery' ? '🚚' : '🏷️'}{' '}
                          {p.title}
                        </span>
                        {p.discount > 0 && (
                          <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            −{money(p.discount)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {couponApplied ? (
                  <div className="flex items-center justify-between rounded-lg bg-brand-50 px-3 py-2 dark:bg-brand-900/10">
                    <span className="text-xs font-medium text-brand-700 dark:text-brand-400">
                      🎟️ <span className="font-mono">{couponApplied}</span> applied
                    </span>
                    <button onClick={removeCoupon} className="text-xs text-slate-400 hover:text-red-500">Remove</button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input type="text" value={couponCode} onChange={e => setCouponCode(e.target.value.toUpperCase())}
                      onKeyDown={e => e.key === 'Enter' && applyCoupon()}
                      placeholder="Coupon code" className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono uppercase outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                    <button onClick={applyCoupon} disabled={couponLoading || !couponCode.trim()}
                      className="rounded-xl bg-brand-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-brand-700 disabled:opacity-40">
                      {couponLoading ? '...' : 'Apply'}
                    </button>
                  </div>
                )}
                {couponError && <p className="mt-1 text-xs text-red-500">{couponError}</p>}
              </section>
            )}

            {/* Fulfillment */}
            {cart.length > 0 && (
              <section className="mb-5">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Fulfillment</h3>
                <div className="grid grid-cols-2 gap-2">
                  <motion.button whileTap={{ scale: 0.96 }} onClick={() => handleFulfillmentChange('pickup')}
                    className={`flex items-center gap-2 rounded-xl border-2 px-3 py-3 text-left transition-all ${
                      fulfillment === 'pickup' ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-900/20' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
                    }`}>
                    <span className="text-lg">🏪</span>
                    <div>
                      <p className={`text-sm font-medium ${fulfillment === 'pickup' ? 'text-brand-700 dark:text-brand-300' : 'text-slate-600 dark:text-slate-400'}`}>Pickup</p>
                      <p className="text-[10px] text-slate-400">Customer collects</p>
                    </div>
                  </motion.button>
                  <motion.button whileTap={{ scale: 0.96 }} onClick={() => handleFulfillmentChange('delivery')}
                    className={`flex items-center gap-2 rounded-xl border-2 px-3 py-3 text-left transition-all ${
                      fulfillment === 'delivery' ? 'border-brand-500 bg-brand-50 dark:border-brand-400 dark:bg-brand-900/20' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
                    }`}>
                    <span className="text-lg">🚚</span>
                    <div>
                      <p className={`text-sm font-medium ${fulfillment === 'delivery' ? 'text-brand-700 dark:text-brand-300' : 'text-slate-600 dark:text-slate-400'}`}>Delivery</p>
                      <p className="text-[10px] text-slate-400">Ship to customer</p>
                    </div>
                  </motion.button>
                </div>

                <AnimatePresence>
                  {fulfillment === 'delivery' && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                      className="mt-3 space-y-3 overflow-hidden">
                      {/* Delivery method sub-options */}
                      <div className="flex flex-wrap gap-1.5">
                        <button onClick={() => setDeliveryMethod('self_delivery')}
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${deliveryMethod === 'self_delivery'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'}`}>
                          🏠 Our Delivery
                        </button>
                        {couriers.map(c => (
                          <button key={c.code} onClick={() => setDeliveryMethod(c.code)}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${deliveryMethod === c.code
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                              : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'}`}>
                            📦 {c.name}
                          </button>
                        ))}
                      </div>

                      {/* Zone selector for all delivery methods */}
                      {zones.length > 0 && (
                        <select value={selectedZone} onChange={e => handleZoneChange(e.target.value)} className={ic}>
                          <option value="">Select delivery zone...</option>
                          {zones.map(z => <option key={z.id} value={z.id}>{z.zone_name} </option>)}
                        </select>
                      )}

                      {/* Editable delivery fee for ALL methods */}
                      <div className="rounded-xl bg-brand-50 px-3 py-2.5 dark:bg-brand-900/10">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">Delivery Fee</span>
                          <input readOnly aria-label="Calculated delivery fee" type="number" value={deliveryFee}
                            placeholder="0.00" min="0" step="50"
                            className="w-28 ml-auto rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right font-mono text-sm outline-none transition focus:border-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white" />
                        </div>
                        {['owner','admin'].includes(user?.role)&&!returnMode&&<div className="mt-2 text-xs"><button type="button" className="underline" onClick={()=>{const amount=window.prompt('Authorised customer delivery charge (LKR)',String(effectiveDeliveryFee));if(amount===null)return;const value=Number(amount);if(!Number.isFinite(value)||value<0||Math.abs(Math.round(value*100)-value*100)>0.000001){toast.error('Enter a nonnegative amount with at most two decimals');return;}const reason=window.prompt('Reason for overriding the calculated delivery charge');if(reason?.trim())setDeliveryOverride({amount:value,reason});}}>Authorise delivery charge override</button>{deliveryOverride&&<p>Override {money(deliveryOverride.amount)} · {deliveryOverride.reason} <button type="button" className="underline" onClick={()=>setDeliveryOverride(null)}>Use calculated charge</button></p>}</div>}
                        {deliveryMethod === 'self_delivery' && deliveryBreakdown && totalQty > 0 && (
                          <p className="mt-1 text-[10px] text-slate-400">
                            {deliveryBreakdown.total_grams} g including packaging · {deliveryBreakdown.billable_kg} kg · Rate #{deliveryBreakdown.rate_id}
                          </p>
                        )}
                      </div>

                      {/* Receiver fields */}
                      <input type="text" placeholder="Receiver name *" value={receiverName} onChange={e => setReceiverName(e.target.value)} className={ic} />
                      <input type="text" placeholder="Receiver phone *" value={receiverPhone} onChange={e => setReceiverPhone(e.target.value)} className={ic} />
                      <input type="text" placeholder="Delivery address *" value={receiverAddress} onChange={e => setReceiverAddress(e.target.value)} className={ic} />
                      <input type="text" placeholder="Delivery notes (optional)" value={deliveryNotes} onChange={e => setDeliveryNotes(e.target.value)} className={ic} />

                      {fulfillment!=='pickup'&&<p role="status">{deliveryQuoteError||`Parcel ${deliveryBreakdown?.total_grams} g · ${deliveryBreakdown?.billable_kg} billable kg`}</p>}
                      {/* Tracking number for couriers */}
                      {deliveryMethod !== 'self_delivery' && (
                        <div className="flex gap-2">
                          <input type="text" placeholder="Tracking # (optional)" value={trackingNumber} onChange={e => setTrackingNumber(e.target.value)}
                            className={`${ic} flex-1 font-mono`} />
                          {trackingNumber && selectedCourier?.tracking_url_template && (
                            <a href={selectedCourier.tracking_url_template.replace('{tracking_number}', trackingNumber)}
                              target="_blank" rel="noopener noreferrer"
                              className="flex items-center rounded-xl bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700">
                              Track
                            </a>
                          )}
                          {trackingNumber && selectedCourier && !selectedCourier.tracking_url_template && (
                            <span className="flex items-center text-[10px] text-slate-400">API pending</span>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            )}
          </div>

          {/* Totals + submit */}
          <div className="border-t border-slate-200 p-3 dark:border-slate-800 md:p-4">
            {isOwner && cart.length > 0 && (
              <div className="mb-2 flex items-center gap-2">
                <select value={manualDiscountType} onChange={(e) => setManualDiscountType(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                  <option value="fixed">Rs.</option>
                  <option value="percentage">%</option>
                </select>
                <input type="number" min="0" step="0.01" value={manualDiscountValue}
                  onChange={(e) => setManualDiscountValue(e.target.value)}
                  placeholder="Manual discount"
                  className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-right font-mono text-xs outline-none transition focus:border-brand-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
                {manualDiscount > 0 && <span className="text-xs font-medium text-red-500">−{money(manualDiscount)}</span>}
              </div>
            )}
            {isOwner && manualDiscount > 0 && customer && Number(customer.credit_balance) < 0 && manualDiscount > subtotal * 0.2 && !hasStoreCredit && (
              <div className="mb-2 flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 dark:bg-amber-900/20">
                <span className="text-xs text-amber-700 dark:text-amber-400">Customer has {money(Math.abs(customer.credit_balance))} store credit — apply that instead?</span>
                <button onClick={() => {
                  setManualDiscountValue('');
                  const creditAvail = Math.abs(Number(customer.credit_balance));
                  const applyAmt = Math.min(creditAvail, grandTotal + manualDiscount);
                  if (applyAmt <= 0) return;
                  setSplitMode(true);
                  const otherPayments = payments.filter(p => p.method !== 'store_credit');
                  const remaining = grandTotal + manualDiscount - applyAmt;
                  setPayments([{ method: 'store_credit', amount: applyAmt.toFixed(2) }, ...(remaining > 0 ? (otherPayments.length ? otherPayments : [{ method: 'cash', amount: remaining.toFixed(2) }]) : [])]);
                }}
                  className="shrink-0 rounded-lg bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700">Apply Credit</button>
              </div>
            )}
            {returnMode && returnTotal > 0 && (
              <div className="mb-1 flex justify-between text-sm text-red-500">
                <span>Return value</span>
                <span className="font-mono">−{money(returnTotal)}</span>
              </div>
            )}
            {returnMode && newItemsTotal > 0 && (
              <div className="mb-1 flex justify-between text-sm text-slate-500 dark:text-slate-400">
                <span>New items</span>
                <span className="font-mono">{money(newItemsTotal)}</span>
              </div>
            )}
            {!returnMode && (
            <div className="mb-1 flex justify-between text-sm text-slate-500 dark:text-slate-400">
              <span>Subtotal</span>
              <span className="font-mono">{money(subtotal)}</span>
            </div>
            )}
            {promoDiscount > 0 && (
              <div className="mb-1 flex justify-between text-sm text-emerald-600 dark:text-emerald-400">
                <span>Promotions</span>
                <span className="font-mono">−{money(promoDiscount)}</span>
              </div>
            )}
            {manualDiscount > 0 && (
              <div className="mb-1 flex justify-between text-sm text-red-500">
                <span>Manual discount</span>
                <span className="font-mono">−{money(manualDiscount)}</span>
              </div>
            )}
            {effectiveDeliveryFee > 0 && (
              <div className="mb-1 flex justify-between text-sm text-slate-500 dark:text-slate-400">
                <span>Delivery</span>
                <span className="font-mono">{money(effectiveDeliveryFee)}</span>
              </div>
            )}
            {freeDelivery && deliveryFee > 0 && (
              <div className="mb-1 flex justify-between text-sm text-emerald-600 dark:text-emerald-400">
                <span>🚚 Free Delivery</span>
                <span className="font-mono line-through">{money(deliveryFee)}</span>
              </div>
            )}
            <div className="mb-1 flex justify-between text-base font-semibold text-slate-900 dark:text-white">
              <span>Total</span>
              <span className="font-mono">{money(grandTotal)}</span>
            </div>
            <div className="mb-3 flex justify-between text-xs text-slate-400">
              <span>{remaining < 0 ? "Change" : "Remaining"}</span>
              <span className={`font-mono ${Math.abs(remaining) < 0.5 ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>{money(Math.abs(remaining))}</span>
            </div>

            {/* Outstanding credit block */}
            {customer && Number(customer.credit_balance) !== 0 && (() => {
              const bal = Number(customer.credit_balance);
              const creditOnThisSale = payments.filter(p => p.method === 'pay_later').reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
              const cashPart = payments.filter(p => p.method !== 'pay_later' && p.method !== 'store_credit').reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
              const storeCreditPart = payments.filter(p => p.method === 'store_credit').reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);

              if (bal < 0) {
                const available = Math.abs(bal);
                const alreadyApplied = storeCreditPart > 0;
                if (alreadyApplied) return null;
                return (
                  <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-800 dark:bg-emerald-900/10">
                    <div className="flex justify-between text-sm">
                      <span className="text-emerald-700 dark:text-emerald-400">Store Credit Available</span>
                      <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">−{money(available)}</span>
                    </div>
                    {grandTotal > 0 && (
                      <div className="mt-1 flex justify-between border-t border-emerald-200 pt-1 text-sm font-semibold dark:border-emerald-800">
                        <span className="text-emerald-700 dark:text-emerald-400">Amount Due</span>
                        <span className="font-mono text-emerald-700 dark:text-emerald-300">{money(Math.max(0, grandTotal - available))}</span>
                      </div>
                    )}
                  </div>
                );
              }

              if (creditOnThisSale > 0) {
                const newBalance = bal + creditOnThisSale;
                return (
                  <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-800 dark:bg-amber-900/10">
                    {cashPart > 0 && (
                      <>
                        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                          <span>Paid — Cash/Card</span>
                          <span className="font-mono">{money(cashPart)}</span>
                        </div>
                        <div className="flex justify-between text-xs text-amber-700 dark:text-amber-400">
                          <span>On Credit</span>
                          <span className="font-mono">{money(creditOnThisSale)}</span>
                        </div>
                      </>
                    )}
                    <div className="mt-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Previous Outstanding</span>
                      <span className="font-mono text-red-600 dark:text-red-400">{money(bal)}</span>
                    </div>
                    <div className="mt-1 flex justify-between border-t border-amber-200 pt-1 text-sm font-semibold dark:border-amber-800">
                      <span className="text-red-700 dark:text-red-400">Total Outstanding</span>
                      <span className="font-mono text-red-600 dark:text-red-400">{money(newBalance)}</span>
                    </div>
                  </div>
                );
              }

              return (
                <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3 dark:border-slate-700 dark:bg-slate-800/30">
                  <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Previous Outstanding</span>
                    <span className="font-mono text-amber-600 dark:text-amber-400">{money(bal)}</span>
                  </div>
                </div>
              );
            })()}

            {error && <div className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">{error}</div>}
            {successOrder && (
              <div className="mb-3 flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400">
                <span>Sale complete — <span className="font-mono">{successOrder.order_number}</span></span>
                <button onClick={() => setReceiptOrderId(successOrder.orderId)}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 active:scale-[0.97]">
                  Receipt
                </button>
              </div>
            )}

            {returnMode ? (
              <>
                {creditReturnEnabled&&<label className="block mb-2 text-xs">Actual return business date<input type="date" value={returnBusinessDate} onChange={e=>setReturnBusinessDate(e.target.value)} className="ml-2 border rounded p-2 dark:bg-slate-900" /></label>}
                {creditReturnEnabled&&<div className="mb-3 rounded border p-3 text-xs" role="status"><p>Credit invoice: exchange or balance reduction only. No cash refund.</p>{creditReturnQuote?<><p>Original debt reduction {money(creditReturnQuote.debt_relief)} · surplus credit {money(creditReturnQuote.paid_credit)} · courier-backed pending {money(creditReturnQuote.pending_courier_credit||0)}</p><p>Debt reduction is not exchange funding. Paid credit applied {money(creditReturnQuote.applied_credit)} · held balance {money(creditReturnQuote.stored_credit)}</p><p>New payment now {money(creditReturnQuote.amount_due)}. Original and replacement remain linked. Courier-backed surplus is not a business receipt until remitted.</p></>:<p>{creditReturnQuoteError||'Checking original payments and return allocation…'}</p>}</div>}
                {netTotal < 0 && !creditReturnEnabled && (
                  <div className="mb-3">
                    <p className="mb-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">Refund method</p>
                    <div className="flex gap-2">
                      {!creditReturnEnabled&&<button onClick={() => setReturnRefundMethod('cash')}
                        className={`flex-1 rounded-lg border-2 px-3 py-2 text-xs font-medium transition ${returnRefundMethod === 'cash' ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-900/20 dark:text-brand-300' : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'}`}>
                        Cash Refund
                      </button>}
                      <button onClick={() => setReturnRefundMethod('store_credit')}
                        className={`flex-1 rounded-lg border-2 px-3 py-2 text-xs font-medium transition ${returnRefundMethod === 'store_credit' ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-900/20 dark:text-brand-300' : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'}`}>
                        Reduce Credit
                      </button>
                    </div>
                  </div>
                )}
                <button onClick={processReturn} disabled={returnProcessing || cart.filter(l => l.isReturn).length === 0||(creditReturnEnabled&&!creditReturnQuote)}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 py-3 text-sm font-semibold text-white shadow-md transition-all hover:shadow-lg active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none">
                  {returnProcessing ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                      Processing...
                    </span>
                  ) : creditReturnEnabled?(cart.some(l=>!l.isReturn)?`Confirm exchange — pay ${money(creditReturnQuote?.amount_due||0)}`:'Confirm credit-balance reduction'):netTotal < 0 ? `Process Return — Refund ${money(Math.abs(netTotal))}` : netTotal > 0 ? `Complete Exchange — Pay ${money(netTotal)}` : 'Process Even Exchange'}
                </button>
              </>
            ) : (
            <div className="flex gap-2">
              <button onClick={()=>setConfirmPayment(true)} disabled={!canCompleteSale}
                className="flex-1 rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 py-3 text-sm font-semibold text-white shadow-md shadow-brand-500/20 transition-all duration-200 hover:shadow-lg hover:shadow-brand-500/30 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none">
                {submitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                    Processing...
                  </span>
                ) : 'Complete sale'}
              </button>
              <button onClick={generateQuotation} disabled={cart.length === 0 || generatingQuote}
                className="rounded-xl border-2 border-teal-500 px-4 py-3 text-sm font-semibold text-teal-600 transition-all hover:bg-teal-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 dark:text-teal-400 dark:hover:bg-teal-950">
                {generatingQuote ? '...' : 'Quote'}
              </button>
            </div>
            )}
          </div>
        </div>
      </div>

      {/* Return order lookup modal */}
      <AnimatePresence>
        {returnModalOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] bg-black/40 backdrop-blur-sm" onClick={() => setReturnModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed left-1/2 top-1/2 z-[201] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Return / Exchange</h2>
                <button onClick={() => setReturnModalOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
                </button>
              </div>

              {!returnOrder ? (
                <>
                  <div className="flex gap-2 mb-3">
                    <input type="text" value={returnSearch} onChange={e => setReturnSearch(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && searchReturnOrders()}
                      placeholder="Search by order number or phone..."
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white" autoFocus />
                    <button onClick={searchReturnOrders} disabled={returnSearching}
                      className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">
                      {returnSearching ? '...' : 'Search'}
                    </button>
                  </div>
                  {returnSearchResults.length > 0 ? (
                    <div className="space-y-2">
                      {returnSearchResults.map(o => (
                        <button key={o.id} onClick={() => selectReturnOrder(o)}
                          className="w-full rounded-xl border border-slate-200 p-3 text-left transition hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:hover:border-brand-600 dark:hover:bg-brand-900/10">
                          <div className="flex justify-between">
                            <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{o.order_number}</span>
                            <span className="font-mono text-sm text-slate-600 dark:text-slate-300">{money(o.grand_total)}</span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {o.customer_name || 'Walk-in'} {o.customer_phone ? `· ${o.customer_phone}` : ''} · {new Date(o.created_at).toLocaleDateString()} · <span className="capitalize">{o.status}</span>
                          </p>
                        </button>
                      ))}
                    </div>
                  ) : returnSearch && !returnSearching ? (
                    <p className="text-sm text-slate-400 text-center py-6">No orders found</p>
                  ) : (
                    <p className="text-sm text-slate-400 text-center py-6">Enter an order number or customer phone to find the order</p>
                  )}
                </>
              ) : (
                <>
                  <div className="mb-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                    <div className="flex justify-between">
                      <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">{returnOrder.order_number}</span>
                      <button onClick={() => { setReturnOrder(null); setReturnItems([]); setReturnSelections([]); }}
                        className="text-xs text-brand-600 hover:text-brand-700 dark:text-brand-400">Change order</button>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {returnOrder.customer_name || 'Walk-in'} · {money(returnOrder.grand_total)} · {new Date(returnOrder.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">Select items to return</h3>
                  <div className="space-y-2 mb-4">
                    {returnItems.map(item => {
                      const sel = returnSelections.find(s => s.order_item_id === item.order_item_id);
                      const isSelected = !!sel;
                      return (
                        <div key={item.order_item_id}
                          className={`rounded-xl border p-3 transition ${item.returnable <= 0 ? 'opacity-40 border-slate-100 dark:border-slate-800' : isSelected ? 'border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-900/20' : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'}`}>
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="text-sm font-medium text-slate-900 dark:text-white">{item.product_name}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">{item.variant_label} · {item.remaining_refund_cents==null?'Owner review required: original discount allocation missing':'Refund remaining: '+money(item.remaining_refund_cents / 100)}</p>
                              <p className="text-xs text-slate-400 mt-0.5">
                                Ordered: {item.quantity} · Returned: {item.already_returned} · Returnable: {item.returnable}
                              </p>
                            </div>
                            {sel && <label>Disposition <select value={sel.restock===false?(sel.disposition||'quarantine'):'stock'} onChange={e=>setReturnSelections(prev=>prev.map(x=>x.order_item_id===sel.order_item_id?{...x,restock:e.target.value==='stock',disposition:e.target.value==='stock'?'saleable':e.target.value}:x))}>
                              <option value="stock">Saleable</option><option value="quarantine">Held in quarantine</option><option value="disposed">Disposed / not held</option></select></label>}
                            {item.returnable > 0 && item.remaining_refund_cents!=null && (
                              <div className="flex items-center gap-2">
                                <input type="number" min="0" max={item.returnable} value={sel?.quantity || 0}
                                  onChange={e => toggleReturnSelection(item, parseInt(e.target.value) || 0)}
                                  className="w-14 rounded-lg border border-slate-300 px-2 py-1 text-center text-sm outline-none focus:border-brand-400 dark:border-slate-600 dark:bg-slate-800 dark:text-white" />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {returnSelections.length > 0 && (
                    <div className="border-t border-slate-200 dark:border-slate-700 pt-3 mb-3">
                      <div className="flex justify-between text-sm font-medium">
                        <span className="text-slate-600 dark:text-slate-300">Return total</span>
                        <span className="font-mono text-red-600 dark:text-red-400">
                          {money(returnSelections.reduce((s, r) => s + r.unit_price * r.quantity, 0))}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button onClick={() => setReturnModalOpen(false)}
                      className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                      Cancel
                    </button>
                    <button onClick={confirmReturnSelections} disabled={returnSelections.length === 0}
                      className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-40">
                      Add to cart as returns
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {scannerOpen && (
        <BarcodeScanner title="Scan product barcode" hint="Point the camera at a product barcode to add it to the cart."
          onDetected={handleScan} onClose={() => setScannerOpen(false)}>
          {scanMessage && (
            <div className={`mt-3 rounded-xl px-3 py-2 text-sm ${scanMessage.type === 'success' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' : 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400'}`}>
              {scanMessage.text}
            </div>
          )}
        </BarcodeScanner>
      )}

      {receiptOrderId && <Receipt pendingPrint={pendingPrint} orderId={receiptOrderId} onClose={() => setReceiptOrderId(null)} />}
      {quotationId && <Quotation quotationId={quotationId} onClose={() => setQuotationId(null)} />}

      {confirmPayment && <div className="fixed inset-0 z-[210] grid place-items-center bg-black/50" role="dialog" aria-modal="true" aria-label="Confirm payment">
        <div className="rounded-xl bg-white p-6 text-slate-900"><h2>Confirm payment · {money(grandTotal)}</h2>
        {payments.map(p=><p key={p.method}>{p.method==='cod'?'Courier COD':p.method}: {money(p.amount)}</p>)}
        {remaining<0 && <p>Change: {money(-remaining)}</p>}
        <button autoFocus onKeyDown={e=>{
          if(e.key==='Enter'){e.preventDefault();if(!e.repeat&&!e.ctrlKey&&!e.metaKey)e.currentTarget.click()}
        }} className="mr-4 rounded bg-brand-600 p-2 text-white" onClick={()=>{setConfirmPayment(false);if(canCompleteSale)completeSale()}}>Confirm sale</button>
        <button onClick={()=>setConfirmPayment(false)}>Back</button></div></div>}
      {/* Keyboard shortcuts help */}
      <AnimatePresence>
        {showShortcuts && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[200] bg-black/40 backdrop-blur-sm" onClick={() => setShowShortcuts(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed left-1/2 top-1/2 z-[201] w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Keyboard Shortcuts</h2>
                <button onClick={() => setShowShortcuts(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
                </button>
              </div>
              <div className="space-y-2">
                {[
                  ['F1', 'Show / hide this help'],
                  ['F2', 'Cancel bill (outside editors; confirmation required)'],
                  ['F3', 'Cash drawer (requires configured hardware)'],
                  ['F4', 'Open barcode scanner'],
                  ['Esc', 'Close modal / dismiss'],
                  ['Ctrl + Enter', 'Review payment; Enter on Confirm sale completes it'],
                  ['Ctrl + K', 'Focus product search'],
                  ['Delete', 'Remove selected line outside an editor'], ['F7', 'Hold current bill or resume when empty'], ['F8', 'Open returns'], ['F9 … Enter', 'Scanner prefix and suffix for protected entry while editing'],
                  ['?', 'Show / hide this help'],
                ].map(([key, desc]) => (
                  <div key={key} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800">
                    <span className="text-sm text-slate-600 dark:text-slate-300">{desc}</span>
                    <kbd className="rounded-md border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200">{key}</kbd>
                  </div>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}

function PaymentIcon({ type, selected }) {
  const cls = `h-5 w-5 transition-colors ${selected ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400 dark:text-slate-500'}`;
  switch (type) {
    case 'banknote':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <circle cx="12" cy="12" r="2" />
          <path d="M6 12h.01M18 12h.01" />
        </svg>
      );
    case 'credit-card':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20" />
        </svg>
      );
    case 'landmark':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 22h18M6 18v-4M10 18v-4M14 18v-4M18 18v-4M2 10l10-7 10 7" />
        </svg>
      );
    case 'gift':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="8" width="18" height="4" rx="1" />
          <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
          <path d="M7.5 8a2.5 2.5 0 0 1 0-5C9 3 12 8 12 8M16.5 8a2.5 2.5 0 0 0 0-5C15 3 12 8 12 8" />
        </svg>
      );
    default:
      return null;
  }
}

function ScanIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
      <line x1="7" y1="12" x2="17" y2="12" />
    </svg>
  );
}
