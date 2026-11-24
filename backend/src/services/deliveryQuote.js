module.exports=async function quote(db,{zone_id,courier_id,items}){
 if(!zone_id)throw Error('Choose a delivery zone');
 if(!Array.isArray(items)||!items.length)throw Error('Delivery quote requires items');
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date());
 const [[rate]]=await db.query(`SELECT * FROM delivery_kg_rates WHERE zone_id=? AND courier_id <=> ? AND effective_from<=? AND (effective_to IS NULL OR effective_to>=?) ORDER BY effective_from DESC,id DESC LIMIT 1`,[zone_id,courier_id||null,date,date]);
 if(!rate)throw Error('No effective kilogram rate configured for this courier/zone');
 let grams=0;const weights=[];
 for(const item of items){const id=Number(item.variant_id??item.variantId),qty=Number(item.quantity??item.qty);if(!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(qty)||qty<1)throw Error('Invalid parcel item');
 const [[v]]=await db.query('SELECT weight_grams,sku FROM product_variants WHERE id=?',[id]);
 if(!v||!Number.isSafeInteger(v.weight_grams)||v.weight_grams<=0)throw Error('Set a positive product weight before shipping '+(v?.sku||id));
 grams+=v.weight_grams*qty;weights.push({variant_id:id,quantity:qty,unit_grams:v.weight_grams});}
 return {...require('../utils/deliveryKg').calculate(grams,rate.packaging_grams,rate.first_kg,rate.additional_kg),rate_id:rate.id,zone_id:Number(zone_id),courier_id:courier_id?Number(courier_id):null,effective_from:rate.effective_from,effective_to:rate.effective_to,calculated_on:date,items:weights};
};
