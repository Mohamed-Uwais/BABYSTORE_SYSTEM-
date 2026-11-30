const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
router.use(require('../utils/financialVisibility').hideCosts);
const owner=require('../middleware/authMiddleware').restrictTo('owner'),controls=require('../models/stockControls'),ops=require('../models/inventoryOperations');
const action=fn=>async(req,res)=>{try{res.json({data:await fn(req)});}catch(e){res.status(400).json({message:e.message});}};
router.get('/opening',owner,action(()=>require('../models/inventoryCutover').overview()));
router.post('/opening/activate',owner,action(r=>require('../models/inventoryCutover').activate(r.body,r.user.id,r.get('Idempotency-Key'))));
router.post('/opening/entry',owner,action(r=>require('../models/inventoryCutover').enter(r.body,r.user.id,r.get('Idempotency-Key'))));
router.post('/opening/pause',owner,action(r=>require('../models/inventoryCutover').pause(r.body,r.user.id,r.get('Idempotency-Key'))));
router.post('/opening/resume',owner,action(r=>require('../models/inventoryCutover').resume(r.body,r.user.id,r.get('Idempotency-Key'))));
router.get('/submissions/:key',owner,action(async r=>{const [[found]]=await require('../config/db').query('SELECT id FROM inventory_operations WHERE request_key=? AND staff_id=? UNION ALL SELECT id FROM website_collections WHERE request_key=? AND staff_id=?',[r.params.key,r.user.id,r.params.key,r.user.id]);return {completed:!!found};}));
router.get('/performance',owner,action(async r=>{const u=require('../utils/cashReconciliation');u.date(r.query.from);u.date(r.query.to);if(r.query.from>r.query.to)throw Error('Invalid date range');const [rows]=await require('../config/db').query(`SELECT i.variant_id,SUM(i.quantity) units_sold,
 SUM(COALESCE((SELECT SUM(r.quantity) FROM order_returns r WHERE r.order_item_id=i.id),0)) returned_units,
 IF(COUNT(*)=COUNT(i.refund_paid_amount),SUM(i.refund_paid_amount)-SUM(COALESCE((SELECT SUM(r.refund_amount) FROM order_returns r WHERE r.order_item_id=i.id),0)),NULL) net_merchandise,
 IF(COUNT(*)=COUNT(i.fifo_cost_total),SUM(i.fifo_cost_total)-SUM(COALESCE((SELECT SUM(r.fifo_cost_total) FROM order_returns r WHERE r.order_item_id=i.id AND r.restock=1),0)),NULL) fifo_cost
 FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.status NOT IN ('pending','cancelled') AND DATE(CONVERT_TZ(o.created_at,@@session.time_zone,'+05:30')) BETWEEN ? AND ? GROUP BY i.variant_id`,[r.query.from,r.query.to]);return {basis:'Bills placed in selected Asia/Colombo dates, less all linked returns to date; transaction-based, not collected profit. Missing paid/FIFO evidence remains unknown.',rows:rows.map(x=>({...x,margin:x.fifo_cost==null||x.net_merchandise==null?null:Number(x.net_merchandise)-Number(x.fifo_cost)}))};}));
