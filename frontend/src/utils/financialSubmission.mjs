// Persist only an opaque request key and payload hash, never cash amounts/reasons.
export function financialSubmission(storage,scope){
 const name='littora.cash.pending.'+scope;
 const normalized=(day,action,body,reason)=>({day,action,body:action==='open'?{amount:Number(body.amount)}:action==='close'?{counted_cash:Number(body.counted_cash)}:{amount:Number(body.amount),...(body.reverses_id?{reverses_id:Number(body.reverses_id)}:{})},reason:reason.trim()});
 async function fingerprint(value){const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');}
 function pending(){try{return JSON.parse(storage().getItem(name)||'null')}catch{return null;}}
 function clear(key){const saved=pending();if(saved?.key===key)storage().removeItem(name);}
 return {pending,clear,
  async prepare(day,action,body,reason){const payload=normalized(day,action,body,reason),signature=await fingerprint(payload),saved=pending();if(saved&&saved.signature!==signature)throw Error('A previous cash submission for '+saved.day+' is unconfirmed. Refresh that date or retry unchanged before starting another.');const record=saved||{key:'cash-'+globalThis.crypto.randomUUID(),day,action,signature};try{storage().setItem(name,JSON.stringify(record));}catch{throw Error('Session storage is required to retain safe cash retry keys');}return {...record,payload:{...payload.body,reason:payload.reason}};},
  async confirm(state){const saved=pending();if(!saved||saved.day!==state.day)return false;const found=saved.action==='open'?state.opening&&await fingerprint(normalized(state.day,'open',{amount:state.opening.opening_cash},state.opening.reason))===saved.signature:[...(state.movements||[]),...(state.closings||[])].some(r=>r.request_key===saved.key);if(found)clear(saved.key);return !!found;}
 };
}
