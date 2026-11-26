const express = require('express');
const router = express.Router();
const cc = require('../controllers/customerController');
// Apply the same boundary to lookup/update/repayment responses as read-only history.
router.use(require('../utils/financialVisibility').hideCosts);
router.use(async(req,res,next)=>{try{if(require('../middleware/salesScope').unrestricted(req.user))return next();const allowed=new Set((await require('../utils/salesAccess').cashierBills(require('../config/db'))).map(b=>b.id));const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}),today=fmt.format(new Date());const older=date=>date&&fmt.format(new Date(date))<today;const sanitize=value=>{if(Array.isArray(value))return value.map(sanitize);if(!value||typeof value!=='object'||value instanceof Date)return value;const out={...value};delete out.total_spent;delete out.total_orders;if(Array.isArray(out.orders))out.orders=out.orders.filter(o=>older(o.created_at)||allowed.has(o.id));if(Array.isArray(out.ledger))out.ledger=out.ledger.filter(l=>!l.entry_type?.startsWith('points_')||older(l.created_at)||allowed.has(l.reference_id));return out;};const json=res.json.bind(res);res.json=value=>json({...value,...(value?.data!==undefined?{data:sanitize(value.data)}:{})});next();}catch(e){next(e)}});

router.get('/:id/orders/:orderId',async(req,res)=>{
 const db=require('../config/db');
 const [[linked]]=await db.query("SELECT id,DATE(CONVERT_TZ(created_at,@@session.time_zone,'+05:30'))<DATE(UTC_TIMESTAMP()+INTERVAL 330 MINUTE) AS older FROM orders WHERE id=? AND customer_id=?",[req.params.orderId,req.params.id]);
 if(!linked)return res.status(404).json({message:'Customer order not found'});
 if(!require('../middleware/salesScope').unrestricted(req.user)&&!linked.older){
   const allowed=await require('../utils/salesAccess').cashierBills(db);
   if(!allowed.some(o=>o.id===linked.id))return res.status(403).json({message:'Owner or administrator access required'});
 }
 const data=await require('../models/orderModel').getOrderById(linked.id);
 if(!require('../middleware/salesScope').unrestricted(req.user)){
   for(const item of data.items){delete item.fifo_cost_total;delete item.cost_price_snapshot}
   for(const item of data.returns)delete item.fifo_cost_total;
 }
 res.json({data});
});
router.get('/:id/receipts',async(req,res)=>{
 const [data]=await require('../config/db').query(`SELECT r.id,r.amount,r.method,r.receiving_account,
 DATE_FORMAT(r.business_receipt_date,'%Y-%m-%d') AS business_receipt_date,o.order_number,u.full_name AS staff,
 rev.reason AS reversal_reason,DATE_FORMAT(rev.business_date,'%Y-%m-%d') AS reversed_date
 FROM credit_receipts r JOIN orders o ON o.id=r.order_id JOIN users u ON u.id=r.staff_id
 LEFT JOIN credit_receipt_reversals rev ON rev.receipt_id=r.id WHERE r.customer_id=? ORDER BY r.id DESC`,[req.params.id]);
 res.json({data});
});
router.post('/:id/receipts/:receiptId/reverse',require('../middleware/authMiddleware').restrictTo('owner'),async(req,res)=>{
 try{const data=await require('../models/customerModel').reverseCreditReceipt(req.params.id,req.params.receiptId,req.body.reason,req.user.id,req.body.business_date);res.json({data})}
 catch(error){res.status(400).json({message:error.message})}
});
router.get('/', cc.listCustomers);
router.get('/search', cc.searchCustomers);
router.get('/phone/:phone', cc.lookupByPhone);
router.get('/:id', cc.getCustomer);
router.post('/', cc.addCustomer);
router.put('/:id', cc.updateCustomer);
router.patch('/:id/convert-loyalty', cc.convertToLoyalty);
router.post('/:id/repayment', cc.recordRepayment);

module.exports = router;
