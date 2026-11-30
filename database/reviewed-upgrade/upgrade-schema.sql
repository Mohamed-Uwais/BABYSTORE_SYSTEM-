-- REVIEWED SCHEMA-ONLY CANDIDATE. Not a production release approval.
-- Stop writers, verify backup, snapshot fingerprint and data preflights first.
-- Do not run full dumps/reset scripts or the generic migration runner on an unbaselined database.

-- Reviewed missing legacy/backend prerequisites. Existing quotation enum/defaults retained.
ALTER TABLE quotations ADD COLUMN updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;
ALTER TABLE store_settings ADD COLUMN wa_notify_confirmed TINYINT(1) NOT NULL DEFAULT 0, ADD COLUMN wa_notify_shipped TINYINT(1) NOT NULL DEFAULT 0, ADD COLUMN wa_notify_delivered TINYINT(1) NOT NULL DEFAULT 0;

-- 022_receipt_paper.sql SHA256 ee74716ac03b3aac61fbe2064db533f1be39be6ae828bda4c67a8ecabf181424
ALTER TABLE store_settings
  ADD COLUMN receipt_paper ENUM('58mm','80mm','A4') NOT NULL DEFAULT '80mm';


-- 023_receipt_layout.sql SHA256 0cfc366ea33b968b1c83be5d0bba9a324e0eebec41672f47089aca8dcc28d8ec
ALTER TABLE store_settings
  ADD COLUMN receipt_width_mm SMALLINT UNSIGNED NULL,
  ADD COLUMN receipt_margin_mm TINYINT UNSIGNED NOT NULL DEFAULT 4,
  ADD COLUMN receipt_font_px TINYINT UNSIGNED NOT NULL DEFAULT 11,
  ADD COLUMN receipt_show_logo TINYINT(1) NOT NULL DEFAULT 1;


-- 024_print_fields_labels.sql SHA256 963b2a19af9b0f6079d822c506e57703784a31e07b7e89250659a3e1021fa3f0
ALTER TABLE store_settings
  ADD COLUMN label_width TINYINT UNSIGNED NOT NULL DEFAULT 60,
  ADD COLUMN label_height TINYINT UNSIGNED NOT NULL DEFAULT 40,
  ADD COLUMN label_gap TINYINT UNSIGNED NOT NULL DEFAULT 2,
  ADD COLUMN label_margin TINYINT UNSIGNED NOT NULL DEFAULT 2,
  ADD COLUMN label_columns TINYINT UNSIGNED NOT NULL DEFAULT 1,
  ADD COLUMN label_name TINYINT UNSIGNED NOT NULL DEFAULT 1,
  ADD COLUMN label_price TINYINT UNSIGNED NOT NULL DEFAULT 1,
  ADD COLUMN receipt_customer TINYINT UNSIGNED NOT NULL DEFAULT 1,
  ADD COLUMN receipt_cashier TINYINT UNSIGNED NOT NULL DEFAULT 1,
  ADD COLUMN receipt_contact TINYINT UNSIGNED NOT NULL DEFAULT 1;


-- 025_payment_receipt_snapshots.sql SHA256 d05ebb016fcdb013ef7f9beac4f881bab7b28b3394b61e91514865367f8b6baa
ALTER TABLE order_payments ADD COLUMN cash_tendered DECIMAL(10,2) NULL;
ALTER TABLE orders ADD COLUMN receipt_coupon_code VARCHAR(100) NULL, ADD COLUMN receipt_coupon_amount DECIMAL(10,2) NULL;


-- 026_partial_receiving.sql SHA256 01d42977de6b24a2ff952a0231bff65f67e45e7cc70590f039cb0ef82a76e01d
ALTER TABLE stock_batches
  ADD COLUMN purchase_order_item_id INT UNSIGNED NULL,
  ADD INDEX idx_receipt_line (purchase_order_item_id),
  ADD CONSTRAINT fk_stock_batch_po_item FOREIGN KEY (purchase_order_item_id) REFERENCES purchase_order_items(id);


-- 027_fifo_and_return_evidence.sql SHA256 e8a8f59f51445c1d89f26fcb7c1f26acb2b33a429caea8223d80b1c87c849988
CREATE TABLE sale_batch_allocations (
  order_item_id INT UNSIGNED NOT NULL,
  batch_id INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_cost DECIMAL(10,2) NOT NULL,
  returned_qty INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (order_item_id,batch_id),
  FOREIGN KEY (order_item_id) REFERENCES order_items(id),
  FOREIGN KEY (batch_id) REFERENCES stock_batches(id)
);
ALTER TABLE order_items ADD COLUMN fifo_cost_total DECIMAL(16,2) NULL,
  ADD COLUMN refund_paid_amount DECIMAL(12,2) NULL;
