-- Only the current arrival has pending pushes. Taking it back clears them.
CREATE TABLE arrival_pushes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  offer_id TEXT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  code TEXT NOT NULL REFERENCES orders(code) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  due INTEGER NOT NULL,
  UNIQUE (offer_id, code, endpoint)
);
CREATE INDEX arrival_due ON arrival_pushes(due, id);
