-- 桌码 (T91): a code on every table. Whoever plays there scans it, sees how long they've been and what it
-- comes to, and asks for something to drink, for someone to come, or for the bill (src/engine/table.ts).
-- codes: whether a shop's codes are read, the few characters its tables' addresses have in them, and what
-- may be asked for, as JSON ('' for none).
ALTER TABLE shops ADD COLUMN codes TEXT NOT NULL DEFAULT '';
-- extras: what was brought to a booking's table and goes on its bill, as JSON ('' for none).
ALTER TABLE bookings ADD COLUMN extras TEXT NOT NULL DEFAULT '';

-- What a table asked for. Nobody's name or number is in it: only which table, what, and when.
CREATE TABLE wants (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops (id),
  client_key TEXT NOT NULL,             -- made by the phone that sent it: sending it twice makes it once
  kind TEXT NOT NULL,                   -- the plan's kind, '' where every kind is done at the same places
  place INTEGER NOT NULL,
  what TEXT NOT NULL CHECK (what IN ('order', 'help', 'more', 'bill')),
  lines TEXT NOT NULL DEFAULT '',       -- what's ordered, as JSON, its names and prices as they were
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'done', 'no')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (shop_id, client_key)
);
CREATE INDEX wants_by_shop ON wants (shop_id, created_at);
