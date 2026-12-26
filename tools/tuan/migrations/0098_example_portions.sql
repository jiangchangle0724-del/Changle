-- 示例店 (2026-12-25): so much of a good for each day, by the day it's picked up (T156), on two goods, and a bakery whose buyers
-- pick only the day and come any time between eleven and two (T157: src/engine/slots.ts oneADay).
UPDATE items SET stock = NULL, daily = 8000 WHERE name = '梅菜扣肉'
  AND offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-granny' AND demo = 1));
UPDATE items SET stock = NULL WHERE name = '黄油可颂' AND daily IS NOT NULL
  AND offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1));
UPDATE offers SET slots = json_set(slots, '$.length', 180, '$.cap', 30) WHERE kind = 'store' AND slots LIKE '%"from":660,"to":840,"length":30,%'
  AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1);
-- (and the orders that show how it runs: from eleven to two of their own day on Vancouver's clock, seven hours behind)
UPDATE orders SET slot_at = (slot_at - 25200000) / 86400000 * 86400000 + 64800000, slot_end = (slot_at - 25200000) / 86400000 * 86400000 + 75600000
WHERE sample = 1 AND slot_at IS NOT NULL
  AND offer_id IN (SELECT id FROM offers WHERE kind = 'store' AND shop_id IN (SELECT id FROM shops WHERE slug = 'demo-cloud-bakery' AND demo = 1));
