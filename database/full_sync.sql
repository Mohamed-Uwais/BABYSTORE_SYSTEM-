-- LITTORA LOCAL FIXTURE GUARD: never a production-upgrade entrypoint.
-- Explicit scratch-only runner: scripts/run-local-fixture.cjs. Never use mysql --force.
-- No opt-in/session identity means an error before the first legacy mutation.
SET @littora_fixture_gate = IF(
 COALESCE(@littora_allow_local_fixtures,'')='ISOLATED-LOCAL-ONLY'
 AND COALESCE(DATABASE(),'') REGEXP '^littora_fixture_[a-z0-9]+$'
 AND @@port=13323 AND COALESCE(@littora_expected_server_uuid,'')=@@server_uuid
 AND COALESCE(@littora_expected_datadir,'')=@@datadir
 AND LOWER(TRIM(TRAILING '/' FROM REPLACE(@@datadir,CHAR(92),'/'))) LIKE '%/babystore-pos/.print-test/api-data',
 1,(SELECT 1 UNION ALL SELECT 2));
-- END LITTORA LOCAL FIXTURE GUARD
