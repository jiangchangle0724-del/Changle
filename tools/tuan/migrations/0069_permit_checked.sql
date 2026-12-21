-- 勋章 (T75; Steve, 2026-12-20): the site's owner checked the shop's health permits (卫生许可 · 已核实).
-- It holds the time of the merchant's statement on the details checked (permits' `at`): a change to the
-- details is a new statement, so the check no longer holds (src/engine/badges.ts healthOf).
ALTER TABLE shops ADD COLUMN permit_checked_at INTEGER;
-- 我的勋章: a buyer's orders at every shop, by the number they were placed with
CREATE INDEX IF NOT EXISTS orders_by_phone_key ON orders (phone_key);
