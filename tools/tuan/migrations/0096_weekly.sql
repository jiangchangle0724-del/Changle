-- 每周都开 (T154, 2026-12-25: src/engine/rolls.ts). `weekly`: how the group buy after this one comes by itself ('' where it
-- doesn't): when it takes orders, whether a week is left out, and how many in a row nobody ordered from. `series`: the first
-- of the group buys that came one after another ('' for one with none before it or after), so that an old one's page leads
-- to the one that's on now, and the timer knows that one has its next.
ALTER TABLE offers ADD COLUMN weekly TEXT NOT NULL DEFAULT '';
ALTER TABLE offers ADD COLUMN series TEXT NOT NULL DEFAULT '';
CREATE INDEX offers_weekly ON offers (closes_at) WHERE weekly != '';
CREATE INDEX offers_series ON offers (series, created_at) WHERE series != '';

-- 示例店: their group buys that close every week say so in the back office (the timer leaves an example shop's alone: src/server/demo.ts moves them)
UPDATE offers SET weekly = '{"opens":null}', series = id
WHERE kind = 'group' AND status = 'open' AND title LIKE '%每周%' AND shop_id IN (SELECT id FROM shops WHERE demo = 1);
