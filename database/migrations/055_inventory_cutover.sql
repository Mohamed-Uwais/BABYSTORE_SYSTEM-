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
