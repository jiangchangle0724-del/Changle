-- 哪几天有 (T155, 2026-12-25: src/engine/days.ts): the days of the week a shop's own good can be had, a bit each, Sunday's the
-- first (0: every day).
ALTER TABLE items ADD COLUMN days INTEGER NOT NULL DEFAULT 0;

-- 示例店: a kitchen open at weekends with a dish for each of the two days, a bakery with a cake for the end of the week
UPDATE items SET days = 64 WHERE name LIKE '冬瓜薏米排骨汤%' AND offer_id IN (SELECT f.id FROM offers f JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1 AND f.kind = 'store');
UPDATE items SET days = 1 WHERE name = '腊味糯米鸡' AND offer_id IN (SELECT f.id FROM offers f JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1 AND f.kind = 'store');
UPDATE items SET days = 97 WHERE name LIKE '巴斯克芝士蛋糕%' AND offer_id IN (SELECT f.id FROM offers f JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1 AND f.kind = 'store');
