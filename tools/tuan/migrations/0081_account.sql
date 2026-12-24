-- 下单先登录 (Steve, 2026-12-22): the changle.ca account an order was placed from (its id), so it's found from
-- any phone signed in to it. NULL: from before, or placed with nobody signed in.
ALTER TABLE orders ADD COLUMN account TEXT;
CREATE INDEX orders_account ON orders(account, created_at) WHERE account IS NOT NULL;
