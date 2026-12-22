-- 在线预约 (T80; Steve, 2026-12-21: 朋友的台球厅，人来了没位置): a shop lets people book a table, a room or
-- a turn for a time (src/engine/booking.ts).
-- booking: what can be booked there, its hours and its rules, as JSON ('' for none).
ALTER TABLE shops ADD COLUMN booking TEXT NOT NULL DEFAULT '';

-- One booking: a place (which kind, which one of it) held for a time. Someone booked it on the site, or
-- the shop put it on its own board (a call, or someone who walked in). Two that stand never share a
-- place at the same time: each goes in only where nothing that stands is in its way.
CREATE TABLE bookings (
  code TEXT PRIMARY KEY,                -- 6 characters, as an order's
  shop_id TEXT NOT NULL REFERENCES shops (id),
  client_key TEXT NOT NULL,             -- made by the phone that sent it: sending it twice makes it once
  kind TEXT NOT NULL,                   -- the plan's kind
  what TEXT NOT NULL,                   -- the kind's name and price as it was booked
  price INTEGER,                        -- cents an hour, or for the whole of it, NULL where none was said
  whole INTEGER NOT NULL DEFAULT 0,     -- 1: the price is for the whole of it
  place INTEGER NOT NULL,               -- which one of the kind, from 1
  at INTEGER NOT NULL,
  end_at INTEGER NOT NULL,
  loose INTEGER NOT NULL DEFAULT 0,     -- 1: opened with no set end, end_at is a guess
  people INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  phone_key TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('new', 'confirmed', 'here', 'done', 'noshow', 'cancelled')),
  source TEXT NOT NULL CHECK (source IN ('online', 'shop', 'walkin')),
  here_at INTEGER,                      -- they came: the clock starts
  done_at INTEGER,                      -- they left
  by_shop INTEGER NOT NULL DEFAULT 0,   -- a cancelled one: the shop cancelled it
  told_at INTEGER,                      -- told that its time is near (or nobody to tell)
  rev INTEGER NOT NULL DEFAULT 0,       -- goes up with every change
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (shop_id, client_key)
);
CREATE INDEX bookings_by_shop ON bookings (shop_id, at);
CREATE INDEX bookings_by_phone ON bookings (phone_key);
CREATE INDEX bookings_by_time ON bookings (at);
