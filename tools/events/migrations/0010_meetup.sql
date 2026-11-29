-- The Meetup groups What's On follows (src/follows.ts): the seeds in the code, and the groups of
-- Meetup events someone sent in and Steve let in. One part of the morning's run reads each group's
-- calendar (src/sources.ts, "meetup").
CREATE TABLE IF NOT EXISTS meetup_groups (
  urlname TEXT PRIMARY KEY,
  added_by TEXT NOT NULL,
  added_at TEXT NOT NULL
);
