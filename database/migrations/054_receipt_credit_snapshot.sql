-- Historical balances are deliberately not backfilled from today's customer balance.
ALTER TABLE orders ADD COLUMN credit_balance_snapshot JSON NULL;
