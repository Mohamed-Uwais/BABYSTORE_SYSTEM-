// Test attestation is available only on the explicit isolated review runtime.
// A normal/production API refuses marked test requests before any route handler.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../..'),keyFile=path.join(root,'.print-test/review-api.key');
const normalize=p=>path.resolve(p).replace(/\\/g,'/').replace(/\/$/,'').toLowerCase();
const sign=(key,text)=>crypto.createHmac('sha256',key).update(text).digest('hex');
const message=(method,url,nonce)=>['littora-isolated-review-v1',method,url,nonce].join('\n');
function configured(env){return env.PRINT_REVIEW==='1'&&env.DB_HOST==='127.0.0.1'&&env.DB_PORT==='13323'&&env.DB_NAME==='littora_print_test'&&env.PORT==='15222';}
async function identity(db,env=process.env){
 if(!configured(env))throw Error('Not an explicitly allowed isolated review API');
 const [[r]]=await db.query('SELECT DATABASE() db,@@server_uuid server_uuid,@@port port,@@datadir datadir');
 if(r.db!=='littora_print_test'||Number(r.port)!==13323||normalize(r.datadir)!==normalize(path.join(root,'.print-test/api-data'))||!r.server_uuid)throw Error('Review API database identity mismatch');
 return {environment:'littora-isolated-review-v1',database:r.db,server_uuid:r.server_uuid,port:Number(r.port),datadir:normalize(r.datadir)};
}
function middleware(db,{env=process.env,readKey=()=>fs.readFileSync(keyFile,'utf8').trim()}={}){return async(req,res,next)=>{
 if(req.path!=='/api/review-identity'&&!req.get('X-Littora-Review-Test'))return next();
 try{
  if(!configured(env)||req.get('X-Littora-Review-Test')!=='1')throw Error('Review requests unavailable');
  const nonce=req.get('X-Littora-Review-Nonce')||'',proof=req.get('X-Littora-Review-Proof')||'',key=readKey();
  if(!/^[a-f0-9]{64}$/.test(key)||!/^[a-f0-9]{32}$/.test(nonce)||!/^[a-f0-9]{64}$/.test(proof))throw Error('Missing private review proof');
  const expected=sign(key,message(req.method,req.originalUrl,nonce));
  if(!crypto.timingSafeEqual(Buffer.from(proof,'hex'),Buffer.from(expected,'hex')))throw Error('Invalid review proof');
  const actual=await identity(db,env);
  if(req.path==='/api/review-identity')return res.set('Cache-Control','no-store').json({identity:actual,proof:sign(key,nonce+'\n'+JSON.stringify(actual))});
  next();
 }catch{res.status(403).json({message:'Isolated review identity/proof required; test request refused'});}
};}
module.exports={middleware,identity,configured,sign,message,normalize};
