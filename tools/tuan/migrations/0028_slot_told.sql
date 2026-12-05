-- 预约提醒 (Steve's "继续", 2026-12-04): when a buyer was told their booked time is near (once).
ALTER TABLE orders ADD COLUMN slot_told INTEGER;
CREATE INDEX orders_slot_soon ON orders (slot_at) WHERE slot_at IS NOT NULL AND slot_told IS NULL;
