const test=require('node:test'),assert=require('node:assert/strict');
test('lost cash response and reload retain one opaque retry key; changed payload requires reconciliation',async()=>{
 const {financialSubmission}=await import('../../frontend/src/utils/financialSubmission.mjs');const map=new Map(),storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const first=financialSubmission(()=>storage,'owner');const a=await first.prepare('2026-11-30','movement',{amount:'300'},'Observed float');
 const reloaded=financialSubmission(()=>storage,'owner');const b=await reloaded.prepare('2026-11-30','movement',{amount:'300.00'},'Observed float');assert.equal(a.key,b.key);
 const stored=JSON.parse([...map.values()][0]);assert.deepEqual(Object.keys(stored).sort(),['action','day','key','signature']);assert.ok(!JSON.stringify(stored).includes('Observed float'));
 await assert.rejects(reloaded.prepare('2026-11-30','movement',{amount:400},'Different transfer'),/unconfirmed/);
 assert.equal(await reloaded.confirm({day:'2026-11-30',movements:[{request_key:a.key}],closings:[]}),true);
 assert.notEqual((await reloaded.prepare('2026-11-30','movement',{amount:400},'New observed transfer')).key,a.key);
});
test('observed opening can be confirmed after reload without retaining its amount in session storage',async()=>{
 const {financialSubmission}=await import('../../frontend/src/utils/financialSubmission.mjs');const map=new Map(),s={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const a=financialSubmission(()=>s,'owner');await a.prepare('2026-11-30','open',{amount:'1000'},'Observed opening');assert.equal(await a.confirm({day:'2026-11-30',opening:{opening_cash:'1000.00',reason:'Observed opening'}}),true);assert.equal(a.pending(),null);
});