ALTER TABLE order_returns ADD COLUMN fifo_cost_total DECIMAL(16,2) NULL;
CREATE TABLE refund_allocation_reviews (
  order_id INT UNSIGNED PRIMARY KEY, approved_by INT UNSIGNED NOT NULL,
  reason VARCHAR(500) NOT NULL, amounts JSON NOT NULL,
  approved_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(order_id) REFERENCES orders(id), FOREIGN KEY(approved_by) REFERENCES users(id)
);
ALTER TABLE order_items ADD COLUMN discount_allocation JSON NULL;


-- 028_return_transactions.sql SHA256 e1d3a3e46f148b707062acfb3edef55db843334d750cfcf07c1155044ec4ae0b
CREATE TABLE return_transactions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  submission_key VARCHAR(128) NOT NULL UNIQUE,
  payload_hash CHAR(64) NOT NULL,
  original_order_id INT UNSIGNED NOT NULL,
  replacement_order_id INT UNSIGNED NULL UNIQUE,
  approved_amount DECIMAL(12,2) NULL, applied_amount DECIMAL(12,2) NULL,
  residual_method VARCHAR(24) NULL, residual_amount DECIMAL(12,2) NULL,
  processed_by INT UNSIGNED NOT NULL, result JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(original_order_id) REFERENCES orders(id),
  FOREIGN KEY(replacement_order_id) REFERENCES orders(id)
);


-- 029_purchase_finance.sql SHA256 5a9d73fb755b02ffc9e17fa26808ae130a219200b59c5a2cd1b42f868c604ce0
CREATE TABLE purchase_receipt_charges (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,purchase_order_id INT UNSIGNED NOT NULL,
 description VARCHAR(160) NOT NULL,payee VARCHAR(160) NOT NULL,amount DECIMAL(12,2) NOT NULL,
 allocation JSON NOT NULL,created_by INT UNSIGNED NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(purchase_order_id) REFERENCES purchase_orders(id)
);
CREATE TABLE purchase_payments (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,purchase_order_id INT UNSIGNED NOT NULL,
 charge_id INT UNSIGNED NULL,amount DECIMAL(12,2) NOT NULL,method VARCHAR(20) NOT NULL,
 account VARCHAR(100) NOT NULL,paid_by INT UNSIGNED NOT NULL,operator_id INT UNSIGNED NOT NULL,
 request_key VARCHAR(80) NOT NULL UNIQUE,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(charge_id) REFERENCES purchase_receipt_charges(id),FOREIGN KEY(purchase_order_id) REFERENCES purchase_orders(id)
);
CREATE TABLE purchase_invoices (
 purchase_order_id INT UNSIGNED PRIMARY KEY,mime VARCHAR(32) NOT NULL,content MEDIUMBLOB NOT NULL,
 uploaded_by INT UNSIGNED NOT NULL,uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(purchase_order_id) REFERENCES purchase_orders(id)
);
ALTER TABLE purchase_orders ADD COLUMN finance_tracked TINYINT NOT NULL DEFAULT 0;


-- 030_purchase_order_retries.sql SHA256 42042a7c58a4c5f14bde9393f6691ba9cce4dbbc043a427dbadab9f7453569d2
ALTER TABLE purchase_orders ADD COLUMN submission_key VARCHAR(120) NULL UNIQUE, ADD COLUMN submission_hash CHAR(64) NULL;


-- 031_purchase_invoice_and_reversals.sql SHA256 d46eb39929e1a6188a13239171f91fc7722a23df8ffabce775233b49f62c245e
ALTER TABLE purchase_orders
  ADD COLUMN invoice_reference VARCHAR(100) NULL,
  ADD COLUMN invoice_date DATE NULL,
  ADD INDEX purchase_supplier_invoice (supplier_id,invoice_reference);
CREATE TABLE purchase_payment_reversals (
  payment_id INT UNSIGNED PRIMARY KEY,
  reason VARCHAR(500) NOT NULL,
  reversed_by INT UNSIGNED NOT NULL,
  reversed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (payment_id) REFERENCES purchase_payments(id),
  FOREIGN KEY (reversed_by) REFERENCES users(id)
);


