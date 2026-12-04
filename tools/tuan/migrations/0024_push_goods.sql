-- 收藏提醒 (Steve's "都要", 2026-12-03: src/server/push.ts tellKeepers). A phone may be told of the
-- goods it kept too: when one costs less than it was told of (a sale's price counts), or can be had
-- again after it couldn't. So a phone kept for a good remembers the price it was last told of,
-- whether it could be had then, and when it was last looked at (the timer goes round them all). SQLite keeps a table's checks as made: the table is made again with
-- the new kind, and what it had goes over.
CREATE TABLE push_subs_new (
  kind TEXT NOT NULL CHECK (kind IN ('merchant', 'order', 'good')),
  ref TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'zh',
  created_at INTEGER NOT NULL,
  price INTEGER,
  had INTEGER NOT NULL DEFAULT 1,
  looked_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (kind, ref, endpoint)
);
INSERT INTO push_subs_new (kind, ref, endpoint, p256dh, auth, lang, created_at) SELECT kind, ref, endpoint, p256dh, auth, lang, created_at FROM push_subs;
DROP TABLE push_subs;
ALTER TABLE push_subs_new RENAME TO push_subs;
CREATE INDEX push_subs_endpoint ON push_subs (endpoint);
