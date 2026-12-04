-- 上新提醒 (Steve's "继续", 2026-12-04: src/server/push.ts tellShopKeepers). A phone may be told of the
-- shops it kept too: a new group buy, or new goods of its own. A phone kept for a shop remembers from
-- when it's to be told (`since`: when it asked, then just after what it was last told of). SQLite
-- keeps a table's checks as made: the table is made again with the new kind, and what it had goes over.
CREATE TABLE push_subs_new (
  kind TEXT NOT NULL CHECK (kind IN ('merchant', 'order', 'good', 'shop')),
  ref TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'zh',
  created_at INTEGER NOT NULL,
  price INTEGER,
  had INTEGER NOT NULL DEFAULT 1,
  looked_at INTEGER NOT NULL DEFAULT 0,
  since INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, ref, endpoint)
);
INSERT INTO push_subs_new (kind, ref, endpoint, p256dh, auth, lang, created_at, price, had, looked_at) SELECT kind, ref, endpoint, p256dh, auth, lang, created_at, price, had, looked_at FROM push_subs;
DROP TABLE push_subs;
ALTER TABLE push_subs_new RENAME TO push_subs;
CREATE INDEX push_subs_endpoint ON push_subs (endpoint);
