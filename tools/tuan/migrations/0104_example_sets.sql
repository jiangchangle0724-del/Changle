-- The example shops' 套餐 looked like one thing out of them: each had that thing's own photo, side by side with it on home and
-- under other goods. They have their shop's cover now: a table set for dinner, a morning's bread (T182).
UPDATE items SET photo = (SELECT json_extract(s.look, '$.cover') FROM offers f JOIN shops s ON s.id = f.shop_id WHERE f.id = items.offer_id)
WHERE (name = '两人家宴套餐' OR name = '早餐面包套餐')
  AND EXISTS (SELECT 1 FROM offers f JOIN shops s ON s.id = f.shop_id WHERE f.id = items.offer_id AND s.demo = 1 AND json_extract(s.look, '$.cover') IS NOT NULL);
