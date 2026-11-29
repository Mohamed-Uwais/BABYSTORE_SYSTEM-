const test=require('node:test'),assert=require('node:assert/strict');
const h=require('../src/services/historicalReconciliation');
test('held profit allocation is suppressed but evidenced cash remains a separate receipt',()=>{
 const hold={id:7,evidence:{order_number:'SYNTHETIC'}};
 const [fact]=h.filterFacts([{key:'receipt:1',date:'2026-11-29',order_number:'SYNTHETIC',method:'cash',business_received:500,merchandise_received:450,delivery_received:50,fifo_cost:200}], [hold]);
 assert.equal(fact.business_received,500);assert.equal(fact.unapplied_change,500);assert.equal(fact.fifo_cost,null);assert.equal(fact.merchandise_received,undefined);assert.equal(fact.needs_reconciliation,true);
 const sum=require('../src/utils/unifiedCollections')([fact]);assert.equal(sum.days[0].gross_profit,null);
});
test('shared customer/courier account is held without deleting either obligation',async()=>{
 const original={order:{id:1,customer_id:25},ledger:[{customer_id:25},{customer_id:25}]};
 const evidence={version:1,state:'unresolved',order_id:1,account_ids:[25],original};
 const db={query:async sql=>sql.includes('inventory_operations')?[[{evidence,request_hash:h.hash(evidence)}]]:[[ {customer_id:25} ]]};
 await assert.rejects(h.assertClear(db,{orderIds:[99]}),e=>e.status===409);
 await assert.rejects(h.assertClear(db,{customerIds:[25]}),e=>e.code==='HISTORICAL_FINANCIAL_HOLD');
 await h.assertClear(db,{customerIds:[26]});assert.equal(original.ledger.length,2);
});
test('canonical evidence hash is stable across JSON key order and changes for financial edits',()=>{
 assert.equal(h.hash({amount:'10.00',id:1}),h.hash({id:1,amount:'10.00'}));
 assert.notEqual(h.hash({amount:'10.00',id:1}),h.hash({amount:'11.00',id:1}));
});
test('MySQL numeric-coercion identifiers cannot bypass a financial hold',async()=>{
 const db={query:async()=>{throw Error('Invalid IDs must fail before any database read')}};
 for(const id of ['25abc','25.0','2.5e1',{},'9007199254740993'])await assert.rejects(h.assertClear(db,{customerIds:[id]}),e=>e.status===400);
});
