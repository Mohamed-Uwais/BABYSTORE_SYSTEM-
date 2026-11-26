const test=require('node:test'),assert=require('node:assert/strict');
const summarize=require('../src/utils/unifiedCollections');
const {counterCollections}=require('../src/utils/counterCollections');
test('counter split receipts allocate delivery and FIFO cost without treating tender as retained cash',()=>{
 const rows=counterCollections({grand_total:5500,delivery_fee:600,fifo_cost_total:2000},[{payment_method:'cash',amount:3000,cash_tendered:5000},{payment_method:'card',amount:2500},{payment_method:'pay_later',amount:0}]);
 assert.equal(rows.reduce((n,r)=>n+Math.round(r.merchandise_amount*100),0),490000);
 assert.equal(rows.reduce((n,r)=>n+Math.round(r.recognized_fifo_cost*100),0),200000);
});
test('courier header money counted once; retained delivery excluded; fees separated',()=>{
 const day='2026-11-23';const r=summarize([{key:'receipt',date:day,business_received:4800,unapplied_change:4800},{key:'allocation',date:day,merchandise_received:4800,noncash_settled:100,courier_fees:100,retained_delivery:600,fifo_cost:2000,unapplied_change:-4800}]).days[0];
 assert.equal(r.business_received,4800);assert.equal(r.merchandise_settled,4900);assert.equal(r.gross_profit,2900);assert.equal(r.net_after_recorded_expenses,2800);assert.equal(r.unapplied_change,0);
});
test('unapplied allocation creates income attribution but no second money receipt',()=>{
 const r=summarize([{key:'receipt',date:'2026-11-20',business_received:5000,unapplied_change:5000},{key:'allocation',date:'2026-11-20',merchandise_received:4900,unapplied_change:-4900,fifo_cost:2000}]).days[0];
 assert.equal(r.business_received,5000);assert.equal(r.unapplied_change,100);
});
test('unknown cost and unresolved return suppress definitive net; duplicate facts rejected',()=>{
 const event={key:'a',date:'2026-11-20',merchandise_received:100,fifo_cost:null};assert.equal(summarize([event]).days[0].gross_profit,null);
 assert.equal(summarize([{...event,fifo_cost:50,needs_reconciliation:true}]).days[0].net_after_recorded_expenses,null);
 assert.throws(()=>summarize([event,event]),/Duplicate/);
});
test('business-retained delivery income contributes to net separately; courier-retained delivery never becomes income',()=>{
 const r=summarize([{key:'sale',date:'2026-11-26',business_received:5500,merchandise_received:4900,delivery_received:600,fifo_cost:2000},{key:'own-delivery',date:'2026-11-26',business_received:-400,expenses:400},{key:'external-retained',date:'2026-11-26',retained_delivery:600}]).days[0];assert.equal(r.gross_profit,2900);assert.equal(r.net_after_recorded_expenses,3100);assert.equal(r.business_received,5100);
});
