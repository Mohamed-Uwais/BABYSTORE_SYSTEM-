import { renderToStaticMarkup } from 'react-dom/server';
import { barcodeSvg, barcodeDots, DOTS_PER_MM } from './barcode.js';

const PRINT_HEAD_MM = 76;
const FONTS = { courier: "'Courier New',Courier,monospace", consolas: 'Consolas,monospace', arial: 'Arial,sans-serif', verdana: 'Verdana,sans-serif' };
const WEIGHTS = { normal: 400, bold: 700, extrabold: 800 };
const PAYMENT_LABELS = { cash: 'Cash', card: 'Card', bank_transfer: 'Bank Transfer', store_credit: 'Store Credit', pay_later: 'Credit (Pay Later)', online_gateway: 'Online', cod: 'Cash on Delivery' };
export const receiptWidth = s => Math.min(s.paperWidth, PRINT_HEAD_MM);

const cents = v => Math.round(Number(v || 0) * 100);

// Everything is derived from the figures stored on the bill, never from today's catalogue prices.
export function lineFigures(item) {
  const gross = Math.round(cents(item.unit_price) * Number(item.quantity));
  const discount = cents(item.discount_amount);
  return { gross: gross / 100, discount: discount / 100, amount: (gross - discount) / 100 };
}

function ReceiptDocument({ order, settings, profile: s, copy, logo }) {
  const cur = settings?.currency_symbol || 'Rs.';
  const money = n => `${cur}${Number(n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const figure = n => Number(n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const date = new Date(order.created_at).toLocaleString('en-LK', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const address = [settings?.address_line1, settings?.address_line2, settings?.city].filter(Boolean);

  const lines = order.items.map(item => ({ item, ...lineFigures(item) }));
  const gross = lines.reduce((sum, l) => sum + cents(l.gross), 0);
  const totalDiscount = Math.max(0, gross + cents(order.delivery_fee) - cents(order.grand_total)) / 100;
  const cash = order.payments.filter(p => p.payment_method === 'cash');
  const tendered = cash.reduce((sum, p) => sum + Number(p.amount), 0);
  const change = order.payments.length === 1 ? Math.max(0, tendered - Number(order.grand_total)) : 0;
  // The bill stores no balance snapshot, so this is the customer's balance at print time.
  const balance = Number(order.customer_credit_balance || 0);
  const creditOnSale = order.payments.filter(p => p.payment_method === 'pay_later').reduce((sum, p) => sum + Number(p.amount), 0);

  const contentDots = Math.floor((receiptWidth(s) - s.marginLeft - s.marginRight) * DOTS_PER_MM);
  let barcode = null;
  if (s.barcode.enabled) {
    const needed = barcodeDots(order.order_number, 'CODE128', s.barcode.barDots);
    barcode = needed <= contentDots
      ? <div className="barcode">
        <div style={{ marginLeft: `${Math.floor((contentDots - needed) / 2) / DOTS_PER_MM}mm`, lineHeight: 0 }}
          dangerouslySetInnerHTML={{ __html: barcodeSvg(order.order_number, { barDots: s.barcode.barDots, heightMm: s.barcode.height }) }} />
        {s.barcode.showNumber && <div className="center">{order.order_number}</div>}
      </div>
      : <p className="center">Bill barcode too wide for this paper: {order.order_number}</p>;
  }

  const Row = ({ label, children, className = '' }) => <div className={`row ${className}`}><span>{label}</span><span>{children}</span></div>;

  return <>
    {copy && <p className="center title">** COPY **</p>}
    {s.barcode.position === 'top' && barcode}
    {s.show.logo && logo && <img className="logo" src={logo} alt="" />}
    {s.show.shop && <div className="center">
      <p className="title">{settings?.store_name || 'LITTORA'}</p>
      {address.length > 0 && <p>{address.join(', ')}</p>}
      {settings?.phone && <p>Tel: {settings.phone}</p>}
      {settings?.email && <p>{settings.email}</p>}
      {settings?.tax_id && <p>Tax ID: {settings.tax_id}</p>}
    </div>}
    <hr />
    {s.show.billNo && <Row label="Bill">{order.order_number}</Row>}
    <Row label="Date">{date}</Row>
    {s.show.cashier && order.cashier_name && <Row label="Cashier">{order.cashier_name}</Row>}
    {s.show.customer && order.customer_name && <Row label="Customer">{order.customer_name}</Row>}
    {s.show.customer && order.customer_phone && <Row label="Phone">{order.customer_phone}</Row>}
    <hr />
    <div className="cols head"><span>Qty x Price</span><span>{s.show.discount ? 'Discount' : ''}</span><span>Amount</span></div>
    <hr />
    {lines.map(({ item, gross: lineGross, discount, amount }) => <div className="item" key={item.id}>
      <p className="item-name">{item.product_name} {item.variant_label}</p>
      <div className="cols">
        <span>{item.quantity} x {figure(item.unit_price)}</span>
        <span>{s.show.discount && discount > 0 ? `-${figure(discount)}` : s.show.discount ? '-' : ''}</span>
        <span>{figure(s.show.discount ? amount : lineGross)}</span>
      </div>
    </div>)}
    <hr />
    <Row label="Subtotal">{money(gross / 100)}</Row>
    {totalDiscount > 0 && <Row label="Discount">-{money(totalDiscount)}</Row>}
    {Number(order.delivery_fee) > 0 && <Row label="Delivery">{money(order.delivery_fee)}</Row>}
    <Row label="TOTAL" className="total">{money(order.grand_total)}</Row>
    {s.show.savings && totalDiscount > 0 && <p className="center">You saved {money(totalDiscount)}</p>}
    <hr />
    {s.show.payments && <>
      {order.payments.map((p, i) => <Row key={i} label={PAYMENT_LABELS[p.payment_method] || p.payment_method}>{money(p.amount)}</Row>)}
      {change > 0 && <Row label="Change">{money(change)}</Row>}
    </>}
    {(balance > 0 || creditOnSale > 0) && <>
      <hr />
      {balance - creditOnSale > 0 && <Row label="Previous Balance">{money(balance - creditOnSale)}</Row>}
      {creditOnSale > 0 && <Row label="This Sale (Credit)">{money(creditOnSale)}</Row>}
      <Row label="TOTAL OUTSTANDING" className="total">{money(balance)}</Row>
      {copy && <p>Balance as at time of this print.</p>}
    </>}
    {balance < 0 && creditOnSale === 0 && <><hr /><Row label="Store Credit Available">{money(-balance)}</Row></>}
    {s.show.loyalty && (order.loyalty?.earned > 0 || order.loyalty?.redeemed > 0) && <>
      <hr />
      {order.loyalty.earned > 0 && <Row label="Points earned">{order.loyalty.earned}</Row>}
      {order.loyalty.redeemed > 0 && <Row label="Points redeemed">{order.loyalty.redeemed}</Row>}
    </>}
    {s.show.footer && settings?.receipt_footer && <><hr /><p className="center">{settings.receipt_footer}</p></>}
    {s.barcode.position === 'bottom' && barcode}
  </>;
}

export function buildReceiptHTML(order, settings, profile, { copy = false, logo = settings?.logo_url } = {}) {
  const s = profile;
  const width = receiptWidth(s);
  const body = renderToStaticMarkup(<ReceiptDocument order={order} settings={settings} profile={s} copy={copy} logo={logo} />);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Receipt</title><style>
@page{size:${width}mm auto;margin:0}
*{margin:0;padding:0;box-sizing:border-box}
body{width:${width}mm;padding:${s.marginTop}mm ${s.marginRight}mm ${s.marginBottom}mm ${s.marginLeft}mm;font-family:${FONTS[s.fontFamily]};font-size:${s.baseFont}px;font-weight:${WEIGHTS[s.weight]};line-height:1.35;color:#000;background:#fff;overflow-wrap:anywhere}
hr{border:0;border-top:1px dashed #000;margin:3px 0}
.center{text-align:center}
.title,.total{font-size:1.2em;font-weight:${Math.max(700, WEIGHTS[s.weight])}}
.row{display:flex;justify-content:space-between;gap:6px}
.row>span:last-child{text-align:right}
.cols{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) minmax(0,1.1fr);gap:4px}
.cols>span:nth-child(2){text-align:right}
.cols>span:nth-child(3){text-align:right}
.head{font-weight:${Math.max(700, WEIGHTS[s.weight])}}
.item{margin-bottom:3px;break-inside:avoid}
.item-name{font-size:${s.itemFont}px}
.logo{display:block;margin:0 auto 4px;max-width:60%;max-height:16mm;filter:grayscale(100%)}
.barcode{margin:4px 0}
</style></head><body>${body}</body></html>`;
}
