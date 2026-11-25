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
