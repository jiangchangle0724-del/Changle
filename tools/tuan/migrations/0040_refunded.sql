-- 退款入账 (Steve's "继续", 2026-12-10): the cents a shop wrote down as given back for an order's
-- problem are kept with the order too, so every sum of what orders come to takes them off. Orders
-- whose problem already has an amount get it.
ALTER TABLE orders ADD COLUMN refunded INTEGER NOT NULL DEFAULT 0;
UPDATE orders SET refunded = COALESCE((SELECT i.refund FROM issues i WHERE i.order_code = orders.code), 0) WHERE code IN (SELECT order_code FROM issues WHERE refund IS NOT NULL);
