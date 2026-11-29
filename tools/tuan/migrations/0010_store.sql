-- A shop's own goods, to order any day (Steve, 2026-11-29: 温村好物's shops sell their goods any day,
-- group buys one thing more): a group buy of a kind of its own, at most one a shop, whose closing
-- time is far ahead (src/engine/offer.ts STORE_CLOSES). Everything a group buy has (its goods,
-- pickup points, delivery, orders, sheets) it has the same way.
ALTER TABLE offers ADD COLUMN kind TEXT NOT NULL DEFAULT 'group';
CREATE UNIQUE INDEX offers_store ON offers (shop_id) WHERE kind = 'store';
