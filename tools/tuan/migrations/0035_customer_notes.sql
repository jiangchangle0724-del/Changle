-- 顾客备注和标签 (Steve's "继续", 2026-12-04): a shop's own note and tags for one of its customers
-- (a phone number, by its last ten digits), seen only by its people.
CREATE TABLE customer_notes (
  shop_id TEXT NOT NULL,
  phone_key TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (shop_id, phone_key)
);
