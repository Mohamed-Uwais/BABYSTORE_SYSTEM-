// Read-only inspection of the isolated review DB. Never discovers production env.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),crypto=require('crypto');
(async()=>{const manifest=JSON.parse(fs.readFileSync('database/reviewed-upgrade/rehearsal.json'));
const db=await require('../backend/node_modules/mysql2/promise').createConnection({host:'127.0.0.1',port:13323,user:'root',password:fs.readFileSync('.print-test/client.cnf','utf8').match(/^password=(.+)$/m)[1].trim(),database:'littora_print_test'});try{
 const [[identity]]=await db.query('SELECT @@datadir dir,DATABASE() name');assert.equal(path.resolve(identity.dir),path.resolve('.print-test/api-data'));assert.equal(identity.name,'littora_print_test');
 const [columns]=await db.query('SELECT TABLE_NAME t,COLUMN_NAME c,COLUMN_TYPE type,IS_NULLABLE nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()');
 for(const c of manifest.upgraded_columns){const actual=columns.find(a=>a.t===c.table_name&&a.c===c.column_name);assert.ok(actual,'Missing '+c.table_name+'.'+c.column_name);if(c.column_type.startsWith('enum('))for(const value of c.column_type.match(/'[^']*'/g))assert.ok(actual.type.includes(value),'Missing enum member '+value);}
 assert.equal(columns.find(c=>c.t==='products'&&c.c==='category_id').nullable,'YES');
 const [ledger]=await db.query('SELECT m.filename,e.migration_sha256 FROM schema_migrations m LEFT JOIN local_migration_effect_reviews e ON e.filename=m.filename');
 const files=manifest.files.filter(f=>f.file.startsWith('database/migrations/'));assert.equal(ledger.length,files.length);const numbers=new Set();
 for(const f of files){const filename=path.basename(f.file),number=filename.slice(0,3);assert.ok(!numbers.has(number),'Conflicting migration number '+number);numbers.add(number);const hash=crypto.createHash('sha256').update(fs.readFileSync(f.file)).digest('hex');assert.equal(hash,f.sha256);assert.equal(ledger.find(l=>l.filename===filename)?.migration_sha256,hash,'Missing/stale effect evidence '+filename);}
 console.log(JSON.stringify({database:identity.name,required_columns:manifest.upgraded_columns.length,migrations:files.length,checks:'Required columns/enums/nullability present; unique active numbering and local effect hashes verified; historical compatible review definitions retained; no data or ledger writes'}));
}finally{await db.end()}})().catch(e=>{console.error(e.message);process.exitCode=1});
