const hash=value=>require('crypto').createHash('sha256').update(JSON.stringify(value)).digest('hex');
function date(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw Error('Enter a valid business date');return value;}
function cents(value,{signed=false}={}){const n=Number(value),c=Math.round(n*100);if(value==null||value===''||typeof value==='boolean'||!Number.isSafeInteger(c)||Math.abs(n*100-c)>0.000001||(!signed&&c<0))throw Error('Enter a valid amount with at most two decimals');return c;}
function reason(value){if(typeof value!=='string'||!value.trim()||value.length>500)throw Error('An audit explanation of 1–500 characters is required');return value.trim();}
function reconcile(opening,events,movements){
 const cash=events.filter(e=>e.method==='cash').reduce((n,e)=>n+cents(e.business_received??0,{signed:true}),0);
 const moved=movements.reduce((n,m)=>n+cents(m.amount,{signed:true}),0);
 const unknown=events.filter(e=>e.cash_unknown||(e.business_received&&!e.method));
 return {cash_activity:cash/100,drawer_movements:moved/100,expected_cash:opening==null||unknown.length?null:(cents(opening)+cash+moved)/100,unresolved_cash:unknown.map(e=>({key:e.key,source:e.source,order_number:e.order_number}))};
}
module.exports={date,cents,reason,reconcile,hash};
