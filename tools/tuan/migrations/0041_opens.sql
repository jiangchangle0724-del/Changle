-- 定时开团和开团提醒 (Steve's "继续", 2026-12-10: src/engine/opens.ts). A group buy may be put up ahead
-- and open by itself: `opens_at` is when it starts taking orders (none: at once, as before), and
-- `opens_told` that the phones that asked were told it opened. A phone may ask for that word
-- (开团提醒我: the kind 'offer', by the group buy's id). SQLite keeps a table's checks as made, so the
-- table is made again with the new kind and what it had goes over, as 0025 did.
ALTER TABLE offers ADD COLUMN opens_at INTEGER;
ALTER TABLE offers ADD COLUMN opens_told INTEGER NOT NULL DEFAULT 0;
CREATE INDEX offers_opens ON offers (opens_at) WHERE opens_told = 0 AND opens_at IS NOT NULL;
CREATE TABLE push_subs_new (
  kind TEXT NOT NULL CHECK (kind IN ('merchant', 'order', 'good', 'shop', 'offer')),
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
INSERT INTO push_subs_new (kind, ref, endpoint, p256dh, auth, lang, created_at, price, had, looked_at, since) SELECT kind, ref, endpoint, p256dh, auth, lang, created_at, price, had, looked_at, since FROM push_subs;
DROP TABLE push_subs;
ALTER TABLE push_subs_new RENAME TO push_subs;
CREATE INDEX push_subs_endpoint ON push_subs (endpoint);
