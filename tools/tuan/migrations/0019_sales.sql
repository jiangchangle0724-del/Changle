-- 限时特价 (Steve's "继续", 2026-12-02: src/engine/sale.ts). An item's sale: its price in cents and
-- the moments it starts and is over, all three or none.
ALTER TABLE items ADD COLUMN sale_price INTEGER CHECK (sale_price IS NULL OR sale_price > 0);
ALTER TABLE items ADD COLUMN sale_from INTEGER;
ALTER TABLE items ADD COLUMN sale_until INTEGER;
