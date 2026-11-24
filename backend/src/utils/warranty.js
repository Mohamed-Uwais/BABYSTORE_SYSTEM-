function terms(value){
 if(value==null||value==='')return null;
 const v=typeof value==='string'?JSON.parse(value):value;
 if(!v||typeof v!=='object'||Array.isArray(v)||typeof v.duration_months==='boolean'||!Number.isSafeInteger(Number(v.duration_months))||Number(v.duration_months)<1||Number(v.duration_months)>600)throw Error('Warranty duration must be 1–600 whole months');
 if(v.start_policy!=null&&!['sale','delivery','collection'].includes(v.start_policy))throw Error('Choose a supported warranty start policy or leave it unresolved');
 for(const key of ['provider','coverage','exclusions'])if(v[key]!=null&&(typeof v[key]!=='string'||v[key].length>2000))throw Error('Warranty text must fit 2000 characters');
 if(v.serial_required!=null&&typeof v.serial_required!=='boolean')throw Error('Warranty serial requirement must be true or false');
 return {duration_months:Number(v.duration_months),provider:v.provider||'',coverage:v.coverage||'',exclusions:v.exclusions||'',serial_required:!!v.serial_required,start_policy:v.start_policy||null};
}
function serials(value,quantity,required){
 const list=value??[];
 if(!Array.isArray(list)||list.some(s=>typeof s!=='string'||!s.trim()||s.trim().length>100)||new Set(list.map(s=>s.trim())).size!==list.length)throw Error('Serial numbers must be distinct non-empty values (maximum 100 characters)');
 if((required&&list.length!==quantity)||list.length>quantity)throw Error('Enter one serial number per warranted unit');
 return list.map(s=>s.trim());
}
module.exports={terms,serials};
