const test=require('node:test'),assert=require('node:assert/strict');
const {reconcile,cents,date,reason}=require('../src/utils/cashReconciliation');
const summarize=require('../src/utils/unifiedCollections');
test('cash closing uses retained cash, refunds, expenses, purchases and signed drawer movements only',()=>{
 const result=reconcile(1000,[{method:'cash',business_received:4675,cash_tendered:5000},{method:'cash',business_received:200},{method:'bank_transfer',business_received:700},{method:'cash',business_received:-500},{method:'cash',business_received:-50},{method:'cash',business_received:-25}],[{amount:300},{amount:-100}]);
 assert.equal(result.expected_cash,5500);assert.equal(result.cash_activity,4300);assert.equal(result.drawer_movements,200);
});
test('unknown opening and historical refund disbursement do not become assumed cash balances',()=>{
 assert.equal(reconcile(null,[],[]).expected_cash,null);
 assert.equal(reconcile(0,[{cash_unknown:true,source:'Historical return',key:'unknown'}],[]).expected_cash,null);
 assert.throws(()=>cents(''));assert.throws(()=>cents(1.001));assert.throws(()=>cents(true));assert.throws(()=>date('2026-02-30'));assert.throws(()=>reason(' '));
});
test('refund and its reversal negate original frozen revenue/cost on their business dates',()=>{
 const rows=summarize([{key:'sale',date:'2026-11-25',business_received:500,merchandise_received:500,fifo_cost:100},{key:'refund',date:'2026-11-27',method:'cash',business_received:-500,merchandise_received:-500,fifo_cost:-100,refunds:500},{key:'reverse',date:'2026-11-28',method:'cash',business_received:500,merchandise_received:500,fifo_cost:100,refunds:-500}]).days;
 assert.equal(rows.find(d=>d.date==='2026-11-27').gross_profit,-400);assert.equal(rows.find(d=>d.date==='2026-11-28').gross_profit,400);
});
test('noncash return credit settles replacement merchandise without inventing business cash',()=>{
 const {counterCollections}=require('../src/utils/counterCollections');const rows=counterCollections({grand_total:800,delivery_fee:0,fifo_cost_total:200},[{id:1,payment_method:'cash',amount:500},{id:2,payment_method:'return_credit',amount:300}]);
 assert.equal(rows[0].recognized_fifo_cost,125);assert.equal(rows[1].recognized_fifo_cost,75);assert.equal(rows[1].merchandise_amount,300);
});
test('undated historical receipts cannot appear in every day or fabricate business receipt dates',()=>{
 const r=summarize([{key:'undated',date:null,business_received:5500,merchandise_received:4900,fifo_cost:null},{key:'dated',date:'2026-11-25',business_received:100,merchandise_received:100,fifo_cost:20}],{from:'2026-11-25',to:'2026-11-25'});
 assert.equal(r.days.length,1);assert.equal(r.days[0].business_received,100);assert.equal(r.undated.length,1);assert.equal(r.undated[0].date,null);
 assert.equal(summarize([{key:'a',date:null,business_received:100}],{from:'2026-11-28',to:'2026-11-28'}).days.length,0);
});
test('later credit collection includes already-applied return credit in the FIFO rounding prefix',()=>{
 const {counterCollections}=require('../src/utils/counterCollections'),collectionCost=require('../src/utils/collectionCost');
 const initial=counterCollections({grand_total:0.02,delivery_fee:0,fifo_cost_total:0.01},[{payment_method:'return_credit',amount:0.01}]);
 const later=collectionCost(0.01,0.02,0.01,initial.map(r=>({amount:r.merchandise_amount,recognized_fifo_cost:r.recognized_fifo_cost})));
 assert.equal(initial[0].recognized_fifo_cost+later,0.01);assert.equal(later,0);
});
