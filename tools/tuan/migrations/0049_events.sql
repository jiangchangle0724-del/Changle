CREATE TABLE events (
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  page TEXT NOT NULL,
  shop TEXT,
  offer TEXT,
  item TEXT,
  q TEXT,
  n INTEGER,
  what TEXT,
  device TEXT NOT NULL,
  session TEXT NOT NULL,
  lang TEXT NOT NULL,
  source TEXT NOT NULL,
  city TEXT
);
CREATE INDEX events_at ON events(at);
CREATE INDEX events_kind_at ON events(kind, at);
CREATE INDEX events_shop_at ON events(shop, at);
CREATE INDEX events_device_at ON events(device, at);
