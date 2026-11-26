const express = require('express');
const router = express.Router();
const c = require('../controllers/reportController');
const ownerOnly=require('../middleware/authMiddleware').restrictTo('owner');
router.get('/analytics',ownerOnly,async(req,res,next)=>{try{res.json({data:await require('../models/releaseAnalytics').report(req.query)})}catch(e){next(e)}});

router.get('/sales', c.salesReport);
router.get('/collections',ownerOnly,async(req,res,next)=>{try{res.json({data:await require('../models/collectionModel').report(req.query)});}catch(error){next(error);}});
router.get('/cash-day',ownerOnly,async(req,res)=>{try{res.json({data:await require('../models/cashDayModel').read(req.query.date)})}catch(e){res.status(400).json({message:e.message})}});
router.post('/cash-day/:date/:action',ownerOnly,async(req,res)=>{try{res.json({data:await require('../models/cashDayModel').write(req.params.date,req.params.action,req.body,req.user.id,req.headers['idempotency-key'])})}catch(e){res.status(400).json({message:e.message})}});
router.get('/refund-evidence',ownerOnly,async(req,res,next)=>{try{const [data]=await require('../config/db').query(`SELECT r.id return_id,r.refund_amount,r.fifo_cost_total,r.created_at,o.order_number,e.id evidence_id,e.method,e.account,DATE_FORMAT(e.business_date,'%Y-%m-%d') business_date,e.amount,e.merchandise_reversal,e.fifo_reversal,e.reason,u.full_name staff,v.evidence_id reversed FROM order_returns r JOIN orders o ON o.id=r.order_id LEFT JOIN refund_payment_evidence e ON e.return_id=r.id LEFT JOIN refund_payment_reversals v ON v.evidence_id=e.id LEFT JOIN users u ON u.id=e.staff_id ORDER BY r.id DESC,e.id DESC`);res.json({data})}catch(e){next(e)}});
router.post('/refund-evidence/:returnId',ownerOnly,async(req,res)=>{try{res.json({data:await require('../models/refundEvidenceModel').record(req.params.returnId,req.body,req.user.id,req.headers['idempotency-key'])})}catch(e){res.status(400).json({message:e.message})}});
router.post('/refund-evidence/:id/reverse',ownerOnly,async(req,res)=>{try{res.json({data:await require('../models/refundEvidenceModel').reverse(req.params.id,req.body,req.user.id)})}catch(e){res.status(400).json({message:e.message})}});
router.get('/credit', c.creditReport);
router.get('/purchases', ownerOnly, c.purchaseReport);
router.get('/stock', ownerOnly, c.stockReport);
router.get('/customers', ownerOnly, c.customerReport);
router.get('/profit', ownerOnly, c.profitReport);
router.get('/data-health', ownerOnly, c.dataHealthCheck);
router.post('/data-health/fix-credit', ownerOnly, c.fixCreditBalances);
router.post('/data-health/fix-points', ownerOnly, c.fixPointsBalances);
router.post('/data-health/fix-stock', ownerOnly, c.fixStockBalances);

module.exports = router;
