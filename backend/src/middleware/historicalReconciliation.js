const pool=require('../config/db'),h=require('../services/historicalReconciliation');
// Defense in depth for HTTP paths, including controller-local SQL and bulk fixes.
module.exports=kind=>async(req,res,next)=>{try{
 const holds=await h.holds(pool);if(!holds.length)return next();
 if(['GET','HEAD'].includes(req.method)){
  if(kind==='aggregate'||kind==='reports'&&!/^\/(collections|cash-day|refund-evidence|data-health)(\/|$)/.test(req.path))return res.status(409).json({code:'HISTORICAL_FINANCIAL_HOLD',message:'Financial summaries are incomplete while historical reconciliation holds remain. Use Collections for explicitly qualified receipt facts; original bills remain readable.'});
  return next();
 }
 const orderIds=[],customerIds=[];
 const visit=v=>{if(!v||typeof v!=='object')return;for(const [k,x]of Object.entries(v)){if(['order_id','original_order_id','replacement_order_id'].includes(k))orderIds.push(x);if(k==='customer_id')customerIds.push(x);if(typeof x==='object')visit(x);}};visit(req.body);
 const id=req.path.match(/^\/(\d+)(\/|$)/)?.[1];
 if(kind==='orders'&&id)orderIds.push(id);if(kind==='customers'&&id)customerIds.push(id);
 if(kind==='settlements')await h.assertCourier(pool,req.path.split('/')[1]);
 if(kind==='reports'&&req.path.includes('/data-health/'))throw h.failure();
 if(kind==='release'&&/^\/(return-disposition|unlinked-return|courier-return)/.test(req.path))throw h.failure();
 if(kind==='reports'&&req.path.startsWith('/refund-evidence/')){
  const target=req.path.split('/')[2],reverse=req.path.endsWith('/reverse');
  const [rows]=await pool.query(reverse?'SELECT r.order_id FROM refund_payment_evidence e JOIN order_returns r ON r.id=e.return_id WHERE e.id=?':'SELECT order_id FROM order_returns WHERE id=?',[target]);orderIds.push(...rows.map(r=>r.order_id));
 }
 await h.assertClear(pool,{orderIds,customerIds});next();
 }catch(e){next(e)}};
