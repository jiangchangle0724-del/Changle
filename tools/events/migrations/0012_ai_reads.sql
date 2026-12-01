-- 0012: what the AI read from each post of a source written for people (src/aiRead.ts), so a post
-- is read once, and again only when it changes or the instructions do. reading: when and where, as
-- JSON; NULL with why ("no date in the words", "a date the words don't say") when it isn't listed.
CREATE TABLE IF NOT EXISTS ai_reads (
  source TEXT NOT NULL,
  item_id TEXT NOT NULL,
  modified TEXT NOT NULL,
  version TEXT NOT NULL,
  read_at TEXT NOT NULL,
  reading TEXT,
  why TEXT,
  PRIMARY KEY (source, item_id)
);
