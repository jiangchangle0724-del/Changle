-- 休息几天 (T112, 2026-12-22): the days a shop is away, the first and the last ("2026-12-24", "2027-01-03", Vancouver's; ''
-- for none), and what its people say about it. All it does by the day keeps to them: its own goods, 在线预约, 排队, 定制
-- (src/engine/away.ts). Nothing clears them: once the last one's past, they say nothing.
ALTER TABLE shops ADD COLUMN away_from TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN away_until TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN away_say TEXT NOT NULL DEFAULT '';
