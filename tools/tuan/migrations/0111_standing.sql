-- 一样的只算一次 (2027-01-01): answers that are the same for everybody (home, its list of goods a page at a time, the sitemap), as they
-- were last worked out: `rev` the count of changes at the shops they're as of, `at` when, `busy` when somebody began to work one out again,
-- `body` the answer as JSON (src/server/standing.ts).
CREATE TABLE standing (
  name TEXT PRIMARY KEY,
  rev TEXT NOT NULL,
  at INTEGER NOT NULL,
  busy INTEGER NOT NULL DEFAULT 0,
  body TEXT NOT NULL
);
