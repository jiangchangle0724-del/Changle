-- 订单动态 (Steve's "继续", 2026-12-10): what happened to an order, when, and who did it (its buyer,
-- or one of its shop's people by name), kept as it happens, for the shop's people to read back.
CREATE TABLE order_steps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  who TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX order_steps_order ON order_steps (order_code, id);
