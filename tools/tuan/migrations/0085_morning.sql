-- 早上一条 (T119, 2026-12-24): the phones that hear of a shop's new orders hear once, in the morning, what's due there today
-- (src/engine/morning.ts). morning: 0 where that was turned off on that phone. told_day: the last day it was, Vancouver's.
ALTER TABLE push_subs ADD COLUMN morning INTEGER NOT NULL DEFAULT 1;
ALTER TABLE push_subs ADD COLUMN told_day TEXT NOT NULL DEFAULT '';
CREATE INDEX push_subs_mornings ON push_subs (told_day, ref) WHERE kind = 'merchant' AND morning = 1;
