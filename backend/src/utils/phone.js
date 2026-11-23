function normalizeMobile(value){
 if(typeof value!=='string')throw Object.assign(Error('Enter a valid Sri Lankan mobile number'),{status:400});
 let number=value.trim().replace(/[\s()-]/g,'');
 if(/^\+?947\d{8}$/.test(number))number='0'+number.replace(/^\+?94/,'');
 else if(/^7\d{8}$/.test(number))number='0'+number;
 if(!/^07\d{8}$/.test(number))throw Object.assign(Error('Use 07XXXXXXXX, 7XXXXXXXX, +947XXXXXXXX or 947XXXXXXXX'),{status:400});
 return number;
}
function mobileAliases(value){const local=normalizeMobile(value);return [local,local.slice(1),'94'+local.slice(1),'+94'+local.slice(1)];}
module.exports={normalizeMobile,mobileAliases};
