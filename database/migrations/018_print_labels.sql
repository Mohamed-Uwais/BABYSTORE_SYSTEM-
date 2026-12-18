-- Print & Labels schema. Safe to run repeatedly, with `mysql <database> < 018_print_labels.sql`
-- or with the migration runner. Does not need the schema_migrations table.

CREATE TABLE IF NOT EXISTS print_profiles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type ENUM('receipt','label') NOT NULL,
  name VARCHAR(100) NOT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  settings JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  -- allows only one default per type
  default_type VARCHAR(10) GENERATED ALWAYS AS (IF(is_default = 1, type, NULL)) STORED,
  UNIQUE KEY uq_print_profile_name (type, name),
  UNIQUE KEY uq_print_profile_default (default_type)
) ENGINE=InnoDB;

-- Seeded only into an empty table, so a rerun never restores a renamed or deleted profile.
INSERT INTO print_profiles (type, name, is_default, settings)
SELECT type, name, is_default, settings FROM (
  SELECT 'receipt' AS type, 'Receipt 80mm' AS name, 1 AS is_default, '{"paperWidth":80,"marginLeft":2,"marginRight":2,"marginTop":2,"marginBottom":4,"fontFamily":"courier","baseFont":12,"itemFont":13,"weight":"bold","show":{"logo":true,"shop":true,"billNo":true,"customer":true,"cashier":true,"discount":true,"savings":true,"payments":true,"loyalty":true,"footer":true},"barcode":{"enabled":true,"position":"bottom","height":10,"barDots":2,"showNumber":true}}' AS settings
  UNION ALL SELECT 'label' AS type, 'Label 30x20' AS name, 1 AS is_default, '{"width":30,"height":20,"gap":2,"columns":1,"columnGap":2,"marginTop":1,"marginBottom":1,"marginLeft":1,"marginRight":1,"offsetX":0,"offsetY":0,"orientation":"normal","barcodeType":"CODE128","barcodeHeight":7,"barDots":2,"fontSize":8,"show":{"sku":false,"name":true,"variant":true,"price":true,"shop":false}}' AS settings
  UNION ALL SELECT 'label' AS type, 'Label 38x25' AS name, 0 AS is_default, '{"width":38,"height":25,"gap":2,"columns":1,"columnGap":2,"marginTop":1,"marginBottom":1,"marginLeft":1,"marginRight":1,"offsetX":0,"offsetY":0,"orientation":"normal","barcodeType":"CODE128","barcodeHeight":6,"barDots":2,"fontSize":10,"show":{"sku":true,"name":true,"variant":true,"price":true,"shop":false},"direction":0}' AS settings
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM print_profiles);

SET @missing = (SELECT COUNT(*) = 0 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_variants' AND COLUMN_NAME = 'barcode_value');
SET @sql = IF(@missing, 'ALTER TABLE product_variants ADD COLUMN barcode_value BIGINT UNSIGNED NULL', 'DO 0');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @missing = (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_variants' AND INDEX_NAME = 'uq_variant_barcode_value');
SET @sql = IF(@missing, 'ALTER TABLE product_variants ADD UNIQUE KEY uq_variant_barcode_value (barcode_value)', 'DO 0');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- One-row counter so two "generate" requests can never receive the same number.
CREATE TABLE IF NOT EXISTS barcode_sequence (
  id TINYINT UNSIGNED PRIMARY KEY,
  last_issued BIGINT UNSIGNED NOT NULL
) ENGINE=InnoDB;
INSERT IGNORE INTO barcode_sequence (id, last_issued) VALUES (1, 100000);
