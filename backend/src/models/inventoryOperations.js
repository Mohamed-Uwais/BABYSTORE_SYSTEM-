const pool=require('../config/db'),crypto=require('crypto');
const money=require('../utils/cashReconciliation');
const integer=(v,name='quantity',min=0)=>{if(!Number.isSafeInteger(v)||v<min||v>10000000)throw Error('Invalid '+name);return v;};
const ratio=(amount,n,d)=>Number((2n*BigInt(amount)*BigInt(n)+BigInt(d))/(2n*BigInt(d)));
async function run(operation,input,staff,key,work){
 money.reason(input.reason);if(typeof key!=='string'||!/^[-\w:]{8,100}$/.test(key))throw Error('Stable request key required');
 const hash=crypto.createHash('sha256').update(JSON.stringify({operation,input,staff})).digest('hex'),lock='inv:'+crypto.createHash('sha256').update(key).digest('hex').slice(0,50),db=await pool.getConnection();let locked=false;
 try{const [[l]]=await db.query('SELECT GET_LOCK(?,10) acquired',[lock]);if(!l.acquired)throw Error('Request busy; retry unchanged');locked=true;await db.beginTransaction();await require('../services/inventoryBoundary').lock(db);
 const [[prior]]=await db.query('SELECT request_hash,evidence FROM inventory_operations WHERE request_key=?',[key]);if(prior){if(prior.request_hash!==hash)throw Error('Request changed on retry');await db.commit();return typeof prior.evidence==='string'?JSON.parse(prior.evidence):prior.evidence;}
 const [op]=await db.query('INSERT INTO inventory_operations(operation,request_key,request_hash,reason,staff_id,evidence) VALUES(?,?,?,?,?,?)',[operation,key,hash,input.reason.trim(),staff,'{}']);
 const result=await work(db,op.insertId);await db.query('UPDATE inventory_operations SET evidence=? WHERE id=?',[JSON.stringify(result),op.insertId]);await db.commit();return result;
 }catch(e){await db.rollback();throw e;}finally{if(locked)await db.query('SELECT RELEASE_LOCK(?)',[lock]);db.release();}
}
async function transfer(input,staff,key){return run('transfer',input,staff,key,async(db,op)=>{
 const batchId=integer(input.batch_id,'batch',1),qty=integer(input.quantity,'quantity',1),from=integer(input.from_location||0,'source'),to=integer(input.to_location||0,'destination');if(from===to)throw Error('Choose different locations');
 const [[identity]]=await db.query('SELECT variant_id FROM stock_batches WHERE id=?',[batchId]);if(!identity)throw Error('Unknown batch');await db.query('SELECT id FROM product_variants WHERE id=? FOR UPDATE',[identity.variant_id]);
 await require('../services/inventoryBoundary').assertBatch(db,batchId);await require('../services/inventoryBoundary').assertReady(db,identity.variant_id);const [[b]]=await db.query('SELECT * FROM stock_batches WHERE id=? FOR UPDATE',[batchId]);const [positions]=await db.query('SELECT * FROM batch_locations WHERE batch_id=? FOR UPDATE',[batchId]);
 for(const id of [from,to].filter(Boolean)){const [[l]]=await db.query('SELECT id FROM inventory_locations WHERE id=? AND is_active=1',[id]);if(!l)throw Error('Unknown active location');}
 const available=from?Number(positions.find(p=>p.location_id===from)?.quantity||0):Number(b.quantity_remaining)-positions.reduce((n,p)=>n+Number(p.quantity),0);if(qty>available)throw Error('Transfer exceeds source stock');
 if(from)await db.query('UPDATE batch_locations SET quantity=quantity-? WHERE batch_id=? AND location_id=?',[qty,batchId,from]);if(to)await db.query('INSERT INTO batch_locations(batch_id,location_id,quantity) VALUES(?,?,?) ON DUPLICATE KEY UPDATE quantity=quantity+VALUES(quantity)',[batchId,to,qty]);
 return {operation_id:op,batch_id:batchId,variant_id:b.variant_id,quantity:qty,from_location:from,to_location:to};});}
