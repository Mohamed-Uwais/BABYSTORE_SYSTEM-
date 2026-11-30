// Explicit target only: no .env discovery and no default database or credentials.
// Check is read-only. --record writes baseline evidence only after every gate passes.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const normalize=ddl=>ddl.replace(/AUTO_INCREMENT=\d+\s*/g,'').replace(/\s+/g,' ').trim();
// SHOW CREATE may omit CHARACTER SET when a column inherits this table encoding.
// Add only the redundant clause, never remove an explicit charset/collation/type.
function inheritedCharsetDDL(ddl,hints){
 const lines=ddl.split(/\r?\n/),options=lines.find(l=>/^\)\s+ENGINE=/.test(l));
 if(!options||! /\bDEFAULT CHARSET=utf8mb4\b/.test(options)||! /\bCOLLATE=utf8mb4_unicode_ci\b/.test(options))return ddl;
 return lines.map(line=>{
  const column=line.match(/^\s*`([^`]+)`\s/);if(!column||hints&&hints[column[1]]!==true)return line;
  // Lex outside strings, quoted identifiers and type-argument parentheses.
  const tokens=[];let quote=null,depth=0;
  for(let i=0;i<line.length;i++){
   const c=line[i];if(quote){if(c==='\\'){i++;continue;}if(c===quote){if(line[i+1]===quote){i++;continue;}quote=null;}continue;}
   if(c==="'"||c==='"'||c==='`'){quote=c;continue;}if(c==='('){depth++;continue;}if(c===')'){depth--;continue;}
   if(!depth&&/[A-Za-z_]/.test(c)){const start=i;while(i+1<line.length&&/[A-Za-z0-9_]/.test(line[i+1]))i++;tokens.push({word:line.slice(start,i+1),start});}
  }
  const at=tokens.findIndex(t=>t.word==='COLLATE');if(at<0||tokens[at+1]?.word!=='utf8mb4_unicode_ci'||tokens.slice(0,at).some(t=>t.word==='CHARACTER'||t.word==='CHARSET'))return line;
  const i=tokens[at].start;return line.slice(0,i)+'CHARACTER SET utf8mb4 '+line.slice(i);
 }).join('\n');
}
function matchesReviewedDDL(table,ddl,expectedHash,hints){
 if(ddl.match(/^\s*CREATE TABLE `([^`]+)`/)?.[1]!==table)return false;
 if(sha(normalize(ddl))===expectedHash)return true;
 // Target hints preserve mixed explicit/inherited column rendering after ALTER.
 if(hints&&sha(normalize(inheritedCharsetDDL(ddl,hints)))===expectedHash)return true;
 if(sha(normalize(inheritedCharsetDDL(ddl)))===expectedHash)return true;
 // Only this frozen target: re-adding MySQL's replaced FK-support index puts
 // supplier_id last. Move that exact non-unique index to its reviewed position.
 // All columns, other indexes, FKs and options must still match the full hash.
 if(table==='purchase_orders'&&expectedHash==='2c21d8c46bbd7e6a660d0fd371fc90a3800cf7f2b5e4c2d446b4c0257a8ca312'){
  const lines=ddl.split(/\r?\n/),indexes=lines.filter(l=>l.trim()==='KEY `supplier_id` (`supplier_id`),');
  if(indexes.length!==1)return false;
  const ordered=lines.filter(l=>l!==indexes[0]),at=ordered.findIndex(l=>l.trim()==='KEY `created_by` (`created_by`),');
  if(at<0)return false;
  ordered.splice(at,0,indexes[0]);const candidate=ordered.join('\n');
  return [candidate,inheritedCharsetDDL(candidate,hints),inheritedCharsetDDL(candidate)].some(d=>sha(normalize(d))===expectedHash);
 }
 return false;
}
async function run(config,manifest,{record=false,source=false}={}){
 if(source&&record)throw Error('--source is read-only and cannot be combined with --record');
 if(!config.host||!config.port||!config.database||!config.user)throw Error('Explicit host, port, database and user required');
 if(!Array.isArray(manifest.expected_schema)||!manifest.expected_schema.length)throw Error('Reviewed schema contract missing');
 const files=manifest.files.filter(f=>f.file.startsWith('database/migrations/'));
 for(const file of files)if(sha(fs.readFileSync(path.join(root,file.file)))!==file.sha256)throw Error('Migration changed since review: '+file.file);
 const db=await require(path.join(root,'backend/node_modules/mysql2/promise')).createConnection({...config,multipleStatements:false});
 let locked=false;
 try{
   if(record){const [[lock]]=await db.query("SELECT GET_LOCK('littora:reviewed-baseline',10) acquired");if(Number(lock.acquired)!==1)throw Error('Another baseline is running');locked=true;}
   const contract=source?manifest.source_schema:manifest.expected_schema;
   if(!Array.isArray(contract)||!contract.length)throw Error('Source schema contract missing; repeat local rehearsal');
   if(source){
     const [tables]=await db.query('SHOW FULL TABLES');
     if(tables.length!==contract.length)throw Error('Source table inventory differs from reviewed snapshot');
     const [[defaults]]=await db.query('SELECT @@collation_database collation');
     if(defaults.collation!=='utf8mb4_unicode_ci')throw Error('Database default collation differs from local rehearsal; review and repeat rehearsal');
   }
   for(const expected of contract){
     let rows;try{[rows]=await db.query('SHOW CREATE TABLE `'+expected.table+'`');}catch{throw Error('Required table missing: '+expected.table);}
     if(!matchesReviewedDDL(expected.table,rows[0]['Create Table'],expected.sha256,source?undefined:manifest.clone_encoding_hints?.[expected.table]))throw Error('Schema differs from reviewed contract: '+expected.table);
   }
   const [[objects]]=await db.query(`SELECT
    (SELECT COUNT(*) FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=DATABASE())+
    (SELECT COUNT(*) FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA=DATABASE())+
    (SELECT COUNT(*) FROM information_schema.EVENTS WHERE EVENT_SCHEMA=DATABASE())+
    (SELECT COUNT(*) FROM information_schema.VIEWS WHERE TABLE_SCHEMA=DATABASE()) AS unreviewed`);
   if(Number(objects.unreviewed))throw Error('Views/triggers/routines/events are not covered by the supplied table snapshot; review them before baselining');
   if(source)return {verified:true,recorded:false,source_tables:contract.length,note:'Schema only; data reconciliation and restored-backup rehearsal still required'};
   const reconciliation=require('../backend/src/services/historicalReconciliation');
   const holds=await reconciliation.verify(db),held=new Set(holds.map(r=>Number(r.evidence.order_id)));
   const [backfill]=await db.query("SELECT DISTINCT op.id,op.order_id FROM order_payments op JOIN customer_ledger cl ON cl.reference_id=op.order_id AND cl.reference_type='order' AND cl.entry_type='credit_issued' AND cl.credit_delta>0 WHERE op.payment_method='store_credit'");
   const uncovered=backfill.filter(p=>!held.has(Number(p.order_id)));
   if(uncovered.length)throw Error('Migration 013 unresolved: '+uncovered.length+' historical payment rows lack snapshot-verified financial holds or individual classification; no baseline recorded');
   const deferred=backfill.length?{migration:'013_payment_methods_expansion.sql',payment_rows:backfill.length,order_ids:[...new Set(backfill.map(r=>Number(r.order_id)))],policy:'Historical DML NOT executed on these rows. Original evidence retained under enforced application holds; this is not reconciliation acceptance.'}:null;
   const schemaHash=sha(JSON.stringify(manifest.expected_schema));
   if(!record)return {verified:true,recorded:false,migrations:files.length,schema_sha256:schemaHash,financial_reconciliation_complete:!holds.length,deferred_migration_effects:deferred};
   // DDL is intentionally outside the transaction: CREATE is not rollback-safe.
   await db.query('CREATE TABLE IF NOT EXISTS schema_migrations(id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,filename VARCHAR(255) NOT NULL UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB');
   await db.query('CREATE TABLE IF NOT EXISTS migration_baseline_audit(filename VARCHAR(255) PRIMARY KEY,migration_sha256 CHAR(64) NOT NULL,snapshot_sha256 CHAR(64) NOT NULL,schema_sha256 CHAR(64) NOT NULL,verified_by VARCHAR(255) NOT NULL,verification_method VARCHAR(100) NOT NULL,recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB');
   await db.beginTransaction();
   const [[identity]]=await db.query('SELECT CURRENT_USER() operator');
   for(const file of files){
     const filename=path.basename(file.file);
     const [[prior]]=await db.query('SELECT m.filename,a.migration_sha256,a.snapshot_sha256,a.schema_sha256 FROM schema_migrations m LEFT JOIN migration_baseline_audit a ON a.filename=m.filename WHERE m.filename=? FOR UPDATE',[filename]);
     if(prior){if(prior.migration_sha256!==file.sha256||prior.snapshot_sha256!==manifest.snapshot_sha256||prior.schema_sha256!==schemaHash)throw Error('Existing migration record lacks matching review evidence: '+filename);continue;}
     await db.query('INSERT INTO migration_baseline_audit(filename,migration_sha256,snapshot_sha256,schema_sha256,verified_by,verification_method) VALUES(?,?,?,?,?,?)',[filename,file.sha256,manifest.snapshot_sha256,schemaHash,identity.operator,filename==='013_payment_methods_expansion.sql'&&deferred?'Schema verified; historical DML deferred under snapshot-verified enforced financial holds':'Verified current effects; not a claim of historical execution']);
     await db.query('INSERT INTO schema_migrations(filename) VALUES(?)',[filename]);
   }
   await db.commit();return {verified:true,recorded:true,migrations:files.length,schema_sha256:schemaHash,financial_reconciliation_complete:!holds.length,deferred_migration_effects:deferred};
 }catch(error){await db.rollback();throw error;}finally{if(locked)await db.query("SELECT RELEASE_LOCK('littora:reviewed-baseline')");await db.end();}
}
module.exports={run,matchesReviewedDDL};
if(require.main===module){
 const configFile=process.argv[2];
 if(!configFile){console.error('Usage: node scripts/baseline-reviewed-schema.cjs <private-connection.json> [--source | --record]');process.exitCode=1;}
 else run(JSON.parse(fs.readFileSync(configFile,'utf8')),JSON.parse(fs.readFileSync(path.join(root,'database/reviewed-upgrade/rehearsal.json'),'utf8')),{record:process.argv.includes('--record'),source:process.argv.includes('--source')}).then(result=>console.log(JSON.stringify(result,null,2))).catch(e=>{console.error(e.message);process.exitCode=1;});
}
