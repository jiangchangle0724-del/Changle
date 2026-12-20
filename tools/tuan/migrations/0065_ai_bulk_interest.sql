-- Only the shop remembers its last item, the one question and the first answer.
ALTER TABLE shops ADD COLUMN ai_drafts INTEGER NOT NULL DEFAULT 0 CHECK (ai_drafts BETWEEN 0 AND 2);
ALTER TABLE shops ADD COLUMN ai_last_item TEXT;
ALTER TABLE shops ADD COLUMN ai_bulk_shown INTEGER NOT NULL DEFAULT 0;
ALTER TABLE shops ADD COLUMN ai_bulk TEXT CHECK (ai_bulk IN ('yes', 'no'));
ALTER TABLE shops ADD COLUMN ai_bulk_at INTEGER;

-- Vancouver days, separate from buyer activity and free AI allowances.
CREATE TABLE ai_bulk_daily (
  day TEXT PRIMARY KEY,
  shown INTEGER NOT NULL DEFAULT 0,
  yes INTEGER NOT NULL DEFAULT 0,
  no INTEGER NOT NULL DEFAULT 0,
  used INTEGER NOT NULL DEFAULT 0,
  saved INTEGER NOT NULL DEFAULT 0
);
