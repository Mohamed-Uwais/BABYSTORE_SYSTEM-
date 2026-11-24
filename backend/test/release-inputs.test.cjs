const test=require('node:test'),assert=require('node:assert/strict');
const {validateVariant,discountType,sellingPrice}=require('../src/utils/variantInput');
const warranty=require('../src/utils/warranty');
test('canonical and legacy discount names preserve amount and percentage meanings',()=>{
 for(const [type,canonical,price] of [['fixed','amount',475],['amount','amount',475],['percentage','percent',375],['percent','percent',375],['none','none',500]]){
  const v={sku:'TEST',retail_price:500,discount_type:type,discount_value:25};
  validateVariant(v);assert.equal(discountType(type),canonical);assert.equal(sellingPrice(v),price);
 }
 assert.equal(sellingPrice({retail_price:10,discount_type:'amount',discount_value:25}),0);
 assert.throws(()=>validateVariant({sku:'T',retail_price:500,discount_type:'percent',discount_value:101}));
});
test('warranty policy stays unresolved and serials validate per unit',()=>{
 assert.equal(warranty.terms({duration_months:12}).start_policy,null);
 for(const policy of ['sale','delivery','collection'])assert.equal(warranty.terms({duration_months:12,start_policy:policy}).start_policy,policy);
 assert.throws(()=>warranty.terms({duration_months:true}));
 assert.throws(()=>warranty.terms({duration_months:12,start_policy:'assumed'}));
 assert.throws(()=>warranty.serials(['A',' A '],2,true));
 assert.throws(()=>warranty.serials([],1,true));
 assert.deepEqual(warranty.serials([' A ','B'],2,true),['A','B']);
 assert.deepEqual(warranty.serials([],2,false),[]);
});
