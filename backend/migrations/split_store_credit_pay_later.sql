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

-- Split store_credit into store_credit (spend return credit) and pay_later (buy on credit)
-- Run on both local and VPS databases

-- 1. Add pay_later to the ENUM
ALTER TABLE order_payments MODIFY COLUMN payment_method
  ENUM('cash','card','bank_transfer','store_credit','pay_later','online_gateway','cod') NOT NULL;

-- 2. Backfill: orders where store_credit was actually "pay later" (credit_delta positive = debt created)
UPDATE order_payments op
  JOIN customer_ledger cl ON cl.reference_id = op.order_id
    AND cl.reference_type = 'order'
    AND cl.entry_type = 'credit_issued'
    AND cl.credit_delta > 0
SET op.payment_method = 'pay_later'
WHERE op.payment_method = 'store_credit';

-- Verify: after running, check:
-- SELECT payment_method, COUNT(*), SUM(amount) FROM order_payments WHERE payment_method IN ('store_credit','pay_later') GROUP BY payment_method;
