CREATE TABLE IF NOT EXISTS ai_uses (
  day TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, shop_id)
);