async function supplierCredit(id,input,staff,key){return run('supplier_balance_adjustment',{...input,purchase_order_id:Number(id)},staff,key,async(db,op)=>{
 const amount=money.cents(input.amount,{signed:true})/100;if(!amount)throw Error('A nonzero documented invoice adjustment is required');
 const [[po]]=await db.query('SELECT * FROM purchase_orders WHERE id=? FOR UPDATE',[id]);if(!po?.finance_tracked||['placed','cancelled'].includes(po.status))throw Error('Known confirmed supplier obligation required');
 const [[tot]]=await db.query('SELECT SUM(quantity*unit_cost_price) merchandise FROM purchase_order_items WHERE purchase_order_id=?',[id]);const [[adj]]=await db.query('SELECT COALESCE(SUM(amount),0) amount FROM purchase_obligation_adjustments WHERE purchase_order_id=?',[id]);
 const revised=Math.round((Number(tot.merchandise)+Number(po.transport_charge)+Number(adj.amount)+amount)*100)/100;if(revised<0)throw Error('Adjustment exceeds the invoice obligation');
 await db.query('INSERT INTO purchase_obligation_adjustments(purchase_order_id,amount,operation_id) VALUES(?,?,?)',[id,amount,op]);return {operation_id:op,purchase_order_id:Number(id),amount,revised_obligation:revised,note:'Does not change stock, historic FIFO or actual payments. Negative balance is supplier credit requiring reconciliation.'};});}