router.get('/controls',action(async r=>{const data=await controls.overview();if(!require('../middleware/salesScope').unrestricted(r.user))data.history=data.history.map(({evidence,...h})=>h);return data;}));
router.get('/return-lots',owner,action(()=>require('../models/returnControls').list()));
router.post('/return-disposition',owner,action(r=>require('../models/returnControls').disposition(r.body,r.user.id,r.get('Idempotency-Key'))));
router.post('/unlinked-return',owner,action(r=>require('../models/returnControls').unlinked(r.body,r.user.id,r.get('Idempotency-Key'))));
router.post('/unlinked-return-reversal',owner,action(r=>require('../models/returnControls').reversePayout(r.body,r.user.id,r.get('Idempotency-Key'))));
router.post('/batch-metadata',owner,action(r=>ops.run('batch_metadata',r.body,r.user.id,r.get('Idempotency-Key'),async(db,op)=>{const id=ops.integer(r.body.batch_id,'batch',1);if(r.body.expires_on)require('../utils/cashReconciliation').date(r.body.expires_on);if(r.body.batch_reference!=null&&(typeof r.body.batch_reference!=='string'||r.body.batch_reference.length>100))throw Error('Batch reference must be at most 100 characters');await require('../services/inventoryBoundary').assertBatch(db,id);const [[identity]]=await db.query('SELECT variant_id FROM stock_batches WHERE id=?',[id]);if(!identity)throw Error('Unknown batch');await db.query('SELECT id FROM product_variants WHERE id=? FOR UPDATE',[identity.variant_id]);const [[b]]=await db.query("SELECT *,DATE_FORMAT(expires_on,'%Y-%m-%d') expiry FROM stock_batches WHERE id=? FOR UPDATE",[id]);if((b.batch_reference||'')!==(r.body.expected_reference||'')||(b.expiry||'')!==(r.body.expected_expiry||''))throw Error('Batch metadata changed; reload before saving');await db.query('UPDATE stock_batches SET batch_reference=?,expires_on=? WHERE id=?',[r.body.batch_reference||null,r.body.expires_on||null,id]);return {operation_id:op,batch_id:id,previous:{batch_reference:b.batch_reference,expires_on:b.expiry},batch_reference:r.body.batch_reference||null,expires_on:r.body.expires_on||null};})));
router.post('/batch-hold',owner,action(r=>ops.run('stock_hold',r.body,r.user.id,r.get('Idempotency-Key'),async(db,op)=>{const id=ops.integer(r.body.batch_id,'batch',1),quantity=ops.integer(r.body.quantity,'quantity',1);await require('../services/inventoryBoundary').assertBatch(db,id);const [[i]]=await db.query('SELECT variant_id FROM stock_batches WHERE id=?',[id]);if(!i)throw Error('Unknown batch');const [[v]]=await db.query('SELECT current_stock FROM product_variants WHERE id=? FOR UPDATE',[i.variant_id]);const [[b]]=await db.query('SELECT * FROM stock_batches WHERE id=? FOR UPDATE',[id]);if(quantity>Number(b.quantity_remaining)||Number(v.current_stock)-quantity<await require('../services/stockReservations').reserved(db,i.variant_id))throw Error('Resolve reservations or reload remaining batch quantity before holding stock');await require('../services/batchLocations').consume(db,b,quantity);await db.query('UPDATE stock_batches SET quantity_remaining=quantity_remaining-? WHERE id=?',[quantity,id]);await db.query('UPDATE product_variants SET current_stock=current_stock-? WHERE id=?',[quantity,i.variant_id]);const [lot]=await db.query('INSERT INTO return_inventory_lots(variant_id,batch_id,quantity,quantity_remaining,unit_cost) VALUES(?,?,?,?,?)',[i.variant_id,id,quantity,quantity,b.unit_cost]);await db.query("INSERT INTO stock_movements(variant_id,change_qty,reason,reference_type,reference_id,created_by) VALUES(?,?,'manual_adjustment','stock_hold',?,?)",[i.variant_id,-quantity,op,r.user.id]);return {operation_id:op,lot_id:lot.insertId,batch_id:id,quantity,unit_cost:b.unit_cost,note:'Physical custody unchanged; quantity moved from saleable pool to quarantine. No cash or stock expense until actual disposition.'};})));
router.post('/cost-evidence',owner,action(r=>ops.run('unknown_cost_evidence',r.body,r.user.id,r.get('Idempotency-Key'),async(db,op)=>{
 const id=ops.integer(r.body.batch_id,'batch',1),cost=require('../utils/cashReconciliation').cents(r.body.unit_cost)/100;
 await require('../services/inventoryBoundary').assertBatch(db,id);const [[identity]]=await db.query('SELECT variant_id FROM stock_batches WHERE id=?',[id]);if(!identity)throw Error('Unknown batch');await db.query('SELECT id FROM product_variants WHERE id=? FOR UPDATE',[identity.variant_id]);const [[b]]=await db.query('SELECT * FROM stock_batches WHERE id=? FOR UPDATE',[id]);if(b.unit_cost!==null||!Number(b.quantity_remaining))throw Error('Only remaining unknown-cost stock can be resolved');
 const [next]=await db.query('INSERT INTO stock_batches(variant_id,purchase_order_id,purchase_order_item_id,quantity_received,quantity_remaining,unit_cost,received_at,batch_reference,expires_on) VALUES(?,?,?,0,?,?,?,?,?)',[b.variant_id,b.purchase_order_id,b.purchase_order_item_id,b.quantity_remaining,cost,b.received_at,b.batch_reference,b.expires_on]);
 await db.query('UPDATE batch_locations SET batch_id=? WHERE batch_id=?',[next.insertId,id]);await db.query('UPDATE stock_batches SET quantity_remaining=0 WHERE id=?',[id]);return {operation_id:op,original_batch:id,batch_id:next.insertId,quantity:Number(b.quantity_remaining),unit_cost:cost,note:'Original unknown evidence retained. No historical sales/costs/dates or physical quantities changed.'};
})));
router.post('/locations',owner,action(r=>ops.run('location',r.body,r.user.id,r.get('Idempotency-Key'),async(db,id)=>{if(typeof r.body.name!=='string'||!r.body.name.trim()||r.body.name.length>100)throw Error('Location name required, maximum 100 characters');const [x]=await db.query('INSERT INTO inventory_locations(name) VALUES(?)',[r.body.name.trim()]);return {id:x.insertId,operation_id:id,name:r.body.name.trim()};})));
router.post('/transfer',owner,action(r=>ops.transfer(r.body,r.user.id,r.get('Idempotency-Key'))));
router.post('/quarantine',owner,action(r=>controls.quarantine(r.body,r.user.id,r.get('Idempotency-Key'))));
router.post('/import-preview',owner,action(r=>controls.importPreview(r.body.rows)));
router.post('/import',owner,action(r=>controls.importCommit(r.body,r.user.id,r.get('Idempotency-Key'))));
router.get('/batches/:variantId',async(req,res,next)=>{
  try{res.json({data:await require('../models/inventoryModel').batchEvidence(req.params.variantId)});}catch(error){next(error);}
});
router.post('/reconcile',require('../middleware/authMiddleware').restrictTo('owner'),async(req,res)=>{
  try{res.json({data:await require('../models/inventoryModel').reconcileStock({...req.body,created_by:req.user.id})});}
  catch(error){res.status(400).json({message:error.message});}
});

router.get('/variants', inventoryController.allVariants);
router.post('/stock-toggle', inventoryController.stockToggle);
router.post('/adjust', inventoryController.adjustStock);
router.get('/movements/:variantId', inventoryController.movements);

module.exports = router;
