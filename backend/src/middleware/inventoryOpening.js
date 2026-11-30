// Fail closed during owner entry; reading history and owner authentication remain available.
module.exports=db=>async(req,res,next)=>{
 if(['GET','HEAD','OPTIONS'].includes(req.method)||req.path==='/api/auth/login'||req.path.startsWith('/api/inventory/opening/'))return next();
 try{const s=await require('../services/inventoryBoundary').state(db);if(s.activated_at&&s.sales_paused)return res.status(503).json({message:'Inventory opening maintenance: writes are paused. Existing records remain available; the owner must resume ready items explicitly.'});next();}catch(e){next(e)}
};
