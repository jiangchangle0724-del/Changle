-- 类似商品 · 为你推荐 (Steve, 2026-12-25; src/engine/near.ts says the rules): the goods shops promote under others' goods like
-- theirs, a day at a time, as `promos` has those at the top of home.
CREATE TABLE near_promos (
  day TEXT NOT NULL,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  offer_id TEXT NOT NULL REFERENCES offers(id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'free',
  account TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (day, offer_id, name)
);
CREATE INDEX near_promos_shop ON near_promos (shop_id, day);
-- Orders with a good in them that its buyer opened from there within the day before.
CREATE TABLE near_sales (
  order_code TEXT NOT NULL REFERENCES orders(code),
  offer_id TEXT NOT NULL,
  name TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (order_code, offer_id, name)
);
CREATE INDEX near_sales_good ON near_sales (offer_id, name, at);
