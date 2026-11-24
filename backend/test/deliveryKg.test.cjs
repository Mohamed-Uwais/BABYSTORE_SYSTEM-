const test=require('node:test'),assert=require('node:assert/strict');
const {calculate}=require('../src/utils/deliveryKg');
test('300g boundary and minimum kilogram include packaging before rounding',()=>{
 for(const [g,p,kg,fee] of [[1,0,1,600],[300,0,1,600],[301,0,1,600],[1300,0,1,600],[1301,0,2,700],[1280,20,1,600],[1281,20,2,700],[2300,0,2,700],[2301,0,3,800]]){const q=calculate(g,p,600,100);assert.equal(q.billable_kg,kg);assert.equal(q.total_fee,fee);}
});
test('missing weights/packaging and invalid rates require attention',()=>{
 for(const g of [null,undefined,'',0,-1,1.5])assert.throws(()=>calculate(g,0,600,100));
 for(const p of [null,undefined,'',-1,1.5])assert.throws(()=>calculate(1000,p,600,100));
 assert.equal(calculate(1301,0,0,0).total_fee,0);
 assert.throws(()=>calculate(1000,0,-1,100));
});
test('pickup and delivery have distinct sequential endings; old completed orders remain unresolved',()=>{
 const {sequence,fulfilment}=require('../src/services/orderProgress');
 assert.deepEqual(sequence('pickup'),['placed','confirmed','processing','packed','collected']);
 assert.deepEqual(sequence('self_delivery'),['placed','confirmed','processing','packed','shipped','delivered']);
 assert.equal(fulfilment({status:'completed'}),'review_required');
 assert.equal(fulfilment({status:'completed',fulfilment_status:'confirmed'}),'confirmed');
});
