-- 税和小费 (T73; Steve, 2026-12-20): a shop may charge GST and PST and take tips (src/engine/tax.ts).
-- A good's taxes as the merchant ticked them (null: the shop's own way); each order line's taxes as charged;
-- each order's GST, PST and tip in cents, and the rates it was charged at (hundredths of a percent).
ALTER TABLE items ADD COLUMN taxed INTEGER;
ALTER TABLE order_items ADD COLUMN taxed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN gst INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN pst INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN tip INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN gst_rate INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN pst_rate INTEGER NOT NULL DEFAULT 0;
