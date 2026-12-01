-- What buyers say about a shop (Steve, 2026-11-30: "做评价"): one review an order, written by its
-- buyer once it's in their hands (handed over or sent), from their order's page; stars from one to
-- five and a few words. The merchant may answer each once, and change the answer; the site's owner
-- may take one down. Its buyer's name is kept as it shows (王*美), with what the order held.
CREATE TABLE reviews (
  order_code TEXT PRIMARY KEY REFERENCES orders (code) ON DELETE CASCADE,
  shop_id TEXT NOT NULL REFERENCES shops (id),
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  words TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  goods TEXT NOT NULL DEFAULT '',
  reply TEXT NOT NULL DEFAULT '',
  replied_at INTEGER,
  hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
  created_at INTEGER NOT NULL
);
CREATE INDEX reviews_by_shop ON reviews (shop_id, created_at);
