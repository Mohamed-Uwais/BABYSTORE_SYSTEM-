function calculate(grams,packaging,first,additional){
 for(const [value,name] of [[grams,'Product weight'],[packaging,'Packaging weight']])if(value==null||value===''||typeof value==='boolean'||!Number.isSafeInteger(Number(value))||Number(value)<0)throw Error(name+' must be specified in whole grams');
 if(Number(grams)<=0)throw Error('Product weight is missing');
 for(const value of [first,additional])if(value==null||value===''||typeof value==='boolean'||!Number.isFinite(Number(value))||Number(value)<0||Math.abs(Number(value)*100-Math.round(Number(value)*100))>0.000001)throw Error('Delivery rates must be non-negative amounts with at most two decimal places');
 const total=Number(grams)+Number(packaging),kg=Math.max(1,Math.floor(total/1000)+(total%1000>300?1:0));
 return {product_grams:Number(grams),packaging_grams:Number(packaging),total_grams:total,billable_kg:kg,first_kg:Number(first),additional_kg:Number(additional),total_fee:(Math.round(Number(first)*100)+(kg-1)*Math.round(Number(additional)*100))/100,rounding:'remainder <=300g down; >300g up; minimum 1kg'};
}
module.exports={calculate};
