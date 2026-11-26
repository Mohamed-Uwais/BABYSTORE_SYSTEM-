const test=require('node:test'),assert=require('node:assert/strict');
const {optionalNumber,validateVariant}=require('../src/utils/variantInput');
test('saved fixed/percentage meanings match canonical amount/percent without applying purchase costs as sale discounts',()=>{
 const {sellingPrice,discountType}=require('../src/utils/variantInput');
 for(const type of ['fixed','amount'])assert.equal(sellingPrice({retail_price:500,discount_type:type,discount_value:100,cost_price:350}),400);
 for(const type of ['percentage','percent'])assert.equal(sellingPrice({retail_price:500,discount_type:type,discount_value:20,cost_price:350}),400);
 assert.equal(discountType('fixed'),'amount');assert.equal(discountType('percentage'),'percent');
});
test('SKU and retail price required while omitted cost remains unknown',()=>{
 assert.doesNotThrow(()=>validateVariant({sku:'SKU',retail_price:0}));
 assert.equal(optionalNumber('','Cost'),null);
 assert.equal(optionalNumber(0,'Cost'),0);
 assert.throws(()=>validateVariant({sku:'SKU'}));
 assert.throws(()=>validateVariant({sku:' ',retail_price:1}));
});
test('optional supplied values still reject invalid prices and fractional stock',()=>{
 for(const extra of [{cost_price:-1},{weight_grams:1.5},{current_stock:-1},{retail_price:true},{discount_type:'percentage',discount_value:101}])assert.throws(()=>validateVariant({sku:'SKU',retail_price:500,...extra}));
});
