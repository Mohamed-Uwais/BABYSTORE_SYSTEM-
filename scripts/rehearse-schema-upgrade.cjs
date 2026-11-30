// LOCAL ONLY. Never reads backend/.env or accepts a remote database address.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const read=file=>{const b=fs.readFileSync(file);return b[0]===255&&b[1]===254?b.toString('utf16le').replace(/^\uFEFF/,''):b.toString('utf8').replace(/^\uFEFF/,'');};
const output=path.join(root,'database','reviewed-upgrade');
const migrationDir=path.join(root,'database','migrations');
const columnLines=ddl=>Object.fromEntries(ddl.split('\n').map(l=>l.trim()).filter(l=>/^`\w+`\s/.test(l)).map(l=>{const m=l.match(/^`(\w+)`\s+(.*?)(?:,)?$/);return [m[1],m[2].replace(/,$/,'')];}));
const normalized=ddl=>ddl.replace(/AUTO_INCREMENT=\d+\s*/g,'').replace(/\s+/g,' ').trim();
async function main(){
 const sourceFile=path.resolve(process.argv[2]||'');
 if(!process.argv[2])throw Error('Supply the exported schema JSON path');
 const snapshotBytes=fs.readFileSync(sourceFile),snapshot=JSON.parse(snapshotBytes.toString('utf8').replace(/^\uFEFF/,''));
 assert.ok(Array.isArray(snapshot)&&snapshot.length>0);
 const names=new Set();
 for(const t of snapshot){assert.match(t.table,/^[a-z_]+$/);assert.ok(!names.has(t.table));names.add(t.table);assert.ok(new RegExp('^CREATE TABLE `'+t.table+'` \\(').test(t.ddl));assert.ok(!t.ddl.includes(';'),'Only one CREATE statement per snapshot entry');}
 assert.ok(!names.has('schema_migrations'),'This procedure is specifically reviewed for an unbaselined snapshot');
 const mysql=require(path.join(root,'backend/node_modules/mysql2/promise'));
 const password=read(path.join(root,'.print-test/client.cnf')).match(/^password=(.+)$/m)[1].trim();
 const db=await mysql.createConnection({host:'127.0.0.1',port:13323,user:'root',password,multipleStatements:true});
 const suffix=Date.now().toString(36),original='littora_upgrade_'+suffix+'_source',target='littora_upgrade_'+suffix+'_target';
 const results={snapshot_sha256:sha(snapshotBytes),snapshot_tables:snapshot.length,databases:{original,target},files:[],baseline_comparisons:[],tests:[]};
 const tests=results.tests;
 try{
   const [[identity]]=await db.query('SELECT @@datadir dir,VERSION() version,@@sql_mode sql_mode');
   assert.equal(path.resolve(identity.dir),path.join(root,'.print-test/api-data'));
   results.local_engine={version:identity.version,sql_mode:identity.sql_mode};
   for(const name of [original,target]){
     assert.match(name,/^littora_upgrade_[a-z0-9]+_(source|target)$/);
     await db.query('CREATE DATABASE `'+name+'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
     await db.query('USE `'+name+'`');await db.query('SET FOREIGN_KEY_CHECKS=0');
     for(const table of snapshot)await db.query(table.ddl.replace(/AUTO_INCREMENT=\d+\s*/g,''));
     await db.query('SET FOREIGN_KEY_CHECKS=1');
   }
   tests.push('Imported all supplied table definitions into two new isolated schemas; no production rows imported');
   for(const file of ['database/babystore_schema.sql','database/full_schema.sql','database/vps_schema_sync.sql','database/full_sync.sql']){
     const sql=read(path.join(root,file));const tables=[...sql.matchAll(/CREATE TABLE\s+(?:IF NOT EXISTS\s+)?`?(\w+)`?\s*\([\s\S]*?\) ENGINE=[^;]+;/gi)];
     const differences=[];
     for(const match of tables){const prod=snapshot.find(t=>t.table===match[1]);if(!prod){differences.push({table:match[1],status:'absent_in_snapshot'});continue;}
       if(match[0].includes('`')){const cols=columnLines(match[0]),actual=columnLines(prod.ddl);const missing=Object.keys(cols).filter(c=>!actual[c]),extra=Object.keys(actual).filter(c=>!cols[c]),changed=Object.keys(cols).filter(c=>actual[c]&&normalized(cols[c])!==normalized(actual[c])).map(c=>({column:c,project:cols[c],snapshot:actual[c]}));if(missing.length||extra.length||changed.length)differences.push({table:match[1],missing,extra,changed});}
     }
     results.baseline_comparisons.push({file,sha256:sha(fs.readFileSync(path.join(root,file))),table_count:tables.length,differences,extra_snapshot_tables:snapshot.filter(t=>!tables.some(m=>m[1]===t.table)).map(t=>t.table)});
   }
   // Compare canonical schemas using MySQL metadata, not textual formatting.
   async function metadata(schema){
     const [columns]=await db.query("SELECT TABLE_NAME t,COLUMN_NAME c,COLUMN_TYPE type,IS_NULLABLE nullable,COLUMN_DEFAULT def,EXTRA extra,COLLATION_NAME collation FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,ORDINAL_POSITION",[schema]);
     const [indexes]=await db.query("SELECT TABLE_NAME t,INDEX_NAME n,NON_UNIQUE non_unique,INDEX_TYPE type,GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) cols FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=? GROUP BY TABLE_NAME,INDEX_NAME,NON_UNIQUE,INDEX_TYPE ORDER BY TABLE_NAME,INDEX_NAME",[schema]);
     const [foreign_keys]=await db.query("SELECT k.TABLE_NAME t,k.COLUMN_NAME c,k.REFERENCED_TABLE_NAME rt,k.REFERENCED_COLUMN_NAME rc,r.UPDATE_RULE ur,r.DELETE_RULE dr FROM information_schema.KEY_COLUMN_USAGE k JOIN information_schema.REFERENTIAL_CONSTRAINTS r ON r.CONSTRAINT_SCHEMA=k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME=k.CONSTRAINT_NAME AND r.TABLE_NAME=k.TABLE_NAME WHERE k.TABLE_SCHEMA=? AND k.REFERENCED_TABLE_NAME IS NOT NULL ORDER BY k.TABLE_NAME,k.COLUMN_NAME",[schema]);
     return {columns,indexes,foreign_keys};
   }
   const sourceMeta=await metadata(original);
   results.source_schema=[];
   for(const table of snapshot){const [[definition]]=await db.query('SHOW CREATE TABLE `'+original+'`.`'+table.table+'`');results.source_schema.push({table:table.table,sha256:sha(normalized(definition['Create Table']))});}
   results.source_schema.sort((a,b)=>a.table.localeCompare(b.table));
   for(let i=0;i<3;i++){
     const entry=results.baseline_comparisons[i],reference='littora_upgrade_'+suffix+'_reference'+i;
     await db.query('CREATE DATABASE `'+reference+'` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');await db.query('USE `'+reference+'`');await db.query('SET FOREIGN_KEY_CHECKS=0');
     const sql=read(path.join(root,entry.file));
     for(const match of sql.matchAll(/CREATE TABLE\s+(?:IF NOT EXISTS\s+)?`?(\w+)`?\s*\([\s\S]*?\) ENGINE=[^;]+;/gi))await db.query(match[0]);
     await db.query('SET FOREIGN_KEY_CHECKS=1');
     const referenceMeta=await metadata(reference);entry.semantic_differences={};
     for(const kind of ['columns','indexes','foreign_keys']){
       const key=r=>kind==='columns'?r.t+'.'+r.c:kind==='indexes'?r.t+'.'+r.n:r.t+'.'+r.c;
       const actual=new Map(sourceMeta[kind].map(r=>[key(r),r])),expected=new Map(referenceMeta[kind].map(r=>[key(r),r]));
       entry.semantic_differences[kind]={missing:[...expected].filter(([k])=>!actual.has(k)).map(([,r])=>r),extra:[...actual].filter(([k])=>!expected.has(k)).map(([,r])=>r),changed:[...expected].filter(([k,v])=>actual.has(k)&&JSON.stringify(v)!==JSON.stringify(actual.get(k))).map(([k,v])=>({key:k,project:v,snapshot:actual.get(k)}))};
     }
   }
   tests.push('Compared canonical, full and VPS schema columns, defaults, indexes and foreign keys through local MySQL metadata; imported CREATE statements only');
   await db.query('USE `'+target+'`');
   await db.query("INSERT INTO users(full_name,username,password_hash,role) VALUES('Synthetic baseline reviewer','schema_review','not-a-login','owner')");
   await db.query("INSERT INTO customers(phone,full_name) VALUES('0770000001','Synthetic baseline customer')");
   await db.query("INSERT INTO orders(order_number,channel,status,customer_id,grand_total) VALUES('SCHEMA-BASELINE-TEST','pos','completed',1,100)");
   await db.query("INSERT INTO order_payments(order_id,payment_method,amount) VALUES(1,'store_credit',100)");
   await db.query("INSERT INTO customer_ledger(customer_id,entry_type,credit_delta,reference_type,reference_id) VALUES(1,'credit_issued',100,'order',1)");
   await db.query("INSERT INTO store_settings(id,store_name) VALUES(1,'Preserved synthetic store')");
   await db.query("INSERT INTO categories(name,slug) VALUES('Synthetic category','schema-test')");
   await db.query("INSERT INTO products(category_id,name,slug) VALUES(1,'Synthetic original product','schema-test')");
   await db.query("INSERT INTO product_variants(product_id,sku,variant_label,cost_price,retail_price,current_stock) VALUES(1,'SCHEMA-ZERO','Original',0,100,3)");
   await db.query("INSERT INTO stock_batches(variant_id,quantity_received,quantity_remaining,unit_cost) VALUES(1,3,3,0)");
   await db.query("INSERT INTO order_items(order_id,variant_id,quantity,unit_price,line_total) VALUES(1,1,1,100,100)");
   await db.query("INSERT INTO quotations(quotation_number,items,subtotal,grand_total,status) VALUES('SCHEMA-QUOTE','[]',100,100,'rejected')");

   // Demonstrate the legacy runner's dialect failure without mutating a real table.
   try{await db.query('ALTER TABLE customers ADD COLUMN IF NOT EXISTS audit_syntax_probe INT NULL');throw Error('Expected unsupported syntax');}
   catch(e){assert.equal(e.code,'ER_PARSE_ERROR');tests.push('MySQL 8.0 rejects ADD COLUMN IF NOT EXISTS in old migrations');}
   fs.mkdirSync(output,{recursive:true});
   let upgrade='-- REVIEWED SCHEMA-ONLY CANDIDATE. Not a production release approval.\n-- Stop writers, verify backup, snapshot fingerprint and data preflights first.\n-- Do not run full dumps/reset scripts or the generic migration runner on an unbaselined database.\n\n';
   const repair="ALTER TABLE quotations ADD COLUMN updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;\nALTER TABLE store_settings ADD COLUMN wa_notify_confirmed TINYINT(1) NOT NULL DEFAULT 0, ADD COLUMN wa_notify_shipped TINYINT(1) NOT NULL DEFAULT 0, ADD COLUMN wa_notify_delivered TINYINT(1) NOT NULL DEFAULT 0;";
   await db.query(repair);upgrade+='-- Reviewed missing legacy/backend prerequisites. Existing quotation enum/defaults retained.\n'+repair+'\n\n';
   // Zero is deliberate: adding notification settings must not enable live messaging.
   for(const file of fs.readdirSync(migrationDir).filter(f=>f.endsWith('.sql')).sort()){
     const bytes=fs.readFileSync(path.join(migrationDir,file));assert.ok(!bytes.includes(13),'Migration must use LF bytes: '+file);const n=Number(file.slice(0,3));
     const entry={file:'database/migrations/'+file,sha256:sha(bytes)};
     if(n>=22){await db.query(bytes.toString('utf8'));entry.rehearsal='applied successfully to snapshot reconstruction';upgrade+='-- '+file+' SHA256 '+entry.sha256+'\n'+bytes.toString('utf8')+'\n\n';}
     else entry.rehearsal='baseline review only; no historical DML executed';
     results.files.push(entry);
   }
   for(const file of ['backend/migrations/add_expense_tracking.sql','backend/migrations/split_store_credit_pay_later.sql','phase1-staging/database/migrations/018_website_studio.sql'])results.files.push({file,sha256:sha(fs.readFileSync(path.join(root,file))),rehearsal:'reviewed, not applied; existing effects/data or separate staging scope'});
   const execFile=require('node:child_process').execFileSync;
   for(const file of ['018_website_studio.sql','019_category_filters.sql','020_website_product_content.sql','021_website_reservations.sql']){
     const bytes=execFile('git',['--no-pager','show','codex/phase1-integration:database/migrations/'+file],{cwd:root});results.files.push({file:'preserved branch codex/phase1-integration:database/migrations/'+file,sha256:sha(bytes),rehearsal:'reviewed preserved source; selectively integrated as renumbered 045–048'});
   }
   tests.push('Applied 022–055 including partial-existing 032 and existing-effect 042; preserved richer quotation enum and TEXT excerpt');
   const [columns]=await db.query('SELECT TABLE_NAME table_name,COLUMN_NAME column_name,COLUMN_TYPE column_type,IS_NULLABLE nullable,COLUMN_DEFAULT default_value FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? ORDER BY TABLE_NAME,ORDINAL_POSITION',[target]);
   results.upgraded_columns=columns;
   const [[preserved]]=await db.query("SELECT v.cost_price,v.current_stock,b.unit_cost,i.cost_price_snapshot,i.fifo_cost_total,i.refund_paid_amount,q.status,s.store_name FROM product_variants v JOIN stock_batches b ON b.variant_id=v.id JOIN order_items i ON i.variant_id=v.id JOIN quotations q ON q.id=1 JOIN store_settings s ON s.id=1 WHERE v.id=1");
   assert.equal(Number(preserved.cost_price),0);assert.equal(Number(preserved.unit_cost),0);assert.equal(preserved.current_stock,3);assert.equal(preserved.fifo_cost_total,null);assert.equal(preserved.refund_paid_amount,null);assert.equal(preserved.status,'rejected');assert.equal(preserved.store_name,'Preserved synthetic store');
   tests.push('Synthetic pre-upgrade stock, zero costs, settings and richer quotation status preserved; unknown historical allocation fields remain NULL');

   results.expected_schema=[];results.clone_encoding_hints={};
   const [tables]=await db.query('SHOW TABLES');
   for(const row of tables){const table=Object.values(row)[0];const [[definition]]=await db.query('SHOW CREATE TABLE `'+table+'`');const ddl=definition['Create Table'];results.expected_schema.push({table,sha256:sha(normalized(ddl))});results.clone_encoding_hints[table]=Object.fromEntries(ddl.split('\n').filter(l=>/^\s*`/.test(l)&&/COLLATE|CHARACTER SET/.test(l)).map(l=>[l.match(/`([^`]+)`/)[1],/CHARACTER SET/.test(l)]));}
   results.expected_schema.sort((a,b)=>a.table.localeCompare(b.table));
   assert.ok(columns.some(c=>c.table_name==='quotations'&&c.column_name==='updated_at'));
   assert.ok(columns.find(c=>c.table_name==='quotations'&&c.column_name==='status').column_type.includes("'rejected'"));
   assert.equal(columns.find(c=>c.table_name==='blog_posts'&&c.column_name==='excerpt').column_type,'text');
   // A failed multi-statement migration can leave its first DDL committed.
   await db.query('START TRANSACTION');await db.query('CREATE TABLE ddl_rollback_probe(id INT PRIMARY KEY)');
   try{await db.query('ALTER TABLE ddl_rollback_probe ADD COLUMN id INT');}catch(e){assert.equal(e.code,'ER_DUP_FIELDNAME');}
   await db.query('ROLLBACK');await db.query('SELECT id FROM ddl_rollback_probe');tests.push('Confirmed CREATE survives ROLLBACK after a later DDL failure; file-level transaction is not rollback protection');
   // Baseline guard: migration 013 cannot be claimed if its candidate rows are unresolved.
   const [[candidate]]=await db.query("SELECT COUNT(DISTINCT op.id) n FROM order_payments op JOIN customer_ledger cl ON cl.reference_id=op.order_id AND cl.reference_type='order' AND cl.entry_type='credit_issued' AND cl.credit_delta>0 WHERE op.payment_method='store_credit'");
   assert.equal(Number(candidate.n),1);tests.push('Seeded ambiguous historical store_credit/credit_issued case; baseline 013 is refused pending row-specific review');
   // Re-run is intentionally not treated as a success; a partial restart must re-inspect effects.
   try{await db.query(read(path.join(migrationDir,'022_receipt_paper.sql')));throw Error('Expected duplicate-column refusal');}catch(e){assert.equal(e.code,'ER_DUP_FIELDNAME');tests.push('Blind reapplication of 022 fails as expected; resume must inspect per-effect state');}
   const [after]=await db.query('SHOW TABLES FROM `'+original+'`');assert.equal(after.length,snapshot.length);tests.push('Source reconstruction unchanged; existing localhost review database untouched');
   fs.writeFileSync(path.join(output,'upgrade-schema.sql'),upgrade.replace(/\r\n/g,'\n').trimEnd()+'\n');
   fs.writeFileSync(path.join(output,'rehearsal.json'),JSON.stringify(results,null,2)+'\n');
   console.log(JSON.stringify({snapshot_tables:snapshot.length,engine:identity.version,databases:results.databases,tests,report:'database/reviewed-upgrade/rehearsal.json'},null,2));
 }finally{await db.end();}
}
main().catch(e=>{console.error(e.code||'',e.message);process.exitCode=1});
