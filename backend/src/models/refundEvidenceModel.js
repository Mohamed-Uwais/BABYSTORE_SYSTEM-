const pool=require('../config/db'),u=require('../utils/cashReconciliation');
async function record(returnId,input,staff,key,external=null){const db=external||await pool.getConnection();try{if(!external)await db.beginTransaction();
 const [[r]]=await db.query('SELECT r.*,o.order_number,o.grand_total,o.delivery_fee,o.discount_total,i.refund_paid_amount FROM order_returns r JOIN orders o ON o.id=r.order_id JOIN order_items i ON i.id=r.order_item_id WHERE r.id=? FOR UPDATE',[returnId]);if(!r)throw Error('Return not found');
 const date=u.date(input.business_date),reason=u.reason(input.reason),hash=u.hash({returnId,input});
 if(typeof key!=='string'||!/^[\w:-]{8,100}$/.test(key))throw Error('A stable submission key is required');
 const [[prior]]=await db.query('SELECT id,payload_hash FROM refund_payment_evidence WHERE request_key=?',[key]);if(prior){if(prior.payload_hash!==hash)throw Error('Retry payload changed');if(!external)await db.commit();return prior;}
 const [[active]]=await db.query('SELECT id FROM refund_payment_evidence e WHERE return_id=? AND NOT EXISTS(SELECT 1 FROM refund_payment_reversals v WHERE v.evidence_id=e.id)',[returnId]);if(active)throw Error('Refund settlement already evidenced');
 if(!['cash','card','bank_transfer','store_credit','credit_relief','return_credit','mixed'].includes(input.method))throw Error('Choose the actual settlement method');if(typeof input.account!=='string'||!input.account.trim()||input.account.length>100)throw Error('Record the actual account or noncash reference');
 // These records establish reporting evidence only; they never pay/refund/credit a customer again.
 const amount=Number(r.refund_amount);
 const monetary=['cash','card','bank_transfer'].includes(input.method);
 const cashMethod=input.method==='mixed'?input.cash_method:(monetary?input.method:null);
 if(input.method==='mixed'&&!['cash','card','bank_transfer'].includes(cashMethod))throw Error('Mixed settlement requires its actual cash/card/bank method');
 const disbursed=input.method==='mixed'?u.cents(input.disbursed_amount)/100:(monetary?amount:0);
 if(disbursed>amount)throw Error('Disbursement exceeds the original refund');
 if(!monetary&&(typeof input.noncash_reference!=='string'||!input.noncash_reference.trim()||input.noncash_reference.length>100))throw Error('Record the completed credit/return-credit ledger reference; no second credit is issued');const [[budget]]=await db.query(`SELECT
 (SELECT COALESCE(SUM(refund_amount),0) FROM order_returns WHERE order_id=?) returned,
 (SELECT COALESCE(SUM(applied_amount),0) FROM return_transactions WHERE original_order_id=?) applied,
 (SELECT COALESCE(-SUM(credit_delta),0) FROM customer_ledger WHERE reference_type='order' AND reference_id=? AND credit_delta<0 AND entry_type='credit_repaid') credited`,[r.order_id,r.order_id,r.order_id]);
 const [settled]=await db.query('SELECT e.evidence FROM refund_payment_evidence e JOIN order_returns r ON r.id=e.return_id WHERE r.order_id=? AND NOT EXISTS(SELECT 1 FROM refund_payment_reversals v WHERE v.evidence_id=e.id)',[r.order_id]);
 const alreadyPaid=settled.reduce((n,e)=>{const v=typeof e.evidence==='string'?JSON.parse(e.evidence):e.evidence;return n+u.cents(v.disbursed_amount||0);},0);
 if(alreadyPaid+u.cents(disbursed)+u.cents(budget.applied)+u.cents(budget.credited)>u.cents(budget.returned))throw Error('Cash plus already-applied/credited return value exceeds approved returns; resolve the original return-credit allocation');
 if(!monetary&&u.cents(budget.applied)+u.cents(budget.credited)<u.cents(amount-disbursed))throw Error('Completed noncash credit/relief is not evidenced in the original ledgers');
 const [[fundingRow]]=await db.query("SELECT id,evidence FROM inventory_operations WHERE operation='credit_return_funding' AND JSON_EXTRACT(evidence,'$.return_id')=?",[Number(returnId)]);const funding=fundingRow?(typeof fundingRow.evidence==='string'?JSON.parse(fundingRow.evidence):fundingRow.evidence):null;
 let merchandise=null,cost=null;const report=await require('./collectionModel').report({to:date},db);
 const sources=report.details.filter(e=>e.order_number===r.order_number&&!e.source.startsWith('Evidenced refund')&&['Counter receipt','Credit collection','Credit collection reversal','Courier allocation','Courier allocation reversal','Return credit applied','Store credit applied','Website collection','Website collection reversal'].includes(e.source));
 const full=u.cents(Math.max(0,Number(r.grand_total)-Number(r.delivery_fee)));
 const collected=sources.reduce((n,e)=>n+u.cents(e.merchandise_received??0,{signed:true})+u.cents(e.noncash_settled??0,{signed:true}),0);
 if(!funding&&!report.exceptions.some(e=>e.order_number===r.order_number)&&!report.undated.some(e=>e.order_number===r.order_number)&&full>0&&collected>=0&&collected<=full&&(r.refund_paid_amount!=null||Number(r.discount_total)===0)){
  merchandise=Math.round(u.cents(amount)*collected/full)/100;
  if(!r.restock)cost=0;else if(r.fifo_cost_total!=null)cost=Math.round(u.cents(r.fifo_cost_total)*collected/full)/100;
 }
 const [previous]=await db.query('SELECT e.*,r.fifo_cost_total original_return_cost,r.restock FROM refund_payment_evidence e JOIN order_returns r ON r.id=e.return_id WHERE r.order_id=? AND NOT EXISTS(SELECT 1 FROM refund_payment_reversals v WHERE v.evidence_id=e.id)',[r.order_id]);
 if(!funding&&merchandise!=null&&previous.every(p=>{const v=typeof p.evidence==='string'?JSON.parse(p.evidence):p.evidence;return v.merchandise_entitlement===full/100&&v.merchandise_collected===collected/100&&p.merchandise_reversal!=null;})){
  const prefix=previous.reduce((n,p)=>n+u.cents(p.amount),0),allocated=previous.reduce((n,p)=>n+u.cents(p.merchandise_reversal),0);
  merchandise=(Math.round((prefix+u.cents(amount))*collected/full)-allocated)/100;
  const stockReturns=previous.filter(p=>p.restock);if(r.restock&&cost!=null&&stockReturns.every(p=>p.original_return_cost!=null&&p.fifo_reversal!=null))cost=(Math.round((stockReturns.reduce((n,p)=>n+u.cents(p.original_return_cost),0)+u.cents(r.fifo_cost_total))*collected/full)-stockReturns.reduce((n,p)=>n+u.cents(p.fifo_reversal),0))/100;
 }
 if(funding){if(!funding.completed||disbursed)throw Error('Credit returns settle through exchange/balance reduction; cash refund is not permitted');merchandise=funding.merchandise_reversal;cost=funding.fifo_reversal;}
 const evidence={cash_method:cashMethod,disbursed_amount:disbursed,noncash_reference:input.noncash_reference||null,return_amount:amount,original_paid_evidence:r.refund_paid_amount,original_fifo:r.fifo_cost_total,restock:!!r.restock,merchandise_entitlement:full/100,merchandise_collected:collected/100,source_facts:sources.map(s=>s.key),policy:'Proportional collection recognition against original paid item and FIFO evidence; cash disbursement independently confirmed by owner. No historical costs or dates inferred.'};
 if(funding){Object.assign(evidence,{credit_return_funding:fundingRow.id,delivery_reversal:funding.delivery_reversal,source_facts:funding.source_facts,merchandise_entitlement:funding.previous_merchandise,merchandise_collected:funding.previous_collected_merchandise,policy:funding.policy});}
 const [saved]=await db.query('INSERT INTO refund_payment_evidence(return_id,method,account,business_date,amount,merchandise_reversal,fifo_reversal,evidence,reason,staff_id,request_key,payload_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[returnId,input.method,input.account.trim(),date,amount,merchandise,cost,JSON.stringify(evidence),reason,staff,key,hash]);if(!external)await db.commit();return {id:saved.insertId};
 }catch(e){if(!external)await db.rollback();throw e;}finally{if(!external)db.release();}}
async function reverse(id,input,staff){const db=await pool.getConnection();try{await db.beginTransaction();const [[e]]=await db.query("SELECT *,DATE_FORMAT(business_date,'%Y-%m-%d') original_date FROM refund_payment_evidence WHERE id=? FOR UPDATE",[id]);if(!e)throw Error('Evidence not found');const proof=typeof e.evidence==='string'?JSON.parse(e.evidence):e.evidence;if(proof?.credit_return_funding)throw Error('Internal credit-return evidence cannot be reversed alone; reconcile the linked debt, exchange and stock adjustment together');const date=u.date(input.business_date),reason=u.reason(input.reason);if(date<e.original_date)throw Error('Reversal date precedes the original refund evidence');const [[prior]]=await db.query("SELECT *,DATE_FORMAT(business_date,'%Y-%m-%d') date FROM refund_payment_reversals WHERE evidence_id=?",[id]);if(prior){if(prior.reason!==reason||prior.date!==date)throw Error('Different reversal already recorded');await db.commit();return {success:true};}await db.query('INSERT INTO refund_payment_reversals(evidence_id,business_date,reason,staff_id) VALUES(?,?,?,?)',[id,date,reason,staff]);await db.commit();return {success:true};}catch(e){await db.rollback();throw e;}finally{db.release();}}
module.exports={record,reverse};
