-- 0021: has anything changed since the twins and the names were last settled (src/ai.ts, catchUp)? How often events were stored and
-- how often the AI wrote some, both as they are and as they were at the last settling, and when that was (ms). One row.
CREATE TABLE IF NOT EXISTS settled (
  one INTEGER PRIMARY KEY CHECK (one = 1),
  stored INTEGER NOT NULL DEFAULT 0,
  wrote INTEGER NOT NULL DEFAULT 0,
  stored_then INTEGER NOT NULL DEFAULT -1,
  wrote_then INTEGER NOT NULL DEFAULT -1,
  at INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO settled (one) VALUES (1);
