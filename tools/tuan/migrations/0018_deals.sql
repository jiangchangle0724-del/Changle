-- 满减 and codes (Steve, 2026-12-01: src/engine/deals.ts). A group buy's deals, as JSON; what each
-- order got: the cents taken off, the deals as they were then (JSON), and the code it had ('' for
-- none), counted for a code's uses.
ALTER TABLE offers ADD COLUMN deals TEXT NOT NULL DEFAULT '[]';
ALTER TABLE orders ADD COLUMN off INTEGER NOT NULL DEFAULT 0 CHECK (off >= 0);
ALTER TABLE orders ADD COLUMN deals TEXT NOT NULL DEFAULT '[]';
ALTER TABLE orders ADD COLUMN deal_code TEXT NOT NULL DEFAULT '';
CREATE INDEX orders_by_deal_code ON orders (offer_id, deal_code) WHERE deal_code != '';
