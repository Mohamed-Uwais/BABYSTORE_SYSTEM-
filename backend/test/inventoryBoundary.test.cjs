const test=require('node:test'),assert=require('node:assert/strict');
const boundary=require('../src/services/inventoryBoundary');
function db(state,entry){return {query:async sql=>sql.startsWith('SELECT * FROM inventory_cutover')?[[{id:1,activated_at:'2026-11-30 00:00:00',legacy_batch_max:100,legacy_order_max:50,legacy_return_lot_max:20,legacy_exception_max:10,...state}]]:sql.includes('FROM inventory_opening_entries')?[entry?[entry]:[]]:assert.fail('Unexpected query')};}
test('opening pending and unknown-cost items cannot be sold; old quantities do not establish readiness',async()=>{
 for(const entry of [null,{state:'awaiting_cost'}])await assert.rejects(boundary.assertReady(db({},entry),7),{code:'OPENING_INVENTORY_PENDING',status:409});
 await boundary.assertReady(db({sales_paused:0},{state:'ready'}),7);
});
test('ready opening stock remains blocked while cutover maintenance is paused',async()=>{
 await assert.rejects(boundary.assertReady(db({sales_paused:1},{state:'ready'}),7),{status:503});
 await boundary.assertReady(db({activated_at:null}),7);
});
test('legacy batch edits and pre-boundary saleable return restoration are refused',async()=>{
 await assert.rejects(boundary.assertBatch(db({}),100),/historical evidence/);await boundary.assertBatch(db({}),101);
 await assert.rejects(boundary.assertCurrentOrder(db({}),50),/quarantine/);await boundary.assertCurrentOrder(db({}),51);
 await assert.rejects(boundary.assertCurrentLot(db({}),'return',20),/cannot also be released/);await boundary.assertCurrentLot(db({}),'return',21);
});
test('maintenance rejects unrelated writes but preserves reads/login and passes owner-entry routes to authentication',async()=>{
 const middleware=require('../src/middleware/inventoryOpening')(db({sales_paused:1}));let passed=0;const response={status(n){this.code=n;return this},json(v){this.body=v}};
 await middleware({method:'POST',path:'/api/orders/checkout'},response,()=>passed++);assert.equal(response.code,503);assert.equal(passed,0);
 for(const request of [{method:'GET',path:'/api/orders/1'},{method:'POST',path:'/api/auth/login'},{method:'POST',path:'/api/inventory/opening/entry'}])await middleware(request,response,()=>passed++);assert.equal(passed,3);
});
test('rehearsal rejects a production environment before any database connection',async()=>{
 await assert.rejects(require('../../scripts/rehearse-inventory-boundary.cjs').run({environment:'production'},null,null,null),/Production targets refused/);
});
