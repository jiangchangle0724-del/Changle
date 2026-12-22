-- 定制 (T83; Steve, 2026-12-21: 私厨蛋糕店会有定制蛋糕做客户想要的样子): a shop makes things the way someone
-- wants them (src/engine/custom.ts).
-- custom: what it makes that way, what it asks about each, its days and its rules, as JSON ('' for none).
ALTER TABLE shops ADD COLUMN custom TEXT NOT NULL DEFAULT '';

-- One asked for: what they have in mind, the shop's price for it, and how far it has got.
CREATE TABLE customs (
  code TEXT PRIMARY KEY,                -- 6 characters, as an order's
  shop_id TEXT NOT NULL REFERENCES shops (id),
  client_key TEXT NOT NULL,             -- made by the phone that sent it: sending it twice makes it once
  kind TEXT NOT NULL,                   -- the plan's kind
  what TEXT NOT NULL,                   -- the kind's name as it was then
  answers TEXT NOT NULL DEFAULT '[]',   -- [{name, value, add}], as they were asked and answered
  words TEXT NOT NULL DEFAULT '',
  likes TEXT NOT NULL DEFAULT '[]',     -- the shop's own pictures it should be like
  day TEXT NOT NULL,                    -- the day it's for, Vancouver's
  asked_day TEXT NOT NULL,              -- the day they asked for, where the shop named another with its price
  how TEXT NOT NULL CHECK (how IN ('pickup', 'delivery')),
  address TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  phone_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'quoted', 'agreed', 'making', 'ready', 'done', 'declined', 'cancelled')),
  price INTEGER,                        -- the shop's price, cents, once it has named one
  deposit INTEGER NOT NULL DEFAULT 0,   -- of it ahead
  quote_words TEXT NOT NULL DEFAULT '',
  quoted_at INTEGER,
  quote_until TEXT,                     -- the last day the price holds
  agreed_at INTEGER,                    -- they said yes to it
  deposit_at INTEGER,                   -- the shop has the deposit
  paid_at INTEGER,                      -- the shop has all of it
  by_shop INTEGER NOT NULL DEFAULT 0,   -- a cancelled one: the shop called it off
  why TEXT NOT NULL DEFAULT '',
  buyer_at INTEGER NOT NULL,            -- when each of them last did or wrote something, and last looked
  shop_at INTEGER NOT NULL DEFAULT 0,
  buyer_seen INTEGER NOT NULL DEFAULT 0,
  shop_seen INTEGER NOT NULL DEFAULT 0,
  rev INTEGER NOT NULL DEFAULT 0,       -- goes up with every change
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (shop_id, client_key)
);
CREATE INDEX customs_by_shop ON customs (shop_id, status, day);
CREATE INDEX customs_by_phone ON customs (phone_key);

-- What the two of them write to each other on it.
CREATE TABLE custom_notes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL REFERENCES customs (code),
  by_shop INTEGER NOT NULL,
  words TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL
);
CREATE INDEX custom_notes_by_code ON custom_notes (code, at);

-- Its pictures: only the two of them see these (kept in KV under custom/, src/server/photos.ts).
CREATE TABLE custom_photos (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL REFERENCES customs (code),
  by_shop INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',        -- the note it came with, 'it' for what it should look like, '' while it isn't sent
  at INTEGER NOT NULL
);
CREATE INDEX custom_photos_by_code ON custom_photos (code, at);
