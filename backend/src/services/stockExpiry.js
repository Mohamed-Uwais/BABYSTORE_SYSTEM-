async function expired(db,variantId){const [[r]]=await db.query(`SELECT COALESCE(SUM(quantity_remaining),0) quantity FROM stock_batches WHERE variant_id=? AND ${require('./inventoryBoundary').batchSQL()} AND expires_on IS NOT NULL AND expires_on<DATE(UTC_TIMESTAMP()+INTERVAL 330 MINUTE)`,[variantId]);return Number(r.quantity)||0;}
module.exports={expired};
