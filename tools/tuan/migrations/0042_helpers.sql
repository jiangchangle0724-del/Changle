-- 店员账号 (Steve's "继续", 2026-12-10: src/engine/helpers.ts). A shop's own people add helpers: accounts
-- that see its orders, confirm them, mark them paid and handed over, and nothing else (not its goods,
-- its page, its customers or its numbers). Each of a shop's accounts has a part: 'full' (everything,
-- as all of them had so far) or 'helper'.
ALTER TABLE shop_members ADD COLUMN role TEXT NOT NULL DEFAULT 'full' CHECK (role IN ('full', 'helper'));
