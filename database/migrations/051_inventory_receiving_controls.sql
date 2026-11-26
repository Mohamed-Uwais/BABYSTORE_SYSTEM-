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
