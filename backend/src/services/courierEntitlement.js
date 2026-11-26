// Caller holds the order lock. Establish a new evidenced website obligation, never
// backfill a historical settled flag or invent a business receipt.
module.exports=async(db,orderId,staff)=>{
 const [[o]]=await db.query('SELECT * FROM orders WHERE id=?',[orderId]);
 if(!o||o.channel!=='website'||['pending','cancelled'].includes(o.status))return;
 const [[d]]=await db.query('SELECT c.* FROM order_deliveries d JOIN couriers c ON c.id=d.courier_id WHERE d.order_id=?',[orderId]);
 if(!d)return;
 const [[cod]]=await db.query("SELECT COUNT(*) n FROM order_payments WHERE order_id=? AND payment_method='cod'",[orderId]);if(!cod.n)return;
 const [[prior]]=await db.query("SELECT COUNT(*) n FROM customer_ledger l JOIN customers c ON c.id=l.customer_id WHERE l.reference_type='order' AND l.reference_id=? AND l.entry_type='credit_issued' AND c.customer_type='courier'",[orderId]);if(prior.n)return;
 const [[evidence]]=await db.query('SELECT COUNT(*) n,SUM(product_snapshot IS NOT NULL AND refund_paid_amount IS NOT NULL AND fifo_cost_total IS NOT NULL) evidenced FROM order_items WHERE order_id=?',[orderId]);
 if(!evidence.n||Number(evidence.evidenced)!==Number(evidence.n))return; // Explicit historical reconciliation remains required.
 const [[paid]]=await db.query('SELECT COUNT(*) n FROM website_collections WHERE order_id=?',[orderId]);if(paid.n)throw Error('Business receipt history exists; reconcile it before assigning courier COD');
 const [[returned]]=await db.query('SELECT COUNT(*) n FROM order_returns WHERE order_id=?',[orderId]);if(returned.n)throw Error('Existing return history requires courier entitlement reconciliation');
 await db.query('SELECT id FROM couriers WHERE id=? FOR UPDATE',[d.id]);
 const [[existing]]=await db.query('SELECT id,customer_type FROM customers WHERE phone=? FOR UPDATE',[d.code.toUpperCase()]);if(existing&&existing.customer_type!=='courier')throw Error('Courier account identity conflicts with an existing customer');
 let customer=existing?.id;if(!customer){const [r]=await db.query("INSERT INTO customers(full_name,phone,customer_type,loyalty_tier) VALUES(?,?,'courier','none')",[d.name,d.code.toUpperCase()]);customer=r.insertId;}
 const amount=Math.max(0,Math.round((Number(o.grand_total)-Number(o.delivery_fee))*100)/100);
 if(amount)await require('../models/customerModel').addLedgerEntry(db,{customer_id:customer,entry_type:'credit_issued',credit_delta:amount,reference_type:'order',reference_id:orderId,notes:'Accepted website COD merchandise entitlement; not business cash receipt',created_by:staff});
};
