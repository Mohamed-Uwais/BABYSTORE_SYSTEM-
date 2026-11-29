const router=require('express').Router(),pool=require('../config/db'),h=require('../services/historicalReconciliation');
router.get('/status',async(req,res,next)=>{try{const rows=await h.holds(pool);res.json({data:{active_holds:rows.length,financial_reports_complete:!rows.length}})}catch(e){next(e)}});
router.get('/',require('../middleware/authMiddleware').restrictTo('owner'),async(req,res,next)=>{try{const rows=await h.verify(pool);res.json({data:rows.map(r=>({id:r.id,order_id:r.evidence.order_id,order_number:r.evidence.order_number,state:'unresolved',reason:r.reason,approved_by:r.staff_id,recorded_at:r.created_at,account_ids:r.evidence.account_ids,snapshot_sha256:r.evidence.snapshot_hash}))})}catch(e){next(e)}});
module.exports=router;
