// Owner-run reviewed reconciliation, never a seed/reset or automatic startup task.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const h=require('../backend/src/services/historicalReconciliation');
async function plan(db,owner,heldIds,reason){
 assert.ok(Number.isSafeInteger(owner)&&owner>0,'Registered owner ID required');
 assert.ok(Array.isArray(heldIds)&&heldIds.length&&heldIds.every(id=>Number.isSafeInteger(id)&&id>0),'Explicit unresolved order IDs required');
 assert.ok(typeof reason==='string'&&reason.trim().length>=10&&reason.length<=500,'Evidence reason required');
 const [[staff]]=await db.query("SELECT id FROM users WHERE id=? AND role='owner'",[owner]);assert.ok(staff,'Registered owner required');
 const [ids]=await db.query("SELECT DISTINCT op.order_id FROM order_payments op WHERE op.payment_method='store_credit' AND EXISTS(SELECT 1 FROM customer_ledger l WHERE l.reference_type='order' AND l.reference_id=op.order_id AND l.entry_type='credit_issued' AND l.credit_delta>0) ORDER BY op.order_id");
 for(const id of heldIds)assert.ok(ids.some(r=>Number(r.order_id)===id),'Hold must identify a current candidate');
 const orders=[];for(const {order_id}of ids){const original=await h.snapshot(db,order_id);orders.push({order_id:Number(order_id),hold:heldIds.includes(Number(order_id)),snapshot_hash:h.hash(original),original});}
 assert.ok(orders.length,'No candidates; do not manufacture reconciliation records');
 const [[target]]=await db.query('SELECT DATABASE() db,@@server_uuid server_uuid,@@datadir datadir');
 return {version:1,target,policy:'Owner confirmed historical store_credit means pay_later. Only payment labels on non-held orders may change. Unknown orders/accounts remain on hold; amounts, balances, dates and FIFO are never repaired.',owner,reason:reason.trim(),orders};
}
async function apply(db,p){
 assert.equal(p.version,1);assert.ok(p.orders.length);let locked=false;
 const [[actual]]=await db.query('SELECT DATABASE() db,@@server_uuid server_uuid,@@datadir datadir');assert.deepEqual(actual,p.target,'Plan belongs to another database/instance; do not replay a rehearsal plan on production');
 try{const [[lock]]=await db.query("SELECT GET_LOCK('littora:historical-credit-review',10) n");assert.equal(Number(lock.n),1,'Reconciliation busy');locked=true;await db.beginTransaction();
 const [[owner]]=await db.query("SELECT id FROM users WHERE id=? AND role='owner'",[p.owner]);assert.ok(owner,'Registered owner required');
 for(const row of p.orders){
  const key='historical-credit:'+row.order_id;
  const [[prior]]=await db.query('SELECT request_hash,evidence FROM inventory_operations WHERE request_key=?',[key]);
  const account_ids=[...new Set([row.original.order.customer_id,...row.original.ledger.map(l=>l.customer_id)].filter(Boolean).map(Number))].sort((a,b)=>a-b);
  const evidence={version:1,state:row.hold?'unresolved':'classified',order_id:row.order_id,order_number:row.original.order.order_number,reason:p.reason,original:row.original,snapshot_hash:row.snapshot_hash,account_ids,legacy_meaning:'pay_later',approved_by:p.owner};
  if(prior){assert.equal(prior.request_hash,h.hash(evidence),'Changed reconciliation retry');continue;}
  await db.query('SELECT id FROM orders WHERE id=? FOR UPDATE',[row.order_id]);
  if(account_ids.length)await db.query('SELECT id FROM customers WHERE id IN (?) ORDER BY id FOR UPDATE',[account_ids]);
  await db.query('SELECT id FROM order_payments WHERE order_id=? ORDER BY id FOR UPDATE',[row.order_id]);
  await db.query("SELECT id FROM customer_ledger WHERE reference_type='order' AND reference_id=? ORDER BY id FOR UPDATE",[row.order_id]);
  assert.equal(h.hash(row.original),row.snapshot_hash,'Plan evidence invalid');
  assert.equal(h.hash(await h.snapshot(db,row.order_id)),row.snapshot_hash,'Source changed since owner review; no writes permitted');
  if(!row.hold){for(const payment of row.original.payments.filter(x=>x.payment_method==='store_credit')){
    const [r]=await db.query("UPDATE order_payments SET payment_method='pay_later' WHERE id=? AND order_id=? AND payment_method='store_credit' AND amount=?",[payment.id,row.order_id,payment.amount]);assert.equal(r.affectedRows,1,'Historical payment changed');
  }}
  await db.query('INSERT INTO inventory_operations(operation,request_key,request_hash,reason,staff_id,evidence) VALUES(?,?,?,?,?,?)',[row.hold?h.OP:'historical_credit_classification',key,h.hash(evidence),p.reason,p.owner,JSON.stringify(evidence)]);
 }
 await h.verify(db);await db.commit();return {classified_orders:p.orders.filter(r=>!r.hold).length,held_orders:p.orders.filter(r=>r.hold).length,balances_changed:false,original_dates_changed:false};
 }catch(e){await db.rollback();throw e;}finally{if(locked)await db.query("SELECT RELEASE_LOCK('littora:historical-credit-review')");}
}
module.exports={plan,apply};
if(require.main===module)(async()=>{
 const [configFile,planFile,...args]=process.argv.slice(2);assert.ok(configFile&&planFile,'Usage: node scripts/reconcile-historical-credit.cjs private-config.json private-plan.json --owner ID --hold IDs --reason TEXT | --apply --confirm PLAN_SHA256');
 const cfg=JSON.parse(fs.readFileSync(configFile,'utf8'));assert.ok(cfg.socketPath&&cfg.expected_datadir&&cfg.database,'Explicit socketPath, expected_datadir and database required');
 assert.ok(['isolated_rehearsal','production'].includes(cfg.environment),'Explicit isolated_rehearsal or production environment required');
 if(cfg.environment==='isolated_rehearsal')assert.notEqual(cfg.database,'babystore_db','Production database refused in rehearsal mode');
 else assert.ok(args.includes('--production-confirm')&&args[args.indexOf('--production-confirm')+1]===cfg.database,'Production reconciliation requires separately reviewed owner-run --production-confirm DATABASE');
 assert.ok(fs.lstatSync(cfg.socketPath).isSocket(),'Configured isolated socket missing');
 const db=await require('../backend/node_modules/mysql2/promise').createConnection({socketPath:cfg.socketPath,user:cfg.user,password:cfg.password,database:cfg.database,dateStrings:true});
 try{const [[identity]]=await db.query('SELECT DATABASE() db,@@datadir dir');assert.equal(identity.db,cfg.database);assert.equal(path.resolve(identity.dir),path.resolve(cfg.expected_datadir));
 if(args.includes('--apply')){const bytes=fs.readFileSync(planFile);assert.equal(args[args.indexOf('--confirm')+1],require('crypto').createHash('sha256').update(bytes).digest('hex'),'Explicit approved plan SHA256 required');console.log(JSON.stringify(await apply(db,JSON.parse(bytes)),null,2));}
 else{const value=k=>{assert.ok(args.includes(k),'Missing '+k);return args[args.indexOf(k)+1]};const p=await plan(db,Number(value('--owner')),value('--hold').split(',').map(Number),value('--reason'));fs.writeFileSync(planFile,JSON.stringify(p,null,2)+'\n',{flag:'wx',mode:0o600});console.log(JSON.stringify({orders:p.orders.length,held_orders:p.orders.filter(r=>r.hold).map(r=>r.order_id),plan_sha256:require('crypto').createHash('sha256').update(fs.readFileSync(planFile)).digest('hex'),note:'Private plan only; review original evidence before --apply'}));}
 }finally{await db.end();}
})().catch(e=>{console.error(e.message);process.exitCode=1});
