-- 评价带照片 (Steve's "继续", 2026-12-04: src/engine/review.ts). A review may have up to three pictures,
-- sent from its order's page before it goes in (POST /tuan/api/orders/<code>/photos) and kept like
-- the goods' pictures (src/server/photos.ts). The pictures an order's buyer sent are noted, so its
-- review names only those (a picture is kept once, by its bytes, whoever sent it first); the review
-- keeps their names, in order, as JSON.
ALTER TABLE reviews ADD COLUMN photos TEXT NOT NULL DEFAULT '[]';
CREATE TABLE review_uploads (
  order_code TEXT NOT NULL REFERENCES orders (code) ON DELETE CASCADE,
  photo_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (order_code, photo_id)
);
