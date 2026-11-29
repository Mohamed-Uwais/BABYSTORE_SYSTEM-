-- READ ONLY. Run on a restored backup first, then during the agreed production write freeze.
-- Every nonzero result needs review; none of these queries authorizes an automatic repair.
SELECT VERSION() server_version, @@sql_mode sql_mode, @@time_zone session_timezone,
 @@system_time_zone system_timezone, @@character_set_database database_charset,
 @@collation_database database_collation, DATABASE() selected_database;
SELECT TABLE_NAME,ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE();
SELECT TRIGGER_NAME,EVENT_OBJECT_TABLE,ACTION_TIMING,EVENT_MANIPULATION FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=DATABASE();
SELECT ROUTINE_NAME,ROUTINE_TYPE FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA=DATABASE();
SELECT EVENT_NAME,STATUS FROM information_schema.EVENTS WHERE EVENT_SCHEMA=DATABASE();
SELECT TABLE_NAME FROM information_schema.VIEWS WHERE TABLE_SCHEMA=DATABASE();

-- 013: candidates only, NOT proof that each entire payment was pay-later.
SELECT op.id payment_id,op.order_id,op.amount,
 COUNT(DISTINCT cl.id) matching_ledger_rows,SUM(cl.credit_delta) matched_credit_issued
FROM order_payments op JOIN customer_ledger cl ON cl.reference_id=op.order_id
 AND cl.reference_type='order' AND cl.entry_type='credit_issued' AND cl.credit_delta>0
WHERE op.payment_method='store_credit' GROUP BY op.id,op.order_id,op.amount;

-- FIFO: unknown or mismatched historical quantities/costs cannot be manufactured.
SELECT v.id,v.sku,v.current_stock,COALESCE(SUM(b.quantity_remaining),0) documented_remaining,
 SUM(CASE WHEN b.unit_cost IS NULL THEN b.quantity_remaining ELSE 0 END) unknown_cost_units
FROM product_variants v LEFT JOIN stock_batches b ON b.variant_id=v.id
GROUP BY v.id,v.sku,v.current_stock
HAVING v.current_stock<>documented_remaining OR unknown_cost_units>0 OR v.current_stock<0;
SELECT id,variant_id,quantity_received,quantity_remaining,unit_cost FROM stock_batches
WHERE quantity_remaining>quantity_received OR unit_cost<0;

-- Existing returns can make a fully returned original batch exceed received quantity only
-- if the old ledger was already wrong; reconcile movements/allocations before any repair.
SELECT poi.purchase_order_id,poi.variant_id,COUNT(*) matching_purchase_lines
FROM purchase_order_items poi GROUP BY poi.purchase_order_id,poi.variant_id HAVING COUNT(*)>1;
SELECT b.id,b.purchase_order_id,b.variant_id,COUNT(poi.id) candidate_purchase_lines
FROM stock_batches b LEFT JOIN purchase_order_items poi ON poi.purchase_order_id=b.purchase_order_id AND poi.variant_id=b.variant_id
WHERE b.purchase_order_id IS NOT NULL GROUP BY b.id,b.purchase_order_id,b.variant_id HAVING COUNT(poi.id)<>1;

-- Original discount allocation and FIFO snapshots: absent history stays unknown.
SELECT COUNT(*) discounted_historical_bills FROM orders WHERE discount_total>0;
SELECT COUNT(*) items_without_original_cost FROM order_items WHERE cost_price_snapshot IS NULL;
SELECT oi.id,oi.quantity,SUM(r.quantity) returned_quantity,SUM(r.refund_amount) refunded
FROM order_items oi JOIN order_returns r ON r.order_item_id=oi.id GROUP BY oi.id,oi.quantity HAVING SUM(r.quantity)>oi.quantity;

-- Credit/loyalty reconciliation is diagnostic, not permission to overwrite balances.
SELECT c.id,c.customer_type,c.credit_balance,COALESCE(SUM(l.credit_delta),0) ledger_credit,
 c.loyalty_points_balance,COALESCE(SUM(l.points_delta),0) ledger_points
