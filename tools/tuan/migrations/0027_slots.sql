-- 预约时间 (Steve's "继续", 2026-12-04: src/engine/slots.ts). A group buy, or a shop's own goods, may
-- let buyers book the time they pick up or get their order: its plan, as JSON ("" for none). An
-- order keeps the time booked, when it starts and ends; how many orders a time has is counted as an
-- order goes in or changes, so a time takes no more than the plan says.
ALTER TABLE offers ADD COLUMN slots TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN slot_at INTEGER;
ALTER TABLE orders ADD COLUMN slot_end INTEGER;
CREATE INDEX orders_slot ON orders (offer_id, slot_at);
