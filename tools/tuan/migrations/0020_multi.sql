-- 多件优惠 (Steve's "继续", 2026-12-03: src/engine/multi.ts). An item's every-so-many-th one cheaper:
-- which one (2 to 10) and how much off it (percent, 5 to 100), both or none.
ALTER TABLE items ADD COLUMN multi_n INTEGER CHECK (multi_n IS NULL OR (multi_n BETWEEN 2 AND 10));
ALTER TABLE items ADD COLUMN multi_pct INTEGER CHECK (multi_pct IS NULL OR (multi_pct BETWEEN 5 AND 100));
