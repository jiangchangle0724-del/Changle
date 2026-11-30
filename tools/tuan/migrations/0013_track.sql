-- What a merchant writes on an order once it's sent (Steve, 2026-11-29): its tracking number, and
-- the carrier if they like ("加拿大邮政 7012 3456 7890 1234"). The buyer sees it on their order's
-- page, to copy and look up. Empty until written.
ALTER TABLE orders ADD COLUMN track TEXT NOT NULL DEFAULT '';
