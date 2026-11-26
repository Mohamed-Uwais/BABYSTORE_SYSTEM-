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