FROM customers c LEFT JOIN customer_ledger l ON l.customer_id=c.id
GROUP BY c.id,c.customer_type,c.credit_balance,c.loyalty_points_balance
HAVING c.credit_balance<>ledger_credit OR c.loyalty_points_balance<>ledger_points;
SELECT c.id,c.phone,c.customer_type FROM customers c JOIN couriers cr ON UPPER(cr.code)=c.phone;
SELECT settled,COUNT(*) deliveries FROM order_deliveries GROUP BY settled;
SELECT customer_id,reference_type,COUNT(*) repayments,SUM(credit_delta) credit_change
FROM customer_ledger WHERE entry_type='credit_repaid' GROUP BY customer_id,reference_type;

-- Normalized-mobile collisions; preserve all original profiles/ledgers until reviewed.
SELECT normalized_phone,COUNT(*) profiles,GROUP_CONCAT(id ORDER BY id) customer_ids FROM (
 SELECT id,CASE WHEN compact REGEXP '^0?7[0-9]{8}$' THEN RIGHT(compact,9)
 WHEN compact REGEXP '^\\+?947[0-9]{8}$' THEN RIGHT(compact,9) ELSE CONCAT('nonmobile:',id) END normalized_phone
 FROM (SELECT id,REPLACE(REPLACE(REPLACE(REPLACE(phone,' ',''),'-',''),'(',''),')','') compact FROM customers) cleaned
) normalized GROUP BY normalized_phone HAVING COUNT(*)>1;

-- Singleton settings must exist: an UPDATE cannot create a missing row.
SELECT COUNT(*) settings_rows FROM store_settings WHERE id=1;
SELECT COUNT(*) orphan_items FROM order_items i LEFT JOIN orders o ON o.id=i.order_id LEFT JOIN product_variants v ON v.id=i.variant_id WHERE o.id IS NULL OR v.id IS NULL;
SELECT COUNT(*) orphan_batches FROM stock_batches b LEFT JOIN product_variants v ON v.id=b.variant_id WHERE v.id IS NULL;

-- Post-upgrade diagnostics, not permission to fill missing evidence or release holds.
SELECT order_id,COUNT(*) delivery_records FROM order_deliveries GROUP BY order_id HAVING COUNT(*)>1;
SELECT v.id,v.sku,v.current_stock,
 (SELECT COALESCE(SUM(quantity),0) FROM website_stock_reservations r WHERE r.variant_id=v.id AND r.state='active') reserved,
 (SELECT COALESCE(SUM(quantity_remaining),0) FROM stock_batches b WHERE b.variant_id=v.id AND b.expires_on<DATE(UTC_TIMESTAMP()+INTERVAL 330 MINUTE)) expired
FROM product_variants v HAVING current_stock-expired<reserved;
SELECT COUNT(*) original_identity_unknown FROM order_items WHERE product_snapshot IS NULL;

-- Reviewed deferral is NOT a claim that historical migration-013 DML ran.
-- Holds retain original evidence and block related financial mutations/recognition.
SELECT id,staff_id,reason,created_at,
 JSON_EXTRACT(evidence,'$.order_id') held_order_id,
 JSON_UNQUOTE(JSON_EXTRACT(evidence,'$.state')) reconciliation_state,
 JSON_UNQUOTE(JSON_EXTRACT(evidence,'$.snapshot_hash')) original_evidence_sha256
FROM inventory_operations WHERE operation='historical_financial_hold';
SELECT op.id payment_id,op.order_id,
 EXISTS(SELECT 1 FROM inventory_operations h WHERE h.operation='historical_financial_hold'
   AND JSON_EXTRACT(h.evidence,'$.order_id')=op.order_id) has_hold
FROM order_payments op WHERE op.payment_method='store_credit'
AND EXISTS(SELECT 1 FROM customer_ledger l WHERE l.reference_type='order'
 AND l.reference_id=op.order_id AND l.entry_type='credit_issued' AND l.credit_delta>0);
