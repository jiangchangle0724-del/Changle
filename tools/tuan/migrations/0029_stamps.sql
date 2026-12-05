-- 集点卡 (Steve's "继续", 2026-12-04): a shop's stamp card, its terms as JSON ('' for none), and when
-- it was started (orders before then don't count).
ALTER TABLE shops ADD COLUMN stamps TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN stamps_since INTEGER;
