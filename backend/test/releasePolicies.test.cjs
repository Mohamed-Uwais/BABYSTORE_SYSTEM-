const {test}=require('node:test'),assert=require('node:assert/strict');
function model(file,mocks){const path=require('path'),filename=path.resolve(__dirname,'../src/models',file),native=require('module').createRequire(filename),m={exports:{}};require('vm').runInThisContext('(function(require,module,exports){'+require('fs').readFileSync(filename,'utf8')+'\n})',{filename})(name=>Object.hasOwn(mocks,name)?mocks[name]:native(name),m,m.exports);return m.exports;}
test('local provider configuration cannot assert live transport, historical conversion or physical verification',()=>{
 const settings=model('releaseSettings.js',{'../config/db':{}});
 for(const value of [{courier_mode:'live'},{messaging_mode:'live'},{hardware_verified:true},{timezone:'UTC'},{currency:'USD'},{marketing_frequency_days:1},{credit_repeat_days:0}])assert.throws(()=>settings.validate(value));
 assert.deepEqual(settings.validate({courier_mode:'mock',reminders_enabled:true,credit_repeat_days:7}),{courier_mode:'mock',reminders_enabled:true,credit_repeat_days:7});
});
test('courier entitlement refuses to fabricate historical evidence or recognize pending order debt',async()=>{
 const register=require('../src/services/courierEntitlement');let queries=[];
 const pending={query:async sql=>{queries.push(sql);return [[{id:1,channel:'website',status:'pending'}]]}};await register(pending,1,1);assert.equal(queries.length,1);
 queries=[];const historical={query:async sql=>{queries.push(sql);if(sql.startsWith('SELECT * FROM orders'))return [[{id:1,channel:'website',status:'confirmed'}]];if(sql.includes('SELECT c.*'))return [[{id:1,code:'courier'}]];if(sql.includes('order_payments'))return [[{n:1}]];if(sql.includes('customer_ledger'))return [[{n:0}]];if(sql.includes('evidenced'))return [[{n:2,evidenced:1}]];throw Error('Historical data must not be mutated');}};
 await register(historical,1,1);assert.ok(!queries.some(q=>/INSERT|UPDATE/.test(q)));
});
test('unsupported bulk reconciliation cannot overwrite historical balances or stock',async()=>{
 const reports=model('reportModel.js',{'../config/db':{},'./financialEngine':{}});for(const fn of [reports.fixCreditBalances,reports.fixPointsBalances,reports.fixStockBalances])await assert.rejects(fn(),/disabled/);
});
test('receipt and operational responses remove nested FIFO recognition aliases without hiding discounts or payments',()=>{
 const {withoutCosts}=require('../src/utils/financialVisibility');
 assert.deepEqual(withoutCosts({discount_amount:50,website_receipts:[{amount:1200,recognized_fifo_cost:240,recognized_deduction_cost:20}],fifo_cost:300,next_fifo_cost:150,refunds:[{fifo_reversal:100}],gross_profit:200}),{discount_amount:50,website_receipts:[{amount:1200}],refunds:[{}]});
});