-- 032_courier_remittances.sql SHA256 4be684c4236ba411362466cd5a79e997a211c52503996ba8ca5adebc67618517
-- Some installations already have these two columns from the manual settlement upgrade.
SET @ddl = IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='order_deliveries' AND column_name='settled'),'SELECT 1','ALTER TABLE order_deliveries ADD settled BOOLEAN NOT NULL DEFAULT FALSE');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @ddl = IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='order_deliveries' AND column_name='settled_at'),'SELECT 1','ALTER TABLE order_deliveries ADD settled_at TIMESTAMP NULL');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
CREATE TABLE courier_remittances (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 courier_id INT UNSIGNED NOT NULL, amount DECIMAL(12,2) NOT NULL,
 method VARCHAR(20) NOT NULL, receiving_account VARCHAR(100) NOT NULL, notes VARCHAR(500) NULL,
 staff_id INT UNSIGNED NOT NULL, request_key VARCHAR(100) NOT NULL UNIQUE, payload_hash CHAR(64) NOT NULL,
 received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(courier_id) REFERENCES couriers(id),FOREIGN KEY(staff_id) REFERENCES users(id)
);
CREATE TABLE courier_remittance_lines (
 remittance_id INT UNSIGNED NOT NULL, delivery_id INT UNSIGNED NOT NULL,
 expected_amount DECIMAL(12,2) NOT NULL, amount DECIMAL(12,2) NOT NULL,
 PRIMARY KEY(remittance_id,delivery_id), FOREIGN KEY(remittance_id) REFERENCES courier_remittances(id),
 FOREIGN KEY(delivery_id) REFERENCES order_deliveries(id)
);
-- Baseline installations have only the two original customer types.
SET @ddl = IF((SELECT column_type FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='customers' AND column_name='customer_type') = 'enum(''walk_in'',''loyalty'')','ALTER TABLE customers MODIFY customer_type ENUM(''walk_in'',''loyalty'',''courier'') NOT NULL DEFAULT ''walk_in''','SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;


-- 033_remittance_reversals.sql SHA256 484a16f305bd4acfeb77659b695aaeb0b61b942927b180dd6de0506e0edab12c
CREATE TABLE courier_remittance_reversals (
 remittance_id INT UNSIGNED PRIMARY KEY,
 reason VARCHAR(500) NOT NULL,
 staff_id INT UNSIGNED NOT NULL,
 reversed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(remittance_id) REFERENCES courier_remittances(id),
 FOREIGN KEY(staff_id) REFERENCES users(id)
);


-- 034_settlement_accounting.sql SHA256 cf0d8f6d2b8447a726fff54455960d95c73a3c3ba11572e88d643146de695e55
ALTER TABLE courier_remittances ADD business_receipt_date DATE NULL;
ALTER TABLE courier_remittance_lines
 ADD courier_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
 ADD other_deduction DECIMAL(12,2) NOT NULL DEFAULT 0,
 ADD deduction_reason VARCHAR(500) NULL,
 ADD retained_delivery DECIMAL(12,2) NOT NULL DEFAULT 0,
 ADD fifo_cost_total DECIMAL(14,2) NULL;


-- 035_unapplied_receipts.sql SHA256 a1d34205f911fd4034d474144538d72bdf951184ea69c05ff3c47fd87a795c66
ALTER TABLE courier_remittances ADD source_remittance_id INT UNSIGNED NULL,
 ADD CONSTRAINT fk_remittance_source FOREIGN KEY(source_remittance_id) REFERENCES courier_remittances(id);


-- 036_credit_receipts.sql SHA256 53b20e279c6f0a4b00244d3cdc5bb604a55c09309c9b129a2e6896f148766e6a
CREATE TABLE credit_receipts (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 customer_id INT UNSIGNED NOT NULL, order_id INT UNSIGNED NOT NULL,
 amount DECIMAL(12,2) NOT NULL, method VARCHAR(20) NOT NULL,
 receiving_account VARCHAR(100) NOT NULL, business_receipt_date DATE NOT NULL,
 staff_id INT UNSIGNED NOT NULL, notes VARCHAR(255) NULL,
 request_key VARCHAR(100) NOT NULL UNIQUE,payload_hash CHAR(64) NOT NULL,
 merchandise_amount DECIMAL(12,2) NOT NULL,merchandise_total DECIMAL(12,2) NOT NULL,
 fifo_cost_total DECIMAL(14,2) NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(customer_id) REFERENCES customers(id),FOREIGN KEY(order_id) REFERENCES orders(id)
);


-- 037_credit_reversals.sql SHA256 6aa43e553ef40e0f92c418919e2ef48b9cffe1f43e31a7f26f8a8b1436b8e16a
CREATE TABLE credit_receipt_reversals (
 receipt_id INT UNSIGNED PRIMARY KEY,
 reason VARCHAR(500) NOT NULL,staff_id INT UNSIGNED NOT NULL,
 business_date DATE NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(receipt_id) REFERENCES credit_receipts(id),FOREIGN KEY(staff_id) REFERENCES users(id)
);


-- 038_admin_role.sql SHA256 5940fb33a375952ca5451db2f6827d4c2ba5d84316e3bf7793eb8c3382d4f6d5
-- Preserve existing roles while enabling the explicitly unrestricted administrator role.
ALTER TABLE users MODIFY role ENUM('owner','cashier','admin') NOT NULL DEFAULT 'cashier';


-- 039_stock_adjustment_evidence.sql SHA256 b06a587fb7eea03eb1f3404c67b422dc814b05751c4c091852bd9519f2290810
CREATE TABLE inventory_adjustments (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 variant_id INT UNSIGNED NOT NULL,
 submission_key VARCHAR(100) NOT NULL UNIQUE,
 request_hash CHAR(64) NOT NULL,
 change_qty INT NOT NULL,
 previous_stock INT NOT NULL,
 resulting_stock INT NOT NULL,
 reason VARCHAR(500) NOT NULL,
 batch_allocations JSON NOT NULL,
 created_by INT UNSIGNED NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (variant_id) REFERENCES product_variants(id),
 FOREIGN KEY (created_by) REFERENCES users(id)
);


-- 040_unknown_inventory_cost.sql SHA256 bed787fe2663b89b0cab40d9aa77f79b1b8ebb9715fa72e1f6effcdc2be988c1
-- Preserve existing values: historical zero costs cannot be classified without evidence.
ALTER TABLE product_variants MODIFY cost_price DECIMAL(10,2) NULL DEFAULT NULL;
ALTER TABLE stock_batches MODIFY unit_cost DECIMAL(10,2) NULL;


-- 041_collection_cost_allocations.sql SHA256 00a75f606736d41a280f9429813c21acce8e6e03de68c3e17fc77768fef040b1
-- Do not backfill historical recognition with guessed allocations.
ALTER TABLE credit_receipts ADD COLUMN recognized_fifo_cost DECIMAL(16,2) NULL;
ALTER TABLE courier_remittance_lines ADD COLUMN recognized_fifo_cost DECIMAL(16,2) NULL;


-- 042_product_visibility_prerequisite.sql SHA256 a2020d5e22047db4a469481cc57b0a67b0a0aded81b089ed925c5a8ed8ed7aa8
-- Some installations added this existing feature manually. Retain their values.
SET @visibility_ddl = (SELECT IF(COUNT(*)=0,
 'ALTER TABLE products ADD COLUMN show_on_website BOOLEAN NOT NULL DEFAULT TRUE',
 'SELECT 1') FROM information_schema.columns
 WHERE table_schema=DATABASE() AND table_name='products' AND column_name='show_on_website');
PREPARE visibility_statement FROM @visibility_ddl;
EXECUTE visibility_statement;
DEALLOCATE PREPARE visibility_statement;


-- 043_settlement_deduction_cost.sql SHA256 adb14c96d427b0a5ea8372a7b5dd72c17de1b35267b74c98f96d5148dbb3be58
-- Preserve unknown historical allocations; new settlement facts capture this at posting.
ALTER TABLE courier_remittance_lines ADD COLUMN recognized_deduction_cost DECIMAL(16,2) NULL;


-- 044_warranty_snapshots.sql SHA256 5e4ce0ec29f4cc04bc08fc97dcec6563cede85b2043073116a28f0db4bbe069b
ALTER TABLE product_variants ADD COLUMN warranty_terms JSON NULL;
ALTER TABLE order_items ADD COLUMN warranty_snapshot JSON NULL,
 ADD COLUMN warranty_serials JSON NULL, ADD COLUMN warranty_start_date DATE NULL;


-- 045_website_studio.sql SHA256 4d93f79efff4838392ff6a25abe59ad86cfb7bfc2dd8815b4e189556cafedbe4
-- Additive staging migration. Existing website_content remains the published store.
-- Do not execute against production without approved release and verified backup.
CREATE TABLE IF NOT EXISTS website_studio_draft (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  document JSON NOT NULL,
  version INT UNSIGNED NOT NULL DEFAULT 0,
  updated_by INT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS website_studio_revisions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  document JSON NOT NULL,
  source_version INT UNSIGNED NOT NULL,
  action VARCHAR(20) NOT NULL,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 046_category_filters.sql SHA256 e73faa9bfeac57a7ede766a963b2fa941cf3ac7b9cc2ebfacb8449fcb423ff55
-- Additive website metadata. Does not modify products, identifiers or stock.
CREATE TABLE IF NOT EXISTS website_category_filters (
  category_id INT UNSIGNED NOT NULL PRIMARY KEY,
  definitions JSON NOT NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS website_variant_attributes (
  variant_id INT UNSIGNED NOT NULL PRIMARY KEY,
  attribute_values JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;


-- 047_website_product_content.sql SHA256 7e9edd978d31db275ff515b6269c442010cc22c88cb1e1290e87975746cd351b
CREATE TABLE IF NOT EXISTS website_product_content (
  product_id INT UNSIGNED NOT NULL PRIMARY KEY,
  attribute_values JSON NOT NULL,
  media JSON NOT NULL,
  specifications TEXT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT website_product_content_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;


-- 048_website_reservations.sql SHA256 658371bbb5ff5b003534764263b6f61cd4b62fcae5f4846ed8b5fec2ee38d329
CREATE TABLE IF NOT EXISTS website_stock_reservations (
  order_id INT UNSIGNED NOT NULL,
  variant_id INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  state ENUM('active','consumed','released') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY(order_id,variant_id),
  KEY reservation_availability(variant_id,state),
  CONSTRAINT reservation_order FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT reservation_variant FOREIGN KEY(variant_id) REFERENCES product_variants(id)
) ENGINE=InnoDB;


-- 049_delivery_rates_and_fulfilment.sql SHA256 ab4187e71b861fe0a76a38e96636e8553a2cc295764dcbbc246c9b6b7c1de6ee
CREATE TABLE delivery_kg_rates (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 zone_id INT UNSIGNED NOT NULL, courier_id INT UNSIGNED NULL,
 first_kg DECIMAL(12,2) NOT NULL, additional_kg DECIMAL(12,2) NOT NULL,
 packaging_grams INT UNSIGNED NOT NULL,
 effective_from DATE NOT NULL,effective_to DATE NULL,
 created_by INT UNSIGNED NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(zone_id) REFERENCES delivery_zones(id),FOREIGN KEY(courier_id) REFERENCES couriers(id)
);
ALTER TABLE orders ADD COLUMN delivery_calculation JSON NULL,
 ADD COLUMN fulfilment_status VARCHAR(30) NULL;
CREATE TABLE fulfilment_events (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,order_id INT UNSIGNED NOT NULL,
 previous_status VARCHAR(30) NULL,status VARCHAR(30) NOT NULL,
 staff_id INT UNSIGNED NULL,reason VARCHAR(500) NULL,correction BOOLEAN NOT NULL DEFAULT 0,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(order_id) REFERENCES orders(id),KEY(order_id,id)
);


-- 050_cash_reconciliation_and_refund_evidence.sql SHA256 9543e0427250801523380afeb7509addbcaef669a93399325b38322137e86644
CREATE TABLE refund_payment_evidence (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,return_id INT UNSIGNED NOT NULL,
 method VARCHAR(24) NOT NULL,account VARCHAR(100) NOT NULL,business_date DATE NOT NULL,
 amount DECIMAL(12,2) NOT NULL,merchandise_reversal DECIMAL(12,2) NULL,fifo_reversal DECIMAL(14,2) NULL,
 evidence JSON NOT NULL,reason VARCHAR(500) NOT NULL,staff_id INT UNSIGNED NOT NULL,
 request_key VARCHAR(100) NOT NULL UNIQUE,payload_hash CHAR(64) NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,KEY(return_id),
 FOREIGN KEY(return_id) REFERENCES order_returns(id)
);
CREATE TABLE refund_payment_reversals (
 evidence_id BIGINT UNSIGNED PRIMARY KEY,business_date DATE NOT NULL,
 reason VARCHAR(500) NOT NULL,staff_id INT UNSIGNED NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(evidence_id) REFERENCES refund_payment_evidence(id)
);
CREATE TABLE cash_days (
 business_date DATE PRIMARY KEY,opening_cash DECIMAL(14,2) NOT NULL,
 reason VARCHAR(500) NOT NULL,staff_id INT UNSIGNED NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE drawer_movements (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,business_date DATE NOT NULL,
 amount DECIMAL(14,2) NOT NULL,reason VARCHAR(500) NOT NULL,staff_id INT UNSIGNED NOT NULL,
 request_key VARCHAR(100) NOT NULL UNIQUE,payload_hash CHAR(64) NOT NULL,
 reverses_id BIGINT UNSIGNED NULL UNIQUE,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(business_date) REFERENCES cash_days(business_date),FOREIGN KEY(reverses_id) REFERENCES drawer_movements(id)
);
CREATE TABLE cash_closings (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,business_date DATE NOT NULL,
 expected_cash DECIMAL(14,2) NOT NULL,counted_cash DECIMAL(14,2) NOT NULL,variance DECIMAL(14,2) NOT NULL,
 reason VARCHAR(500) NOT NULL,staff_id INT UNSIGNED NOT NULL,
 facts_sha256 CHAR(64) NOT NULL,snapshot JSON NOT NULL,
 request_key VARCHAR(100) NOT NULL UNIQUE,payload_hash CHAR(64) NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(business_date) REFERENCES cash_days(business_date)
);


-- 051_inventory_receiving_controls.sql SHA256 f2dc2ffdc695d6b50aca5651d17364e7579206afe91e2cca47863a259109449e
-- Additive operational evidence only. No historical quantities/costs/balances inferred.
CREATE TABLE inventory_operations (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, operation VARCHAR(40) NOT NULL,
 request_key VARCHAR(100) NOT NULL UNIQUE, request_hash CHAR(64) NOT NULL,
 reason VARCHAR(500) NOT NULL, staff_id INT UNSIGNED NOT NULL,
 evidence JSON NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE inventory_locations (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL UNIQUE,
 is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE batch_locations (
 batch_id INT UNSIGNED NOT NULL, location_id INT UNSIGNED NOT NULL,
 quantity INT UNSIGNED NOT NULL, PRIMARY KEY(batch_id,location_id),
 FOREIGN KEY(batch_id) REFERENCES stock_batches(id),
 FOREIGN KEY(location_id) REFERENCES inventory_locations(id)
);
CREATE TABLE purchase_receipt_exceptions (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 purchase_order_item_id INT UNSIGNED NOT NULL, operation_id BIGINT UNSIGNED NOT NULL,
 disposition ENUM('quarantine','shortage') NOT NULL, quantity INT UNSIGNED NOT NULL,
 quantity_remaining INT UNSIGNED NOT NULL DEFAULT 0, unit_cost DECIMAL(12,2) NULL,
 FOREIGN KEY(purchase_order_item_id) REFERENCES purchase_order_items(id),
 FOREIGN KEY(operation_id) REFERENCES inventory_operations(id)
);
CREATE TABLE purchase_obligation_adjustments (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, purchase_order_id INT UNSIGNED NOT NULL,
 amount DECIMAL(12,2) NOT NULL, operation_id BIGINT UNSIGNED NOT NULL,
 FOREIGN KEY(purchase_order_id) REFERENCES purchase_orders(id),
 FOREIGN KEY(operation_id) REFERENCES inventory_operations(id)
);
CREATE TABLE purchase_late_costs (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, purchase_order_id INT UNSIGNED NOT NULL,
 charge_id INT UNSIGNED NOT NULL, operation_id BIGINT UNSIGNED NOT NULL,
 business_date DATE NOT NULL, amount DECIMAL(12,2) NOT NULL,
 capitalized DECIMAL(12,2) NOT NULL, period_expense DECIMAL(12,2) NOT NULL,
 FOREIGN KEY(purchase_order_id) REFERENCES purchase_orders(id),
 FOREIGN KEY(charge_id) REFERENCES purchase_receipt_charges(id),
 FOREIGN KEY(operation_id) REFERENCES inventory_operations(id)
);


-- 052_release_workflows.sql SHA256 010091ad2d9af0b7b132238d87b00f0b8dc39703547ed27cd1ea6382079c203c
-- New controls have no inferred historical costs, dates, balances or consent.
CREATE TABLE operational_settings (
 id TINYINT UNSIGNED PRIMARY KEY, content JSON NOT NULL, version INT UNSIGNED NOT NULL DEFAULT 1,
 updated_by INT UNSIGNED NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
CREATE TABLE supplier_variant_references (
 supplier_id INT UNSIGNED NOT NULL,variant_id INT UNSIGNED NOT NULL,reference VARCHAR(100) NOT NULL,
 PRIMARY KEY(supplier_id,variant_id),UNIQUE KEY(supplier_id,reference),
 FOREIGN KEY(supplier_id) REFERENCES suppliers(id),FOREIGN KEY(variant_id) REFERENCES product_variants(id)
);
CREATE TABLE customer_message_preferences (
 customer_id INT UNSIGNED PRIMARY KEY,marketing BOOLEAN NOT NULL DEFAULT FALSE,service_messages BOOLEAN NOT NULL DEFAULT FALSE,
 unsubscribed BOOLEAN NOT NULL DEFAULT FALSE,version INT UNSIGNED NOT NULL DEFAULT 1,
 reason VARCHAR(500) NOT NULL,updated_by INT UNSIGNED NOT NULL,updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(customer_id) REFERENCES customers(id)
);
CREATE TABLE credit_due_dates (
 order_id INT UNSIGNED PRIMARY KEY,due_date DATE NOT NULL,reason VARCHAR(500) NOT NULL,
 updated_by INT UNSIGNED NOT NULL,updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(order_id) REFERENCES orders(id)
);
CREATE TABLE message_outbox (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,customer_id INT UNSIGNED NOT NULL,order_id INT UNSIGNED NULL,
 purpose ENUM('credit','loyalty') NOT NULL,dedupe_key VARCHAR(140) NOT NULL UNIQUE,
 payload JSON NOT NULL,status ENUM('queued','unavailable','mocked','cancelled','sent','failed') NOT NULL DEFAULT 'queued',
 provider_reference VARCHAR(200) NULL,error VARCHAR(500) NULL,created_by INT UNSIGNED NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(customer_id) REFERENCES customers(id)
);
CREATE TABLE shipment_submissions (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,order_id INT UNSIGNED NOT NULL UNIQUE,
 request_key VARCHAR(100) NOT NULL UNIQUE,payload_hash CHAR(64) NOT NULL,parcel JSON NOT NULL,
 state ENUM('prepared','unavailable','mocked','submitted','failed','unknown','cancelled') NOT NULL DEFAULT 'prepared',
 tracking_number VARCHAR(100) NULL,provider_reference VARCHAR(200) NULL,error VARCHAR(500) NULL,
 staff_id INT UNSIGNED NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(order_id) REFERENCES orders(id)
);
CREATE TABLE unlinked_returns (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,variant_id INT UNSIGNED NOT NULL,quantity INT UNSIGNED NOT NULL,
 approved_refund DECIMAL(12,2) NOT NULL,method VARCHAR(24) NOT NULL,account VARCHAR(100) NOT NULL,business_date DATE NOT NULL,
 disposition ENUM('quarantine','disposed') NOT NULL,customer_id INT UNSIGNED NULL,
 operation_id BIGINT UNSIGNED NOT NULL,FOREIGN KEY(variant_id) REFERENCES product_variants(id),
 FOREIGN KEY(operation_id) REFERENCES inventory_operations(id)
);
CREATE TABLE return_inventory_lots (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,return_id INT UNSIGNED NULL,unlinked_id BIGINT UNSIGNED NULL,
 variant_id INT UNSIGNED NOT NULL,batch_id INT UNSIGNED NULL,quantity INT UNSIGNED NOT NULL,
 quantity_remaining INT UNSIGNED NOT NULL,unit_cost DECIMAL(12,2) NULL,received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(return_id) REFERENCES order_returns(id),FOREIGN KEY(unlinked_id) REFERENCES unlinked_returns(id),
 FOREIGN KEY(batch_id) REFERENCES stock_batches(id),FOREIGN KEY(variant_id) REFERENCES product_variants(id)
);
ALTER TABLE order_returns ADD COLUMN disposition VARCHAR(30) NULL;
ALTER TABLE products MODIFY COLUMN category_id INT UNSIGNED NULL;


-- 053_batch_metadata_and_report_refresh.sql SHA256 15c01245d389ef81fe584ae999bf85c2fe2e00021ad581f3fffda6a644df421e
-- Optional batch facts remain NULL until evidenced; reporting snapshots are derived only.
ALTER TABLE stock_batches ADD COLUMN batch_reference VARCHAR(100) NULL, ADD COLUMN expires_on DATE NULL;
ALTER TABLE order_items ADD COLUMN product_snapshot JSON NULL;
CREATE TABLE report_refreshes (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,staff_id INT UNSIGNED NOT NULL,
 source_hash CHAR(64) NOT NULL,facts_count INT UNSIGNED NOT NULL,inserted_count INT UNSIGNED NOT NULL,
 updated_count INT UNSIGNED NOT NULL,retired_count INT UNSIGNED NOT NULL,
 quality JSON NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE report_fact_snapshots (
 fact_key VARCHAR(180) PRIMARY KEY,fact_hash CHAR(64) NOT NULL,payload JSON NOT NULL,
 active BOOLEAN NOT NULL DEFAULT TRUE,refresh_id BIGINT UNSIGNED NOT NULL,
 FOREIGN KEY(refresh_id) REFERENCES report_refreshes(id)
);
CREATE TABLE report_fact_history (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,fact_key VARCHAR(180) NOT NULL,
 previous_hash CHAR(64) NOT NULL,previous_payload JSON NOT NULL,refresh_id BIGINT UNSIGNED NOT NULL,
 FOREIGN KEY(refresh_id) REFERENCES report_refreshes(id)
);
CREATE TABLE website_collections (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,order_id INT UNSIGNED NOT NULL,
 amount DECIMAL(12,2) NOT NULL,method VARCHAR(24) NOT NULL,account VARCHAR(100) NOT NULL,
 reference VARCHAR(100) NOT NULL,business_date DATE NOT NULL,tendered DECIMAL(12,2) NULL,change_given DECIMAL(12,2) NOT NULL DEFAULT 0,
 merchandise_amount DECIMAL(12,2) NOT NULL,recognized_fifo_cost DECIMAL(14,2) NULL,
 request_key VARCHAR(100) NOT NULL UNIQUE,payload_hash CHAR(64) NOT NULL,
 staff_id INT UNSIGNED NOT NULL,reason VARCHAR(500) NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 KEY(order_id,reference),FOREIGN KEY(order_id) REFERENCES orders(id)
);
CREATE TABLE website_collection_reversals (
 collection_id BIGINT UNSIGNED PRIMARY KEY,business_date DATE NOT NULL,reason VARCHAR(500) NOT NULL,
 staff_id INT UNSIGNED NOT NULL,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(collection_id) REFERENCES website_collections(id)
);


-- 054_receipt_credit_snapshot.sql SHA256 b67c6789eb8615f9830a3d54044b215a14ec9636e4ff2653c88bdd8afc1fef43
-- Historical balances are deliberately not backfilled from today's customer balance.
ALTER TABLE orders ADD COLUMN credit_balance_snapshot JSON NULL;


-- 055_inventory_cutover.sql SHA256 f52e0a1110797374c94f1409f6bd8a3edf4d80be9a89250591ea5cdeb4f0f687
-- Schema only. Activating a boundary and entering stock are separate owner actions.
CREATE TABLE IF NOT EXISTS inventory_cutover (
  id TINYINT UNSIGNED PRIMARY KEY,
  activated_at DATETIME(6) NULL,
  business_date DATE NULL,
  staff_id INT UNSIGNED NULL,
  reason TEXT NULL,
  sales_paused TINYINT(1) NOT NULL DEFAULT 0,
  legacy_batch_max INT UNSIGNED NOT NULL DEFAULT 0,
  legacy_order_max INT UNSIGNED NOT NULL DEFAULT 0,
  legacy_return_lot_max INT UNSIGNED NOT NULL DEFAULT 0,
  legacy_exception_max INT UNSIGNED NOT NULL DEFAULT 0,
  operation_id INT UNSIGNED NULL
) ENGINE=InnoDB;
INSERT IGNORE INTO inventory_cutover(id) VALUES(1);
CREATE TABLE IF NOT EXISTS inventory_cutover_evidence (
  variant_id INT UNSIGNED PRIMARY KEY,
  operation_id INT UNSIGNED NOT NULL,
  evidence JSON NOT NULL,
  evidence_sha256 CHAR(64) NOT NULL
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS inventory_opening_entries (
  variant_id INT UNSIGNED PRIMARY KEY,
  quantity INT UNSIGNED NOT NULL,
  unit_cost DECIMAL(14,2) NULL,
  cost_evidence TEXT NULL,
  observed_on DATE NOT NULL,
  counted_at VARCHAR(50) NULL,
  movement_evidence TEXT NOT NULL,
  state ENUM('awaiting_cost','ready') NOT NULL,
  batch_id INT UNSIGNED NULL,
  operation_id INT UNSIGNED NOT NULL,
  entered_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB;
