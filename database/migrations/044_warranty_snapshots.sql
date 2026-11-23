ALTER TABLE product_variants ADD COLUMN warranty_terms JSON NULL;
ALTER TABLE order_items ADD COLUMN warranty_snapshot JSON NULL,
 ADD COLUMN warranty_serials JSON NULL, ADD COLUMN warranty_start_date DATE NULL;
