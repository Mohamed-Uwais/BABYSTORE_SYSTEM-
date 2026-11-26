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
