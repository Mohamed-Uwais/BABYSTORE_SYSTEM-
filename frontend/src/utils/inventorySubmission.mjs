// Retain only opaque keys and hashes across reload; never store financial payloads.
export function installInventorySafety(client,scope,storage=()=>sessionStorage){
 const active=new Map(),matches=(method,url)=>method==='patch'?/^\/purchase-orders\/\d+\/receive$/.test(url):method==='put'?/^\/operations\/customers\/\d+\/preferences$/.test(url):/^\/inventory\/(transfer|quarantine|locations|import|cost-evidence|unlinked-return|unlinked-return-reversal|return-disposition|batch-metadata|batch-hold)$/.test(url)||/^\/purchase-orders\/\d+\/(late-cost|obligation-adjustment)$/.test(url)||url==='/insights/import/products'||/^\/operations\/(courier-customer-payment|due-date|archives|supplier-references|website-collections|shipments(?:\/retry)?)$/.test(url);
 for(const method of ['post','patch','put']){if(typeof client[method]!=='function')continue;const send=client[method].bind(client);client[method]=(url,body,config={})=>{
 if(!matches(method,url))return send(url,body,config);const user=scope(),slot='littora.inventory.pending.'+user,payload=JSON.stringify([method,url,body]);const running=active.get(user);if(running){if(running.payload!==payload)return Promise.reject(Error('Wait for the current stock operation'));return running.promise;}
 const promise=(async()=>{const signature=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload)))).map(v=>v.toString(16).padStart(2,'0')).join('');let saved;try{saved=JSON.parse(storage().getItem(slot)||'null')}catch{throw Error('Session storage is required for safe stock retries')}
 if(saved&&saved.signature!==signature){const status=await client.get('/inventory/submissions/'+encodeURIComponent(saved.key));if(!status.data.data?.completed)throw Error('Previous stock operation outcome is unknown. Retry unchanged before starting another.');storage().removeItem(slot);saved=null;}
 const record=saved||{key:'stock-'+crypto.randomUUID(),signature};try{storage().setItem(slot,JSON.stringify(record))}catch{throw Error('Cannot retain stock retry key')}
 try{const result=await send(url,body,{...config,headers:{...config.headers,'Idempotency-Key':record.key}});storage().removeItem(slot);return result;}catch(e){if(e.response?.status>=400&&e.response.status<500)storage().removeItem(slot);throw e;}
 })().finally(()=>active.delete(user));active.set(user,{payload,promise});return promise;
 };}
}
