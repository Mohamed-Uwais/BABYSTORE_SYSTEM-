const {test}=require('node:test'),assert=require('node:assert/strict'),{pathToFileURL}=require('url'),path=require('path');
test('location consumption uses unassigned units then preserves exact remaining rack counts',async()=>{
 const positions=[{location_id:2,quantity:3},{location_id:3,quantity:2}],updates=[];const db={query:async(sql,params)=>{if(sql.startsWith('SELECT'))return [positions];updates.push(params);return [{}]}};
 await require('../src/services/batchLocations').consume(db,{id:1,quantity_remaining:7},4);assert.deepEqual(updates,[[2,1,2]]);
 await assert.rejects(require('../src/services/batchLocations').consume(db,{id:1,quantity_remaining:4},1),/exceed/);
});
test('CSV import accepts quoted SKU, BOM and zero prices; rejects malformed or unsupported fields',async()=>{
 const {parseStockCSV}=await import(pathToFileURL(path.resolve(__dirname,'../../frontend/src/utils/stockCSV.mjs')));
 assert.deepEqual(parseStockCSV('\uFEFFsku,counted_stock,retail_price\r\n"TOY,BLUE",3,0\r\n'),[{sku:'TOY,BLUE',counted_stock:3,retail_price:0}]);
 for(const bad of ['sku,counted_stock\n"open,1','sku,cost_price\nA,1','sku,counted_stock,counted_stock\nA,1,1','sku,counted_stock\nA,1,2'])assert.throws(()=>parseStockCSV(bad));
});
test('stock retry protection survives reload, does not persist raw amounts and confirms prior committed operations',async()=>{
 const {installInventorySafety}=await import(pathToFileURL(path.resolve(__dirname,'../../frontend/src/utils/inventorySubmission.mjs'))),slots=new Map(),storage={getItem:k=>slots.get(k)||null,setItem:(k,v)=>slots.set(k,v),removeItem:k=>slots.delete(k)};
 let fail=true,completed=false,keys=[];function client(){return {get:async()=>({data:{data:{completed}}}),post:async(url,body,config)=>{keys.push(config.headers['Idempotency-Key']);if(fail)throw Error('lost response');return {ok:true}},patch:async()=>({ok:true})}}
 let c=client();installInventorySafety(c,()=>12,()=>storage);await assert.rejects(c.post('/inventory/transfer',{quantity:3,reason:'Private stock evidence'}),/lost/);const saved=[...slots.values()][0];assert.ok(!saved.includes('Private'));assert.ok(!saved.includes('quantity'));
 c=client();installInventorySafety(c,()=>12,()=>storage);fail=false;await c.post('/inventory/transfer',{quantity:3,reason:'Private stock evidence'});assert.equal(keys[0],keys[1]);assert.equal(slots.size,0);
 fail=true;await assert.rejects(c.post('/inventory/transfer',{quantity:4}),/lost/);fail=false;await assert.rejects(c.post('/inventory/transfer',{quantity:5}),/unknown/);completed=true;await c.post('/inventory/transfer',{quantity:5});assert.equal(slots.size,0);
});
