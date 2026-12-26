-- 订单留言 (T144, 2026-12-24): what a buyer and the shop write to each other on an order (src/engine/talk.ts).
-- `ready`: one of the lines ready to send, which each of them reads in their own language, or '' for words of their own.
CREATE TABLE order_notes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL REFERENCES orders (code) ON DELETE CASCADE,
  by_shop INTEGER NOT NULL,
  ready TEXT NOT NULL DEFAULT '',
  words TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL
);
CREATE INDEX order_notes_by_code ON order_notes (code, at);

-- Where an order's writing stands, a row once something's been written: how many, the last of them, the last from each of
-- the two and when each last looked. The lists read this and never the notes.
CREATE TABLE order_talks (
  code TEXT PRIMARY KEY REFERENCES orders (code) ON DELETE CASCADE,
  shop_id TEXT NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  offer_id TEXT NOT NULL REFERENCES offers (id) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  by_shop INTEGER NOT NULL,
  ready TEXT NOT NULL DEFAULT '',
  words TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL,
  buyer_at INTEGER NOT NULL DEFAULT 0,
  shop_at INTEGER NOT NULL DEFAULT 0,
  buyer_seen INTEGER NOT NULL DEFAULT 0,
  shop_seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX order_talks_by_offer ON order_talks (offer_id);
CREATE INDEX order_talks_by_age ON order_talks (at);
-- (what waits for a shop to look at: a few, however many it ever had)
CREATE INDEX order_talks_fresh ON order_talks (shop_id) WHERE buyer_at > shop_seen;

-- (0077_tallies: whatever a shop's pages show, changed, so they're read again)
CREATE TRIGGER order_talks_rev_in AFTER INSERT ON order_talks BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER order_talks_rev_up AFTER UPDATE ON order_talks BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER order_talks_rev_out AFTER DELETE ON order_talks BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;

-- 示例店: two orders of each one's samples (0067_sample_orders) have something written on them, for whoever looks around its
-- back office: one its buyer still waits for an answer to, and one that's been answered.
INSERT INTO order_notes (id, code, by_shop, ready, words, at)
SELECT 'sample1' || o.code, o.code, 0, 'late', '', o.created_at + 2400000
FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1 AND f.kind = 'store' AND o.sample = 1 AND o.seq = 2;
INSERT INTO order_notes (id, code, by_shop, ready, words, at)
SELECT 'sample2' || o.code, o.code, 0, '', '我大概到得早一点，可以先来取吗？', o.created_at + 1800000
FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1 AND f.kind = 'store' AND o.sample = 1 AND o.seq = 3;
INSERT INTO order_notes (id, code, by_shop, ready, words, at)
SELECT 'sample3' || o.code, o.code, 1, 'yes', '', o.created_at + 2100000
FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1 AND f.kind = 'store' AND o.sample = 1 AND o.seq = 3;
INSERT INTO order_talks (code, shop_id, offer_id, n, by_shop, ready, words, at, buyer_at, shop_at, buyer_seen, shop_seen)
SELECT o.code, f.shop_id, o.offer_id, 1, 0, 'late', '', o.created_at + 2400000, o.created_at + 2400000, 0, o.created_at + 2400000, 0
FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1 AND f.kind = 'store' AND o.sample = 1 AND o.seq = 2;
INSERT INTO order_talks (code, shop_id, offer_id, n, by_shop, ready, words, at, buyer_at, shop_at, buyer_seen, shop_seen)
SELECT o.code, f.shop_id, o.offer_id, 2, 1, 'yes', '', o.created_at + 2100000, o.created_at + 1800000, o.created_at + 2100000, o.created_at + 2100000, o.created_at + 2100000
FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1 AND f.kind = 'store' AND o.sample = 1 AND o.seq = 3;
