-- 留言里的图 (T162, 2026-12-25): pictures the two of them send each other on an order (src/server/talks.ts). The bytes are in KV,
-- under an id nobody can guess, and go by themselves. `note`: the message it went with, or '' until that's sent.
CREATE TABLE order_pictures (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL REFERENCES orders (code) ON DELETE CASCADE,
  by_shop INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL
);
CREATE INDEX order_pictures_by_code ON order_pictures (code, at);
CREATE INDEX order_pictures_unsent ON order_pictures (at) WHERE note = '';
-- (how many came with the last message: the lists say it's a picture without reading any)
ALTER TABLE order_talks ADD COLUMN pics INTEGER NOT NULL DEFAULT 0;
