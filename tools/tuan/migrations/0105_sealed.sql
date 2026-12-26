-- 你的单，只认你的账号 (T174, 2026-12-26; src/server/worker.ts `findMine`). 1: placed from the account it says (0081), which alone
-- is told whose it is, changes it, writes on it and reviews it. 0: placed with nobody signed in, or before this: its code and
-- the last four digits open all of it, as ever.
ALTER TABLE orders ADD COLUMN sealed INTEGER NOT NULL DEFAULT 0;
