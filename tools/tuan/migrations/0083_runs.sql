-- 送货路线 (T115, 2026-12-23): a round of deliveries, from when the driver sets off to the last door (src/engine/run.ts). Its
-- stops are kept whole, in the order they're gone to: [{"code","state","at"}]. account: the changle.ca account that drives
-- it ('' once that's deleted). rev: up with every move, so two phones can't write over each other.
CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops (id),
  account TEXT NOT NULL,
  who TEXT NOT NULL,
  stops TEXT NOT NULL,
  rev INTEGER NOT NULL DEFAULT 0,
  started_at INTEGER NOT NULL,
  ended_at INTEGER
);
CREATE INDEX runs_shop ON runs (shop_id, started_at);
-- The round an order is brought in, the latest: whoever ordered sees how many doors are still before theirs.
ALTER TABLE orders ADD COLUMN run TEXT;
-- What's still to be brought to people's doors, found without reading a shop's years of orders.
CREATE INDEX orders_to_bring ON orders (offer_id) WHERE how = 'delivery' AND status = 'confirmed' AND picked_at IS NULL;
-- (a shop's pages hear of a round as of anything else there: 0077_tallies)
CREATE TRIGGER runs_rev_in AFTER INSERT ON runs BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER runs_rev_up AFTER UPDATE ON runs BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
