-- 有位告诉我 (T128: src/engine/seats.ts, src/server/seats.ts). A phone that wants to hear when a time that is full frees up:
-- a row each, until there is nothing to wait for any more (`until`), or it says so. `at` none: any time that day.
-- `token` is all the phone has to take it back with; `told_at` is when it was told, none since it was last full. Nobody's name.
CREATE TABLE seat_waits (
  token TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  day TEXT NOT NULL,
  at INTEGER,
  minutes INTEGER NOT NULL,
  until INTEGER NOT NULL,
  endpoint TEXT,
  p256dh TEXT,
  auth TEXT,
  lang TEXT NOT NULL DEFAULT 'zh',
  created_at INTEGER NOT NULL,
  told_at INTEGER
);
CREATE INDEX seat_waits_shop ON seat_waits (shop_id, until);
CREATE INDEX seat_waits_until ON seat_waits (until);
CREATE UNIQUE INDEX seat_waits_phone ON seat_waits (shop_id, kind, day, COALESCE(at, 0), minutes, endpoint) WHERE endpoint IS NOT NULL;
-- The shop's open board hears that someone waits, or no more (0077_tallies.sql).
CREATE TRIGGER seat_waits_rev_in AFTER INSERT ON seat_waits BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER seat_waits_rev_out AFTER DELETE ON seat_waits BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
-- 示例店 (T126 looked for a cake under a name it does not have): the new bun is sold out and eight people wait for it, so whoever looks sees 到货告诉我.
UPDATE items SET stock = sold WHERE name LIKE '抹茶红豆麻薯包%' AND offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1));
INSERT INTO waits (token, item_id, lang, created_at)
  SELECT 'example' || lower(hex(randomblob(8))), i.id, 'zh', unixepoch() * 1000 - n.value * 3600000
  FROM items i, json_each('[2,3,5,9,20,26,31,44]') AS n
  WHERE i.name LIKE '抹茶红豆麻薯包%' AND i.offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1))
    AND NOT EXISTS (SELECT 1 FROM waits w WHERE w.item_id = i.id);
