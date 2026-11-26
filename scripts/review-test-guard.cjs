const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const protocol=require('../backend/src/middleware/reviewIsolation');
const root=path.resolve(__dirname,'..'),api='http://127.0.0.1:15222',web='http://127.0.0.1:15223';
function guardedFetch(raw,key,expected){
 const headers=(method,url,base)=>{const h=new Headers(base),nonce=crypto.randomBytes(16).toString('hex');h.set('X-Littora-Review-Test','1');h.set('X-Littora-Review-Nonce',nonce);h.set('X-Littora-Review-Proof',protocol.sign(key,protocol.message(method,url.pathname+url.search,nonce)));return {h,nonce};};
 async function attest(){const u=new URL(api+'/api/review-identity'),{h,nonce}=headers('GET',u);const r=await raw(u,{headers:h,redirect:'error'});if(r.status!==200)throw Error('Review API attestation unavailable; no test mutations allowed');const j=await r.json();assert.deepEqual(j.identity,expected,'Actual API database does not match independently checked local database');assert.equal(j.proof,protocol.sign(key,nonce+'\n'+JSON.stringify(j.identity)),'Invalid API identity proof');}
 const fetch=async(input,options={})=>{if(typeof input!=='string'&&!(input instanceof URL))throw Error('Explicit review URL required');const u=new URL(input);if(u.origin!==api&&u.origin!==web||u.username||u.password)throw Error('Non-review HTTP target refused');const method=(options.method||'GET').toUpperCase();if(u.origin===web&&!['GET','HEAD'].includes(method))throw Error('Website mutations require the attested API');await attest();const {h}=headers(method,u,options.headers);const r=await raw(u,{...options,method,headers:h,redirect:'error'});if(r.redirected||r.status>=300&&r.status<400)throw Error('HTTP redirects forbidden in review tests');return r;};
 return {fetch,attest};
}
let started;
async function ready(){if(started)return started;started=(async()=>{
 if(process.env.LITTORA_REVIEW_TESTS!=='1')throw Error('Set LITTORA_REVIEW_TESTS=1 explicitly; test mutation refused');
 const file=path.join(root,'.print-test/review-api.key');try{fs.writeFileSync(file,crypto.randomBytes(32).toString('hex'),{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}
 const key=fs.readFileSync(file,'utf8').trim();assert.match(key,/^[a-f0-9]{64}$/);
 const password=fs.readFileSync(path.join(root,'.print-test/client.cnf'),'utf8').match(/^password=(.+)$/m)[1].trim();
 const db=await require('../backend/node_modules/mysql2/promise').createConnection({host:'127.0.0.1',port:13323,database:'littora_print_test',user:'root',password});
 let expected;try{expected=await protocol.identity(db,{PRINT_REVIEW:'1',DB_HOST:'127.0.0.1',DB_PORT:'13323',DB_NAME:'littora_print_test',PORT:'15222'});}finally{await db.end();}
 const gate=guardedFetch(globalThis.fetch.bind(globalThis),key,expected);await gate.attest();globalThis.fetch=gate.fetch;
 })();return started;}
module.exports={ready,guardedFetch};
