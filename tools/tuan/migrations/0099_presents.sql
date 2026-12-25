-- 送礼物 (T158, 2026-12-25: src/engine/present.ts, src/server/presents.ts). One being given, by its link: what was ordered, as its giver's
-- phone sent it (`input`, emptied once it's an order), who it's from and for, the card and the paper, and when it was opened, taken,
-- or taken back. `giver_key`: what the giver's phone shows to see how it stands, and what keeps the same one from being wrapped twice.
CREATE TABLE presents (
  token TEXT PRIMARY KEY,
  giver_key TEXT NOT NULL UNIQUE,
  offer_id TEXT NOT NULL,
  account TEXT,
  own INTEGER NOT NULL DEFAULT 0,
  input TEXT NOT NULL,
  giver TEXT NOT NULL,
  to_name TEXT NOT NULL,
  words TEXT NOT NULL DEFAULT '',
  wrap TEXT NOT NULL,
  door INTEGER NOT NULL DEFAULT 1,
  order_code TEXT,
  created_at INTEGER NOT NULL,
  opened_at INTEGER,
  taken_at INTEGER,
  back_at INTEGER
);
CREATE INDEX presents_age ON presents (created_at);
-- (those still to be taken: what one phone number has given here so far)
CREATE INDEX presents_waiting ON presents (offer_id, created_at) WHERE order_code IS NULL AND back_at IS NULL;
CREATE UNIQUE INDEX presents_order ON presents (order_code) WHERE order_code IS NOT NULL;
CREATE INDEX presents_account ON presents (account) WHERE account IS NOT NULL;
-- Who an order is for, where that isn't whoever pays for it (JSON, src/engine/present.ts PresentTo; none for most).
ALTER TABLE orders ADD COLUMN present TEXT;