async function lateCost(id,input,staff,key){return run('late_landed_cost',{...input,purchase_order_id:Number(id)},staff,key,async(db,op)=>{
 money.date(input.business_date);const cents=money.cents(input.amount);if(!cents||!['expense','remaining'].includes(input.treatment))throw Error('Select expense or remaining-stock capitalization');
 if(!input.payee?.trim())throw Error('Actual charge payee required');
 const [[po]]=await db.query('SELECT * FROM purchase_orders WHERE id=? FOR UPDATE',[id]);if(!po||!['shipped','received'].includes(po.status))throw Error('Received purchase stock required');
 const source=input.source||'additional';if(!['additional','supplier_transport_residual'].includes(source))throw Error('Unknown acquisition cost source');
 if(source==='supplier_transport_residual'){
   if(!po.finance_tracked)throw Error('Original supplier freight needs financial evidence first');
   if(po.status!=='received')throw Error('Finalise receipt dispositions before allocating residual supplier transport');
   const [lines]=await db.query("SELECT i.id,i.quantity,COALESCE((SELECT SUM(b.quantity_received) FROM stock_batches b WHERE b.purchase_order_item_id=i.id),0)+COALESCE((SELECT SUM(e.quantity) FROM purchase_receipt_exceptions e WHERE e.purchase_order_item_id=i.id AND e.disposition='quarantine'),0) actual FROM purchase_order_items i WHERE i.purchase_order_id=? ORDER BY i.variant_id,i.id",[id]);
   const total=lines.reduce((n,l)=>n+Number(l.quantity),0),transport=Math.round(Number(po.transport_charge)*100);let offset=0,allocated=0;
   for(const l of lines){allocated+=Math.round(transport*(offset+Number(l.actual))/total)-Math.round(transport*offset/total);offset+=Number(l.quantity);}
   const [[prior]]=await db.query("SELECT COALESCE(SUM(l.amount),0) amount FROM purchase_late_costs l JOIN inventory_operations o ON o.id=l.operation_id WHERE l.purchase_order_id=? AND JSON_UNQUOTE(JSON_EXTRACT(o.evidence,'$.source'))='supplier_transport_residual'",[id]);
   if(cents!==transport-allocated-Math.round(Number(prior.amount)*100))throw Error('Amount must equal remaining unallocated original supplier transport; check receipt history');
 }
 const [variants]=await db.query('SELECT DISTINCT variant_id FROM stock_batches WHERE purchase_order_id=? ORDER BY variant_id',[id]);for(const v of variants)await db.query('SELECT id FROM product_variants WHERE id=? FOR UPDATE',[v.variant_id]);
 const [batches]=await db.query('SELECT * FROM stock_batches WHERE purchase_order_id=? ORDER BY received_at,id FOR UPDATE',[id]);
 if(input.treatment==='remaining')for(const b of batches)await require('../services/inventoryBoundary').assertBatch(db,b.id);
 const remaining=batches.reduce((n,b)=>n+Number(b.quantity_remaining),0);const [[quarantine]]=await db.query("SELECT COALESCE(SUM(e.quantity),0) qty,COALESCE(SUM(e.quantity_remaining),0) active FROM purchase_receipt_exceptions e JOIN purchase_order_items i ON i.id=e.purchase_order_item_id WHERE i.purchase_order_id=? AND e.disposition='quarantine'",[id]);
 const received=batches.reduce((n,b)=>n+Number(b.quantity_received),0)+Number(quarantine.qty);
 if(!received)throw Error('No actual receipt evidence');
 if(input.treatment==='remaining'&&Number(quarantine.active))throw Error('Resolve quarantine acquisition costs first, or explicitly expense this late charge');
 const cap=input.treatment==='remaining'?ratio(cents,Math.min(remaining,received),received):0;
 if(cap&&batches.some(b=>b.quantity_remaining>0&&b.unit_cost==null))throw Error('Unknown batch costs require original evidence before capitalization');
 let cumulative=0,previous=0;const allocations=[];
 for(const b of batches.filter(b=>Number(b.quantity_remaining)>0)){
   cumulative+=Number(b.quantity_remaining);const rounded=remaining?ratio(cap,cumulative,remaining):0,extra=rounded-previous;previous=rounded;if(!extra)continue;
   const qty=Number(b.quantity_remaining),total=Math.round(Number(b.unit_cost)*100)*qty+extra,lower=Math.floor(total/qty),higher=total%qty;
   if(!Number.isSafeInteger(total))throw Error('Remaining stock valuation exceeds exact monetary range');
   const [positions]=await db.query('SELECT * FROM batch_locations WHERE batch_id=? FOR UPDATE',[b.id]);await db.query('DELETE FROM batch_locations WHERE batch_id=?',[b.id]);await db.query('UPDATE stock_batches SET quantity_remaining=0 WHERE id=?',[b.id]);
   for(const [q,c] of [[qty-higher,lower],[higher,lower+1]]){if(!q)continue;const [n]=await db.query('INSERT INTO stock_batches(variant_id,purchase_order_id,purchase_order_item_id,quantity_received,quantity_remaining,unit_cost,received_at,batch_reference,expires_on) VALUES(?,?,?,0,?,?,?,?,?)',[b.variant_id,id,b.purchase_order_item_id,q,c/100,b.received_at,b.batch_reference,b.expires_on]);allocations.push({original_batch:b.id,batch_id:n.insertId,quantity:q,unit_cost:c/100});let available=q;for(const pos of positions){const move=Math.min(available,Number(pos.quantity));if(move){await db.query('INSERT INTO batch_locations(batch_id,location_id,quantity) VALUES(?,?,?)',[n.insertId,pos.location_id,move]);pos.quantity-=move;available-=move;}}}
 }
 const [charge]=await db.query('INSERT INTO purchase_receipt_charges(purchase_order_id,description,payee,amount,allocation,created_by) VALUES(?,?,?,?,?,?)',[id,input.reason.trim().slice(0,160),input.payee.trim(),source==='additional'?cents/100:0,JSON.stringify({late:true,source,allocations,amount:cents/100}),staff]);
 await db.query('INSERT INTO purchase_late_costs(purchase_order_id,charge_id,operation_id,business_date,amount,capitalized,period_expense) VALUES(?,?,?,?,?,?,?)',[id,charge.insertId,op,input.business_date,cents/100,cap/100,(cents-cap)/100]);
 return {operation_id:op,source,charge_id:charge.insertId,amount:cents/100,capitalized:cap/100,period_expense:(cents-cap)/100,allocations,note:'Original sold FIFO and profit snapshots unchanged; remaining stock revalued with exact cents, consumed portion is a current period cost. Original supplier-transport residual creates zero new payable.'};});}
module.exports={run,integer,transfer,supplierCredit,lateCost};
