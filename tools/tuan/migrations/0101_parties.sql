-- 一起点 (T169, 2026-12-25: src/engine/party.ts, src/server/parties.ts). One order several people fill, by its link: whose goods it's
-- of, everybody's part (JSON: each with the key their own phone made, a name and what they'd like, the first whoever started it),
-- how often it has changed (`rev`), and the order it became or when it was called off. `host_key`: the key of whoever started it, which
-- keeps the same one from being started twice.
CREATE TABLE parties (
  token TEXT PRIMARY KEY,
  host_key TEXT NOT NULL UNIQUE,
  offer_id TEXT NOT NULL,
  parts TEXT NOT NULL,
  rev INTEGER NOT NULL DEFAULT 1,
  order_code TEXT,
  created_at INTEGER NOT NULL,
  ordered_at INTEGER,
  over_at INTEGER
);
CREATE INDEX parties_age ON parties (created_at);
CREATE UNIQUE INDEX parties_order ON parties (order_code) WHERE order_code IS NOT NULL;
-- Who had what of an order several people filled (JSON, src/engine/party.ts PartyOf, none for most): for its shop to pack it by and for
-- them to share it out by. Gone after some weeks, with the names in it.
ALTER TABLE orders ADD COLUMN party TEXT;
CREATE INDEX orders_party ON orders (created_at) WHERE party IS NOT NULL;
