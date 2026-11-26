const express = require('express');
const router = express.Router();
const c = require('../controllers/settlementController');
// These histories expose unrestricted historical order values and business
// accounts. Operational customer credit remains available on its separate API.
router.use(require('../middleware/authMiddleware').restrictTo('owner'));

router.post('/:courierCode/:id/reverse',require('../middleware/authMiddleware').restrictTo('owner'),async(req,res)=>{
 try{const data=await require('../models/settlementModel').reverseRemittance(req.params.courierCode,Number(req.params.id),req.body.reason,req.user.id,req.body.business_date);res.json({data})}
 catch(error){res.status(400).json({message:error.message})}
});
router.get('/collections',require('../middleware/authMiddleware').restrictTo('owner'),async(req,res)=>{
 const report=await require('../models/collectionModel').report({});res.json({data:{...report,days:report.days.map(d=>({...d,merchandise_received:d.merchandise_settled}))}});

});
router.get('/summaries', c.getSummaries);
router.get('/backfill-preview', c.getBackfillPreview);
router.get('/:courierCode/history',async(req,res)=>{
  const data=await require('../models/settlementModel').getRemittances(req.params.courierCode);
  res.json({success:true,data});
});
router.get('/:courierCode/orders', c.getUnsettledOrders);
router.post('/:courierCode/preview', c.recordSettlement);
router.post('/:courierCode/settle', c.recordSettlement);

module.exports = router;
