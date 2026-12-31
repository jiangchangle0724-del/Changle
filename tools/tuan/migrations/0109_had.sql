-- 称重后金额变了 (T204, 2026-12-31): what a shop had of its buyer's money (cents), and since when, as weighing again changed what a paid
-- order comes to. Both of them are told the difference by it, it's paid for again where the scale says the same as before, and
-- all of it is to be given back if the order is called off then. NULL for most, and once the shop has marked it again.
ALTER TABLE orders ADD COLUMN had INTEGER;
ALTER TABLE orders ADD COLUMN had_at INTEGER;
