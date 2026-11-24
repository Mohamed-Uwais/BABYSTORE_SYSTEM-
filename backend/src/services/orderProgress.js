const sequence=type=>type==='pickup'?['placed','confirmed','processing','packed','collected']:['placed','confirmed','processing','packed','shipped','delivered'];
function fulfilment(order){return order.fulfilment_status||(['pending','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled'].includes(order.status)?({pending:'placed',out_for_delivery:'shipped'}[order.status]||order.status):'review_required');}
async function decorate(db,orders){for(const order of orders){
 const id=order.order_id||order.id;const [[base]]=await db.query('SELECT status,fulfilment_status,fulfillment_type,channel FROM orders WHERE id=?',[id]);if(!base)continue;
 order.fulfilment_status=fulfilment(base);const steps=sequence(base.fulfillment_type),index=steps.indexOf(order.fulfilment_status);order.next_action=index>=0?steps[index+1]||null:null;order.fulfilment_steps=steps;
 const [payments]=await db.query('SELECT payment_method,amount FROM order_payments WHERE order_id=?',[id]);
 const credit=payments.filter(p=>p.payment_method==='pay_later').reduce((s,p)=>s+Number(p.amount),0);
 const [[receipts]]=await db.query('SELECT COALESCE(SUM(amount),0) n FROM credit_receipts r WHERE order_id=? AND NOT EXISTS(SELECT 1 FROM credit_receipt_reversals v WHERE v.receipt_id=r.id)',[id]);
 order.payment_status=base.status==='cancelled'?'cancelled':payments.some(p=>p.payment_method==='cod')?(base.fulfillment_type==='courier_delivery'?'awaiting_courier_collection':'awaiting_collection'):base.channel==='website'&&payments.some(p=>p.payment_method==='bank_transfer')?'verification_required':credit>0?(Number(receipts.n)>=credit?'paid':Number(receipts.n)>0?'partially_paid':'unpaid_credit'):payments.length?'paid':'unknown';
 if(base.status==='refunded')order.payment_status='refunded';
 const [[settlement]]=await db.query(`SELECT (SELECT SUM(l.credit_delta) FROM customer_ledger l JOIN customers c ON c.id=l.customer_id WHERE l.reference_type='order' AND l.reference_id=o.id AND l.entry_type='credit_issued' AND c.phone=UPPER(cr.code)) entitlement,
 (SELECT COALESCE(SUM(l.amount+l.courier_fee+l.other_deduction),0) FROM courier_remittance_lines l WHERE l.delivery_id=d.id AND NOT EXISTS(SELECT 1 FROM courier_remittance_reversals v WHERE v.remittance_id=l.remittance_id)) allocated FROM orders o JOIN order_deliveries d ON d.order_id=o.id JOIN couriers cr ON cr.id=d.courier_id WHERE o.id=? LIMIT 1`,[id]);
 order.settlement_status=!settlement?'not_applicable':settlement.entitlement==null?'reconciliation_required':Number(settlement.allocated)>=Number(settlement.entitlement)?'settled':Number(settlement.allocated)>0?'partially_settled':'unsettled';
 const [events]=await db.query('SELECT e.id,e.previous_status,e.status,e.reason,e.correction,e.created_at,u.full_name staff FROM fulfilment_events e LEFT JOIN users u ON u.id=e.staff_id WHERE e.order_id=? ORDER BY e.id',[id]);order.fulfilment_timeline=events;
 }return orders;}
async function transition(db,id,status,user,{reason,correction=false}={}){
 const c=await db.getConnection();try{await c.beginTransaction();const [[order]]=await c.query('SELECT * FROM orders WHERE id=? FOR UPDATE',[id]);if(!order)throw Error('Order not found');const current=fulfilment(order),steps=sequence(order.fulfillment_type);
 if(current===status){await c.commit();return;}
 if(current==='placed'&&['confirmed','cancelled'].includes(status)){await c.commit();return status==='confirmed'?require('../models/orderModel').acceptOrder(id,user.id):require('../models/orderModel').rejectOrder(id,user.id,reason);}
 if(!steps.includes(status))throw Error('Unsupported fulfilment action for this order');
 if(correction){if(!['owner','admin'].includes(user.role)||typeof reason!=='string'||!reason.trim()||reason.length>500)throw Error('Owner/admin correction requires an audit reason');if(status==='placed'||current==='placed')throw Error('Use acceptance/rejection to change reserved stock');}
 else if(steps[steps.indexOf(current)+1]!==status||current==='review_required')throw Error('Complete the next fulfilment step first; legacy states require an audited correction');
 await c.query('UPDATE orders SET fulfilment_status=? WHERE id=?',[status,id]);
 await c.query('INSERT INTO fulfilment_events(order_id,previous_status,status,staff_id,reason,correction) VALUES(?,?,?,?,?,?)',[id,current,status,user.id,reason||null,!!correction]);
 await c.commit();}catch(e){await c.rollback();throw e;}finally{c.release();}
}
module.exports={decorate,transition,fulfilment,sequence};
