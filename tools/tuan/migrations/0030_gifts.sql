-- 商家发券 (Steve's "继续", 2026-12-04): coupons a shop sent its buyers' numbers (店铺券), a sending
-- at a time; and the order that used one (one order that stands a coupon, kept to by the index).
CREATE TABLE gifts (
  id TEXT PRIMARY KEY,
  batch TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  phone_key TEXT NOT NULL,
  off INTEGER NOT NULL,
  min INTEGER NOT NULL,
  until INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  told INTEGER
);
CREATE INDEX gifts_by_phone ON gifts (shop_id, phone_key);
CREATE INDEX gifts_by_batch ON gifts (shop_id, batch);
CREATE INDEX gifts_untold ON gifts (created_at) WHERE told IS NULL;
ALTER TABLE orders ADD COLUMN gift_id TEXT;
CREATE UNIQUE INDEX orders_gift ON orders (gift_id) WHERE gift_id IS NOT NULL AND status != 'cancelled';
