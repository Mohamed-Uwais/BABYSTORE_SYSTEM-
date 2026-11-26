const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { requirePermission, restrictTo } = require('../middleware/authMiddleware');

const {salesScope,requireBill}=require('../middleware/salesScope');
router.use(salesScope);
router.use(require('../utils/financialVisibility').hideCosts);
router.get('/best-sellers', orderController.bestSellers);
router.get('/search-for-return', requirePermission('refunds'), orderController.searchForReturn);
router.get('/pending', orderController.getPendingOrders);
router.get('/', orderController.listOrders);
router.get('/:id', requireBill, orderController.getOrder);
router.get('/:id/returns', requireBill, orderController.getReturns);
router.get('/:id/return-items', requireBill, requirePermission('refunds'), orderController.getReturnItems);
router.post('/:id/credit-return-quote',requireBill,requirePermission('refunds'),async(req,res)=>{const db=await require('../config/db').getConnection();try{await db.beginTransaction();const data=await require('../models/creditReturnFunding').quote(db,req.params.id,req.body.return_items,req.body.new_total);await db.commit();res.json({data})}catch(e){await db.rollback();res.status(400).json({message:e.message})}finally{db.release()}});
router.post('/:id/warranty/:itemId',restrictTo('owner','admin'),async(req,res)=>{
 const db=require('../config/db'),connection=await db.getConnection();
 try{
  await connection.beginTransaction();
  const [[item]]=await connection.query('SELECT i.*,o.status,o.fulfilment_status,o.fulfillment_type FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.id=? AND i.order_id=? FOR UPDATE',[req.params.itemId,req.params.id]);
  if(!item)throw Error('Order item not found');
  const warranty=require('../utils/warranty'),terms=warranty.terms(item.warranty_snapshot);
  if(!terms)throw Error('No original warranty snapshot; historical terms must not be invented');
  if(!terms.start_policy)throw Error('Original warranty start policy is unresolved; an authorised policy resolution is required');
  if(typeof req.body.reason!=='string'||!req.body.reason.trim()||req.body.reason.length>500)throw Error('Record event evidence (maximum 500 characters)');
  const serials=warranty.serials(req.body.serial_numbers,item.quantity,terms.serial_required);
  const previous=typeof item.warranty_serials==='string'?JSON.parse(item.warranty_serials):item.warranty_serials;
  if(item.warranty_start_date){if(JSON.stringify(previous)!==JSON.stringify(serials))throw Error('Activated warranty serials cannot be overwritten');await connection.commit();return res.json({success:true});}
  if(terms.start_policy==='delivery'&&(item.fulfilment_status||item.status)!=='delivered')throw Error('Record delivery before activating the warranty');
  if(terms.start_policy==='collection'&&(item.fulfillment_type!=='pickup'||item.fulfilment_status!=='collected'))throw Error('Record collection before activating a pickup warranty');
  if(['cancelled','refunded','pending'].includes(item.status))throw Error('Order is not eligible for warranty activation');
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date());
  await connection.query('UPDATE order_items SET warranty_serials=?,warranty_start_date=? WHERE id=?',[JSON.stringify(serials),date,item.id]);
  await connection.query('INSERT INTO order_status_history(order_id,status,changed_by,notes) VALUES(?,?,?,?)',[req.params.id,'warranty_activated',req.user.id,JSON.stringify({item_id:item.id,event:terms.start_policy,date,serials,evidence:req.body.reason.trim()})]);
  await connection.commit();res.json({success:true});
 }catch(error){await connection.rollback();res.status(400).json({message:error.message});}finally{connection.release();}
});
router.post('/:id/refund-allocation', restrictTo('owner'), async (req,res,next)=>{
  const db = require('../config/db');
  const {reason,amounts}=req.body;
  if(typeof reason!=='string'||!reason.trim()||reason.length>500||!Array.isArray(amounts))return res.status(400).json({message:'Enter the evidence and paid amount for every line'});
  const connection=await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[bill]]=await connection.query('SELECT discount_total FROM orders WHERE id=? FOR UPDATE',[req.params.id]);
    if(!bill)throw Error('Order not found');
    const [lines]=await connection.query('SELECT i.id,i.line_total,i.refund_paid_amount,COALESCE((SELECT SUM(r.refund_amount) FROM order_returns r WHERE r.order_item_id=i.id),0) refunded FROM order_items i WHERE i.order_id=?',[req.params.id]);
    if(!lines.length || lines.some(l=>l.refund_paid_amount!=null) || lines.length!==amounts.length)throw Error('Review requires an unresolved bill and all its lines');
    let sum=0,gross=0;
    for(const line of lines){
      const amount=amounts.find(a=>a.id===line.id)?.cents;
      const value=Math.round(Number(line.line_total)*100);
      if(!Number.isSafeInteger(amount)||amount<Math.round(line.refunded*100)||amount>value)throw Error('Approved value must cover prior refunds and fit the original line');
      sum+=amount;gross+=value;
      await connection.query('UPDATE order_items SET refund_paid_amount=? WHERE id=?',[amount/100,line.id]);
    }
    if(sum!==gross-Math.round(bill.discount_total*100))throw Error('Approved amounts must reconcile to the original merchandise total');
    await connection.query('INSERT INTO refund_allocation_reviews(order_id,approved_by,reason,amounts) VALUES(?,?,?,?)',[req.params.id,req.user.id,reason.trim(),JSON.stringify(amounts)]);
    await connection.commit();res.json({success:true});
  } catch(e){await connection.rollback();if(e.code)return next(e);res.status(400).json({message:e.message})}
  finally{connection.release()}
});
router.post('/checkout', orderController.checkout);
router.post('/return-exchange', requirePermission('refunds'),(req,res,next)=>{if(require('../middleware/salesScope').unrestricted(req.user)||req.salesBills?.some(o=>Number(o.id)===Number(req.body.original_order_id)))return next();res.status(403).json({message:'Owner or administrator access required for this original bill'});}, orderController.returnExchange);
router.post('/:id/refund', requireBill,requirePermission('refunds'), orderController.refundOrder);
router.put('/:id/fulfilment',async(req,res)=>{if(req.body.correction&&!require('../middleware/salesScope').unrestricted(req.user))return res.status(403).json({message:'Owner/admin required for corrections'});try{await require('../services/orderProgress').transition(require('../config/db'),req.params.id,req.body.status,req.user,{reason:req.body.notes,correction:req.body.correction===true});res.json({success:true})}catch(e){res.status(400).json({message:e.message})}});
router.post('/:id/accept', orderController.acceptOrder);
router.post('/:id/reject', orderController.rejectOrder);
router.patch('/:id/adjust-total', restrictTo('owner'), orderController.adjustTotal);

module.exports = router;
