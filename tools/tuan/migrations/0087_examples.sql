-- 示例店 (2026-12-24): what the example shops say of themselves, made to agree with what they do. Their hours are the times one
-- can book there, each pickup point has its area (home finds them by it), and each says things in one language, as whoever runs a
-- shop does: the site puts them in the other (0071_words.sql). Only the shops marked as examples.
UPDATE shops SET about = '在列治文家里做的家常菜：手包饺子、梅菜扣肉、红烧狮子头。周六、周日下午来取，也送到列治文。每周六还有一桌家宴，周五晚上截单。',
  look = CASE WHEN json_valid(look) THEN json_set(look, '$.hours', '周六、周日 14:00–18:00 自取') ELSE look END
WHERE slug = 'demo-granny' AND demo = 1;
UPDATE shops SET about = '本拿比的家庭烘焙。吐司、可颂和蛋糕都是当天早上烤的，少糖，不加防腐剂。周三到周日开炉，提前一天订最稳。',
  look = CASE WHEN json_valid(look) THEN json_set(look, '$.hours', '周三到周日 11:00–14:00 Metrotown 自取') ELSE look END
WHERE slug = 'demo-cloud-bakery' AND demo = 1;
UPDATE shops SET about = '兰里的小农场，散养鸡、自己种的菜和蜂蜜。每周六早上农场门口自取，下午送到温哥华。',
  look = CASE WHEN json_valid(look) THEN json_set(look, '$.hours', '周六 9:00–12:00 农场门口
周六 14:00–15:00 温哥华 Oakridge') ELSE look END
WHERE slug = 'demo-green-farm' AND demo = 1;

UPDATE pickup_points SET area = 'richmond' WHERE offer_id IN (SELECT id FROM offers WHERE shop_id IN (SELECT id FROM shops WHERE slug = 'demo-granny' AND demo = 1));
UPDATE pickup_points SET area = 'burnaby' WHERE offer_id IN (SELECT id FROM offers WHERE shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1));
UPDATE pickup_points SET area = CASE WHEN name LIKE '温哥华%' THEN 'vancouver-west' ELSE 'langley' END
WHERE offer_id IN (SELECT id FROM offers WHERE shop_id IN (SELECT id FROM shops WHERE slug = 'demo-green-farm' AND demo = 1));

-- (the shelf's own, which can be ordered from on any of its days, the weekly group buy keeps its one day)
UPDATE pickup_points SET hours = '周六、周日 14:00–18:00' WHERE offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-granny' AND demo = 1));
UPDATE delivery_rules SET hours = '周六、周日 16:00–19:00' WHERE offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-granny' AND demo = 1));
UPDATE pickup_points SET hours = '周三到周日 11:00–14:00' WHERE offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1));
UPDATE delivery_rules SET hours = '周三到周日 14:00–17:00' WHERE offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1));
UPDATE offers SET title = '节日蛋糕预订' WHERE title = '节日蛋糕预订 · Celebration cakes' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1);

INSERT INTO words_due (shop_id, at) SELECT id, unixepoch() * 1000 FROM shops WHERE slug IN ('demo-granny', 'demo-cloud-bakery', 'demo-green-farm') AND demo = 1
ON CONFLICT (shop_id) DO UPDATE SET at = excluded.at;
