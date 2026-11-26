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

-- Expense tracking tables

CREATE TABLE IF NOT EXISTS expense_categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS expenses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  expense_date DATE NOT NULL,
  description VARCHAR(255),
  payment_method ENUM('cash','card','bank_transfer','other') DEFAULT 'cash',
  receipt_url VARCHAR(500),
  is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  recurring_day TINYINT UNSIGNED NULL,
  created_by INT UNSIGNED,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES expense_categories(id),
  FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_expense_date (expense_date)
);

-- Seed default categories
INSERT INTO expense_categories (name, is_recurring) VALUES
  ('Rent', TRUE),
  ('Electricity', TRUE),
  ('Water', TRUE),
  ('Internet/Phone', TRUE),
  ('Transport/Fuel', FALSE),
  ('Packaging Materials', FALSE),
  ('Courier Charges', FALSE),
  ('Staff Salary', TRUE),
  ('Marketing/Ads', FALSE),
  ('Bank Charges', TRUE),
  ('Maintenance', FALSE),
  ('Miscellaneous', FALSE);
