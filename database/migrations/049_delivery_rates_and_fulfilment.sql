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
