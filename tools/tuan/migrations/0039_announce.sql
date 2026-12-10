-- 店铺公告 (Steve's "继续", 2026-12-10): a line a shop hangs at the top of its page and its group
-- buys' pages, with the last day it hangs (as JSON, "" for none).
ALTER TABLE shops ADD COLUMN notice TEXT NOT NULL DEFAULT '';
