-- 告诉温村好物 (T201, src/engine/reports.ts): something's wrong with a shop, or with a good of it, or it hasn't answered about an order.
-- For the site's owner alone: the shop never sees one, nor who sent it.
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  good TEXT NOT NULL DEFAULT '',
  good_ref TEXT NOT NULL DEFAULT '',
  order_code TEXT NOT NULL DEFAULT '',
  why TEXT NOT NULL,
  words TEXT NOT NULL DEFAULT '',
  reach TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  closed_at INTEGER
);
CREATE INDEX IF NOT EXISTS reports_by_state ON reports (closed_at, created_at);
CREATE INDEX IF NOT EXISTS reports_by_shop ON reports (shop_id, closed_at);
