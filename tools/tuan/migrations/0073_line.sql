-- 排队等位 (T85; Steve, 2026-12-21: 朋友的台球厅，人来了没位置): with every table taken, whoever is there takes a
-- number and may wait anywhere; the desk calls the next one (src/engine/line.ts). Whether a shop has a line is in
-- its plan (shops.booking).
CREATE TABLE line (
  code TEXT PRIMARY KEY,                -- 6 characters, as an order's
  shop_id TEXT NOT NULL REFERENCES shops (id),
  client_key TEXT NOT NULL,             -- made by the phone that sent it: sending it twice makes it once
  day TEXT NOT NULL,                    -- the evening it's for: the day whose hours it was
  no INTEGER NOT NULL,                  -- its number that evening, from 1
  kind TEXT NOT NULL,                   -- the plan's kind
  what TEXT NOT NULL,                   -- the kind's name as it was
  people INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',       -- '' where the desk wrote them down without one
  phone_key TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'called', 'seated', 'left', 'gone')),
  called_at INTEGER,                    -- when it was their turn
  told_next INTEGER NOT NULL DEFAULT 0, -- 1: they've been told they're next
  rev INTEGER NOT NULL DEFAULT 0,       -- goes up with every change
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (shop_id, client_key),
  UNIQUE (shop_id, day, no)
);
CREATE INDEX line_by_phone ON line (phone_key);
