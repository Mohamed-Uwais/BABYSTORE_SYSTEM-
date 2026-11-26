const router=require('express').Router(),db=require('../config/db'),ops=require('../models/inventoryOperations');
const action=fn=>async(req,res)=>{try{res.json({data:await fn(req)});}catch(e){res.status(400).json({message:e.message});}};
router.post('/:id/obligation-adjustment',action(r=>ops.supplierCredit(r.params.id,r.body,r.user.id,r.get('Idempotency-Key'))));
router.post('/:id/late-cost',action(r=>ops.lateCost(r.params.id,r.body,r.user.id,r.get('Idempotency-Key'))));
router.get('/supplier-balances',action(async()=>{
 const [orders]=await db.query(`SELECT o.id,o.po_number,o.supplier_id,s.name supplier,o.finance_tracked,o.status,
 (SELECT SUM(quantity*unit_cost_price) FROM purchase_order_items i WHERE i.purchase_order_id=o.id) merchandise,
 (SELECT COUNT(*) FROM purchase_order_items i WHERE i.purchase_order_id=o.id AND unit_cost_price IS NULL) unknown_costs,
 o.transport_charge,
 (SELECT COALESCE(SUM(amount),0) FROM purchase_obligation_adjustments a WHERE a.purchase_order_id=o.id) adjustments,
 (SELECT COALESCE(SUM(p.amount),0) FROM purchase_payments p LEFT JOIN purchase_payment_reversals r ON r.payment_id=p.id WHERE p.purchase_order_id=o.id AND p.charge_id IS NULL AND r.payment_id IS NULL) paid
 FROM purchase_orders o JOIN suppliers s ON s.id=o.supplier_id ORDER BY o.id DESC`);
 const [charges]=await db.query(`SELECT c.id,c.purchase_order_id,c.payee,c.description,c.amount,(SELECT COALESCE(SUM(p.amount),0) FROM purchase_payments p LEFT JOIN purchase_payment_reversals r ON r.payment_id=p.id WHERE p.charge_id=c.id AND r.payment_id IS NULL) paid FROM purchase_receipt_charges c ORDER BY c.id DESC`);
 return {orders:orders.map(o=>({...o,balance:!o.finance_tracked||Number(o.unknown_costs)||['placed','cancelled'].includes(o.status)?null:Math.round((Number(o.merchandise)+Number(o.transport_charge)+Number(o.adjustments)-Number(o.paid))*100)/100})),third_party_charges:charges.map(c=>({...c,balance:Math.round((Number(c.amount)-Number(c.paid))*100)/100})),limitation:'Historical untracked obligations/payment history remain unknown. Negative balances are supplier credit, not cash receipts.'};
}));
router.get('/cost-comparison',action(async()=>{
 const [rows]=await db.query(`SELECT i.id,i.variant_id,v.sku,o.po_number,o.supplier_id,s.name supplier,i.unit_cost_price,i.landed_unit_cost,i.quantity,o.invoice_date,o.created_at FROM purchase_order_items i JOIN purchase_orders o ON o.id=i.purchase_order_id JOIN suppliers s ON s.id=o.supplier_id JOIN product_variants v ON v.id=i.variant_id WHERE o.status NOT IN ('placed','cancelled') ORDER BY v.sku,o.created_at DESC,o.id DESC`);
 return {rows,note:'Original confirmed invoice costs; late adjustments listed on each PO, not silently substituted into comparisons. Missing costs are unknown.'};
}));
module.exports=router;
