-- A good's price before (Steve, 2026-11-30: as professional as Uber, learning from Shopify and Taobao):
-- what Shopify calls a compare-at price and Taobao a 划线价. Buyers see it struck through beside the
-- price, with what they save, only while it's above the price. Cents, or null for none.
ALTER TABLE items ADD COLUMN compare_at INTEGER CHECK (compare_at IS NULL OR compare_at > 0);
