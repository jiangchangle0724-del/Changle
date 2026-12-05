-- 拼单 (Steve's "继续", 2026-12-04): a buyer sends their group buy to friends from their order's
-- page, and an order placed from that link says whose it was. An order has a public name of its own
-- for the link (`ref`: never its code, which with the phone's last four opens the order); an order
-- placed from one keeps the code of the order whose link it was (`invited_by`).
ALTER TABLE orders ADD COLUMN ref TEXT;
UPDATE orders SET ref = lower(hex(randomblob(6))) WHERE ref IS NULL;
CREATE UNIQUE INDEX orders_ref ON orders (ref);
ALTER TABLE orders ADD COLUMN invited_by TEXT;
CREATE INDEX orders_invited ON orders (invited_by) WHERE invited_by IS NOT NULL;
