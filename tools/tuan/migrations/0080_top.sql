-- 热门 15 (Steve, 2026-12-21; the free version, 2026-12-22): src/engine/top.ts says the rules.
-- An order the shop's own people placed: it counts as an order, and not as somebody who wanted the good.
ALTER TABLE orders ADD COLUMN own INTEGER NOT NULL DEFAULT 0;
CREATE INDEX orders_lately ON orders (created_at);
-- A good put at the top of home for a day (its options are one good, so by its name). `kind`: a place anybody may have, or
-- one of those kept for members. `account`: who put it there.
CREATE TABLE promos (
  day TEXT NOT NULL,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  offer_id TEXT NOT NULL REFERENCES offers(id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('free', 'member')),
  account TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (day, offer_id, name)
);
CREATE INDEX promos_shop ON promos (shop_id, day);
CREATE INDEX promos_account ON promos (account, day) WHERE kind = 'member';
-- Orders with a good in them that its buyer opened from there within the day before.
CREATE TABLE promo_sales (
  order_code TEXT NOT NULL REFERENCES orders(code),
  offer_id TEXT NOT NULL,
  name TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (order_code, offer_id, name)
);
CREATE INDEX promo_sales_good ON promo_sales (offer_id, name, at);
-- The best sellers, as they were last counted (every hour, src/server/top.ts): [{ shop, name, buyers }].
CREATE TABLE top_best (id INTEGER PRIMARY KEY CHECK (id = 1), at INTEGER NOT NULL, goods TEXT NOT NULL);
