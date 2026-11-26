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

-- Fix credit_balance sign convention:
-- Old system: negative = customer owes money (wallet model)
-- New system: positive = customer owes money (credit tab model)
-- Run this ONCE to flip any negative balances to positive.

-- Add credit_limit column (ignore error if already exists)
ALTER TABLE customers ADD COLUMN credit_limit DECIMAL(10,2) DEFAULT NULL AFTER credit_balance;

-- Flip negative credit_balance to positive (old wallet model → credit tab model)
UPDATE customers SET credit_balance = ABS(credit_balance) WHERE credit_balance < 0;

-- Flip customer_ledger credit_delta signs for old entries
-- Old: credit_issued had negative delta (gave credit to spend), credit_repaid had positive delta (used credit)
-- New: credit_issued has positive delta (customer owes more), credit_repaid has negative delta (customer paid back)
-- Only flip entries that have the WRONG sign for their type:
UPDATE customer_ledger SET credit_delta = -credit_delta
WHERE (entry_type = 'credit_issued' AND credit_delta < 0)
   OR (entry_type = 'credit_repaid' AND credit_delta > 0);
