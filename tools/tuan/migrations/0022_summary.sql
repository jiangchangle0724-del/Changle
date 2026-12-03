-- 每日小结 (Steve's "继续", 2026-12-03: src/engine/notice.ts summaryNotice). A shop's people can have
-- yesterday's business mailed to them each morning: off unless they turn it on; and the Vancouver
-- day it last went out, so it goes once a day.
ALTER TABLE shops ADD COLUMN summary INTEGER NOT NULL DEFAULT 0;
ALTER TABLE shops ADD COLUMN summary_day TEXT;
