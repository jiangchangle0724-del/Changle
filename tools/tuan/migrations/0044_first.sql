-- 卖出第一单: when a shop's first order came in (null: none yet, or before this was kept). The
-- merchant's home cheers once while it's new (src/client/ui/Cheer.tsx).
ALTER TABLE shops ADD COLUMN first_order_at INTEGER;
