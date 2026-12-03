-- 补货和上新 (Steve's "继续", 2026-12-03): when each good was put up, so a shop a buyer kept can say
-- what's new there. Goods put up before this have none, and are never new.
ALTER TABLE items ADD COLUMN created_at INTEGER;
