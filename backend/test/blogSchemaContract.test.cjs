const test=require('node:test'),assert=require('node:assert/strict');
const {matchesReviewedDDL}=require('../../scripts/baseline-reviewed-schema.cjs');
// Exact supplied production SHOW CREATE; schema only, no business rows.
const production="CREATE TABLE `blog_posts` (\n  `id` int unsigned NOT NULL AUTO_INCREMENT,\n  `title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,\n  `excerpt` text COLLATE utf8mb4_unicode_ci,\n  `slug` varchar(220) COLLATE utf8mb4_unicode_ci NOT NULL,\n  `cover_image_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,\n  `content` longtext COLLATE utf8mb4_unicode_ci NOT NULL,\n  `meta_description` varchar(300) COLLATE utf8mb4_unicode_ci DEFAULT NULL,\n  `is_published` tinyint(1) NOT NULL DEFAULT '0',\n  `published_at` timestamp NULL DEFAULT NULL,\n  `created_by` int unsigned DEFAULT NULL,\n  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,\n  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,\n  PRIMARY KEY (`id`),\n  UNIQUE KEY `slug` (`slug`),\n  KEY `created_by` (`created_by`),\n  CONSTRAINT `blog_posts_ibfk_1` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)\n) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const expected='11a7f1ccd226ddf6fbfb5900405f386cfaa1c1d5363a5d7395b4a7aa59da4034';

test('reviewed production blog excerpt TEXT with inherited utf8mb4 matches the exact reviewed contract',()=>{
 assert.ok(production.includes('`excerpt` text COLLATE utf8mb4_unicode_ci'));
 assert.equal(matchesReviewedDDL('blog_posts',production,expected),true);
 const explicit=production.split('\n').map(line=>/^\s*`(?:title|excerpt|slug|cover_image_url|content|meta_description)`/.test(line)?line.replace(' COLLATE utf8mb4_unicode_ci',' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'):line).join('\n');
 assert.equal(matchesReviewedDDL('blog_posts',explicit,expected),true);
});
test('table AUTO_INCREMENT values and SHOW CREATE whitespace do not cause drift; column AUTO_INCREMENT remains structural',()=>{
 for(const value of [1,5,999999])assert.equal(matchesReviewedDDL('blog_posts',production.replace('AUTO_INCREMENT=5','AUTO_INCREMENT='+value),expected),true);
 assert.equal(matchesReviewedDDL('blog_posts',production.replace(/\n/g,'\r\n').replace(/  `/g,'    `'),expected),true);
 assert.equal(matchesReviewedDDL('blog_posts',production.replace('NOT NULL AUTO_INCREMENT','NOT NULL'),expected),false);
});
test('genuinely incompatible blog definitions still fail',()=>{
 for(const ddl of [
  production.replace('`excerpt` text ','`excerpt` varchar(255) '),
  production.replace('`title` varchar(200)','`title` varchar(199)'),
  production.replace(/^  `meta_description`[^\n]*\n/m,''),
  production.replace('UNIQUE KEY `slug`','KEY `slug`'),
  production.replace(/utf8mb4_unicode_ci/g,'utf8mb4_general_ci'),
  production.replace("DEFAULT '0'","DEFAULT '1'")
 ])assert.equal(matchesReviewedDDL('blog_posts',ddl,expected),false);
});
test('rendering compatibility still requires the correct table and full reviewed contract',()=>{
 assert.equal(matchesReviewedDDL('another_table',production,expected),false);
 assert.equal(matchesReviewedDDL('blog_posts',production,'f'.repeat(64)),false);
});

test('COLLATE words in quoted defaults are never rewritten as encoding clauses',()=>{
 const crypto=require('node:crypto'),hash=s=>crypto.createHash('sha256').update(s.replace(/AUTO_INCREMENT=\d+\s*/g,'').replace(/\s+/g,' ').trim()).digest('hex');
 const actual="CREATE TABLE `quoted_default` (\n  `value` varchar(200) DEFAULT 'COLLATE utf8mb4_unicode_ci'\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
 const different=actual.replace("DEFAULT 'COLLATE","DEFAULT 'CHARACTER SET utf8mb4 COLLATE");
 assert.equal(matchesReviewedDDL('quoted_default',actual,hash(different)),false);
});
test('mixed target encoding hints do not add explicit charsets to unrelated columns',()=>{
 const crypto=require('node:crypto'),hash=s=>crypto.createHash('sha256').update(s.replace(/AUTO_INCREMENT=\d+\s*/g,'').replace(/\s+/g,' ').trim()).digest('hex');
 const mixed=production.replace('`title` varchar(200) COLLATE','`title` varchar(200) CHARACTER SET utf8mb4 COLLATE');
 assert.equal(matchesReviewedDDL('blog_posts',production,hash(mixed),{title:true}),true);
 assert.equal(matchesReviewedDDL('blog_posts',production.replace('`title` varchar(200)','`title` varchar(199)'),hash(mixed),{title:true}),false);
});
