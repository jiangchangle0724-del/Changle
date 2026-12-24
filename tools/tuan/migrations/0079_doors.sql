-- 门牌 (T111, 2026-12-22): where exactly something is picked up or somebody's to come, for a shop that keeps it to itself (a
-- home kitchen's own door, a home studio's). Shown on the ticket of whoever's order, booking or made-to-order piece it said
-- yes to, until that's over, and nowhere else: it is read by itself, never with a point's or a plan's other parts, so nothing
-- shown to everybody can bring it along.
ALTER TABLE pickup_points ADD COLUMN door TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN custom_door TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN booking_door TEXT NOT NULL DEFAULT '';

-- The example shops show how it goes: their places said by hand that the address comes later. Every door here is made up.
UPDATE pickup_points SET address = 'Lansdowne 天车站走路 3 分钟', door = '示例 Example：蓝色大门那栋，到了按 1203 · Blue door, buzz 1203'
WHERE address = '下单后发具体地址' AND offer_id IN (SELECT id FROM offers WHERE shop_id IN (SELECT id FROM shops WHERE slug = 'demo-granny' AND demo = 1));
UPDATE pickup_points SET address = 'Metrotown 天车站走路 5 分钟', door = '示例 Example：大堂按 0508，给你送下来 · Lobby, buzz 0508'
WHERE address = '下单后发具体地点' AND offer_id IN (SELECT id FROM offers WHERE shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1));
UPDATE pickup_points SET address = 'Fort Langley 往南开车 5 分钟', door = '示例 Example：红色谷仓旁的白门，按铃就来 · White door by the red barn, ring the bell'
WHERE address = '下单后发地址' AND offer_id IN (SELECT id FROM offers WHERE shop_id IN (SELECT id FROM shops WHERE slug = 'demo-green-farm' AND demo = 1));
UPDATE pickup_points SET address = 'Oakridge 天车站旁边', door = '示例 Example：白色面包车，停在西边停车场 · White van, west parking lot'
WHERE address = '下单后发具体地点' AND offer_id IN (SELECT id FROM offers WHERE shop_id IN (SELECT id FROM shops WHERE slug = 'demo-green-farm' AND demo = 1));
UPDATE shops SET custom_door = '示例 Example：大堂按 0508，给你送下来 · Lobby, buzz 0508', custom = json_set(custom, '$.exact', json('true'), '$.address', 'Metrotown 天车站走路 5 分钟')
WHERE slug = 'demo-cloud-bakery' AND demo = 1 AND json_valid(custom);
-- (what's new to read there is said in the other language too)
INSERT INTO words_due (shop_id, at) SELECT id, unixepoch() * 1000 FROM shops WHERE slug IN ('demo-granny', 'demo-cloud-bakery', 'demo-green-farm') AND demo = 1
ON CONFLICT (shop_id) DO UPDATE SET at = excluded.at;
