-- 有一样没货了 (T198, 2026-12-26, src/engine/short.ts): what an order's shop took off it since its buyer last changed it: how
-- much of each good there was and is, what was put in its place, what it came to and comes to, a line to whoever ordered,
-- and (paid for already) what's to be given back and when it was. JSON; NULL for most.
ALTER TABLE orders ADD COLUMN short TEXT;
-- 万一没货 (T199): what they'd like then: '' to be asked, 'drop' to go without it, 'swap' for something like it, 'cancel' for none of it.
ALTER TABLE orders ADD COLUMN if_out TEXT NOT NULL DEFAULT '';
