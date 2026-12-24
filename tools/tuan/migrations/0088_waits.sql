-- 到货告诉我, and a good that's there again every morning (T126: src/engine/stock.ts, src/server/stock.ts).
-- A phone that wants to hear when a sold-out good is back: a row each, until it's told (or the good is back, for one that
-- can't be told: it still counts among those who wait). `token` is all the phone has to take it back with. Nobody's name.
CREATE TABLE waits (
  token TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  endpoint TEXT,
  p256dh TEXT,
  auth TEXT,
  lang TEXT NOT NULL DEFAULT 'zh',
  created_at INTEGER NOT NULL
);
CREATE INDEX waits_item ON waits (item_id, created_at);
CREATE UNIQUE INDEX waits_phone ON waits (item_id, endpoint) WHERE endpoint IS NOT NULL;
CREATE INDEX waits_age ON waits (created_at);
-- 每天自动补: how much of it there is again each morning (thousandths of its unit, as `stock` is), none for most, and the day
-- on Vancouver's clock it was last seen to.
ALTER TABLE items ADD COLUMN daily INTEGER;
ALTER TABLE items ADD COLUMN daily_on TEXT NOT NULL DEFAULT '';
CREATE INDEX items_daily ON items (daily_on) WHERE daily IS NOT NULL;
-- A good that goes takes them with it, and a merchant's open page hears that someone waits, or no more (0077_tallies.sql).
CREATE TRIGGER waits_item_gone AFTER DELETE ON items BEGIN
  DELETE FROM waits WHERE item_id = OLD.id;
END;
CREATE TRIGGER waits_rev_in AFTER INSERT ON waits BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = (SELECT f.shop_id FROM items i JOIN offers f ON f.id = i.offer_id WHERE i.id = NEW.item_id);
END;
CREATE TRIGGER waits_rev_out AFTER DELETE ON waits BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = (SELECT f.shop_id FROM items i JOIN offers f ON f.id = i.offer_id WHERE i.id = OLD.item_id);
END;
CREATE TRIGGER items_rev_daily AFTER UPDATE OF daily ON items BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = (SELECT shop_id FROM offers WHERE id = NEW.offer_id);
END;
-- 示例店: one cake is sold out and six people wait for it, and the croissants are baked every morning, so whoever looks sees both.
UPDATE items SET stock = sold WHERE name = '巴斯克芝士蛋糕' AND offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1));
INSERT INTO waits (token, item_id, lang, created_at)
  SELECT 'example' || lower(hex(randomblob(8))), i.id, 'zh', unixepoch() * 1000 - n.value * 3600000
  FROM items i, json_each('[5,9,20,26,31,44]') AS n
  WHERE i.name = '巴斯克芝士蛋糕' AND i.offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1));
UPDATE items SET daily = 24000, stock = sold + 24000 WHERE name = '黄油可颂' AND offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1));
