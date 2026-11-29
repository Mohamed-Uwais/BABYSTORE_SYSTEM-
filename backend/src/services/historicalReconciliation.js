// Holds retain original financial facts. No release/repair shortcut is provided.
const crypto=require('node:crypto');
const OP='historical_financial_hold';
const stable=v=>v instanceof Date?v.toISOString():Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const hash=v=>crypto.createHash('sha256').update(JSON.stringify(stable(v))).digest('hex');
const parse=v=>typeof v==='string'?JSON.parse(v):v;
async function snapshot(db,id){
 const [[order]]=await db.query('SELECT id,order_number,customer_id,status,subtotal,discount_total,delivery_fee,grand_total,fulfillment_type,CAST(created_at AS CHAR) created_at,CAST(updated_at AS CHAR) updated_at FROM orders WHERE id=?',[id]);
 if(!order)throw Error('Historical order missing');
 const [payments]=await db.query('SELECT id,order_id,payment_method,amount,reference_note,CAST(paid_at AS CHAR) paid_at FROM order_payments WHERE order_id=? ORDER BY id',[id]);
 const [ledger]=await db.query("SELECT id,customer_id,entry_type,points_delta,credit_delta,reference_type,reference_id,notes,created_by,CAST(created_at AS CHAR) created_at FROM customer_ledger WHERE reference_type='order' AND reference_id=? ORDER BY id",[id]);
 const [items]=await db.query('SELECT id,variant_id,quantity,unit_price,discount_amount,line_total,cost_price_snapshot,fifo_cost_total,refund_paid_amount FROM order_items WHERE order_id=? ORDER BY id',[id]);
 const [returns]=await db.query('SELECT id,order_item_id,quantity,refund_amount,fifo_cost_total,restock,CAST(created_at AS CHAR) created_at FROM order_returns WHERE order_id=? ORDER BY id',[id]);
 const [fifo_allocations]=await db.query('SELECT a.order_item_id,a.batch_id,a.quantity,a.unit_cost,a.returned_qty FROM sale_batch_allocations a JOIN order_items i ON i.id=a.order_item_id WHERE i.order_id=? ORDER BY a.order_item_id,a.batch_id',[id]);
 const accountIds=[...new Set([order.customer_id,...ledger.map(l=>l.customer_id)].filter(Boolean))];
 const [accounts]=accountIds.length?await db.query('SELECT id,credit_balance,loyalty_points_balance FROM customers WHERE id IN (?) ORDER BY id',[accountIds]):[[]];
 return {order,payments,ledger,items,returns,accounts,fifo_allocations};
}
async function holds(db){const [rows]=await db.query('SELECT id,request_hash,reason,staff_id,created_at,evidence FROM inventory_operations WHERE operation=? ORDER BY id',[OP]);return rows.map(r=>{const evidence=parse(r.evidence);if(evidence?.version!==1||evidence.state!=='unresolved'||!Number.isSafeInteger(evidence.order_id)||!Array.isArray(evidence.account_ids)||evidence.account_ids.some(id=>!Number.isSafeInteger(id)||id<=0)||hash(evidence)!==r.request_hash)throw Object.assign(Error('Historical hold evidence is invalid; financial actions are unavailable pending owner review'),{status:503});return {...r,evidence};});}
function scope(rows){return {orders:new Set(rows.map(r=>Number(r.evidence.order_id))),accounts:new Set(rows.flatMap(r=>r.evidence.account_ids).map(Number))};}
function failure(){return Object.assign(Error('Historical financial reconciliation hold: original amounts are unresolved. No balance, payment, return or credit mutation is permitted for this order/account.'),{status:409,code:'HISTORICAL_FINANCIAL_HOLD'});}
async function assertClear(db,{orderIds=[],customerIds=[]}={}){
 const ids=values=>values.filter(v=>v!==undefined&&v!==null&&v!==''&&v!==0).map(v=>{if(!['string','number'].includes(typeof v)||!/^\d+$/.test(String(v))||!Number.isSafeInteger(Number(v))||Number(v)<=0)throw Object.assign(Error('Invalid financial record identifier'),{status:400});return Number(v)});
 orderIds=ids(orderIds);customerIds=ids(customerIds);
 const all=await holds(db);if(!all.length)return;const s=scope(all);
 if(orderIds.filter(Boolean).length){const [orders]=await db.query("SELECT customer_id FROM orders WHERE id IN (?) UNION SELECT customer_id FROM customer_ledger WHERE reference_type='order' AND reference_id IN (?)",[orderIds.filter(Boolean),orderIds.filter(Boolean)]);customerIds=[...customerIds,...orders.map(o=>o.customer_id)];}
 if(orderIds.some(id=>s.orders.has(Number(id)))||customerIds.some(id=>s.accounts.has(Number(id))))throw failure();
}
async function assertCourier(db,code){const [accounts]=await db.query('SELECT c.id FROM customers c JOIN couriers cr ON UPPER(cr.code)=c.phone WHERE LOWER(cr.code)=LOWER(?)',[code]);await assertClear(db,{customerIds:accounts.map(a=>a.id)});}
async function affected(db,rows){const s=scope(rows);if(!rows.length)return rows;const ids=[...s.accounts];const [orders]=await db.query("SELECT DISTINCT o.id,o.order_number FROM orders o WHERE o.customer_id IN (?) OR EXISTS(SELECT 1 FROM customer_ledger l WHERE l.reference_type='order' AND l.reference_id=o.id AND l.customer_id IN (?))",[ids.length?ids:[0],ids.length?ids:[0]]);return [...rows,...orders.filter(o=>!s.orders.has(Number(o.id))).map(o=>({id:rows[0].id,evidence:{order_id:o.id,order_number:o.order_number,account_ids:ids}}))];}
async function verify(db){
 const [classifications]=await db.query("SELECT request_hash,evidence FROM inventory_operations WHERE operation='historical_credit_classification'");
 for(const r of classifications){const e=parse(r.evidence);if(e.version!==1||e.state!=='classified'||e.legacy_meaning!=='pay_later'||hash(e)!==r.request_hash||hash(e.original)!==e.snapshot_hash)throw Error('Historical classification audit invalid');
 for(const original of e.original.payments.filter(p=>p.payment_method==='store_credit')){const [[current]]=await db.query('SELECT id,order_id,payment_method,amount,reference_note,CAST(paid_at AS CHAR) paid_at FROM order_payments WHERE id=?',[original.id]);if(hash(current)!==hash({...original,payment_method:'pay_later'}))throw Error('Historical classified payment changed; original evidence must be reviewed');}}
 const rows=await holds(db);for(const r of rows){const e=r.evidence;
 if(e.version!==1||e.state!=='unresolved'||!e.reason||hash(e)!==r.request_hash||hash(e.original)!==e.snapshot_hash||Number(e.order_id)!==Number(e.original?.order?.id))throw Error('Historical hold evidence is invalid');
 const accounts=[...new Set([e.original.order.customer_id,...e.original.ledger.map(l=>l.customer_id)].filter(Boolean).map(Number))].sort((a,b)=>a-b);
 if(JSON.stringify(accounts)!==JSON.stringify(e.account_ids))throw Error('Historical hold account scope changed');
 if(hash(await snapshot(db,e.order_id))!==e.snapshot_hash)throw Error('Held original evidence changed; owner reconciliation required for order '+e.order_id);
 }return rows;
}
async function decorate(db,rows,kind='order'){const all=await holds(db),s=scope(kind==='customer'?all:await affected(db,all));for(const r of rows.filter(Boolean)){const active=kind==='customer'?s.accounts.has(Number(r.id||r.customer_id)):s.orders.has(Number(r.id||r.order_id));if(active){r.financial_reconciliation={state:'unresolved',message:'Historical financial evidence on hold; recorded values are preserved, not an approved collectible balance.'};if(kind==='customer'){r.recorded_credit_balance=r.credit_balance;r.credit_balance=null;r.total_spent=null;}else if('customer_credit_balance'in r){r.recorded_customer_credit_balance=r.customer_credit_balance;r.customer_credit_balance=null;}}}return rows;}
function filterFacts(events,rows){const held=new Map(rows.map(r=>[r.evidence.order_number,r]));return events.map(e=>held.has(e.order_number)?{key:e.key,date:e.date,order_number:e.order_number,source:'Historical financial reconciliation hold',needs_reconciliation:true,cash_unknown:e.cash_unknown,method:e.method,account:e.account,business_received:e.business_received||0,unapplied_change:e.business_received||0,fifo_cost:null,hold_id:held.get(e.order_number).id}:e);}
module.exports={OP,hash,parse,snapshot,holds,scope,assertClear,assertCourier,affected,verify,decorate,filterFacts,failure};
