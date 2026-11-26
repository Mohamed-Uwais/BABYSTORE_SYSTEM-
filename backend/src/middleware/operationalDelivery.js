// Delivery staff retain operational history, never a second unrestricted sales API.
module.exports=(req,res,next)=>{
 if(require('./salesScope').unrestricted(req.user))return next();
 const strip=value=>{if(Array.isArray(value))return value.map(strip);if(!value||typeof value!=='object'||value instanceof Date)return value;return Object.fromEntries(Object.entries(value).filter(([key])=>key!=='payments'&&!/(^|_)(amount|total|fee|price|cost|profit|margin|revenue|balance|tendered|change)(_|$)/i.test(key)).map(([key,v])=>[key,strip(v)]));};
 const json=res.json.bind(res);res.json=value=>json(strip(value));next();
};
