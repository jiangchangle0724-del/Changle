-- 评价点「有用」 (Steve's "继续", 2026-12-04): a review's public name (its order's code stays the
-- buyer's), how many found it helpful, and who did (a phone's own word for itself, one vote each).
ALTER TABLE reviews ADD COLUMN ref TEXT;
UPDATE reviews SET ref = lower(hex(randomblob(6))) WHERE ref IS NULL;
CREATE UNIQUE INDEX reviews_ref ON reviews (ref);
ALTER TABLE reviews ADD COLUMN helpful INTEGER NOT NULL DEFAULT 0;
CREATE INDEX reviews_helpful ON reviews (shop_id, helpful, created_at);
CREATE TABLE review_votes (
  ref TEXT NOT NULL,
  voter TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (ref, voter)
);
