-- Telling a merchant that buyers have written reviews (Steve, 2026-11-30): one mail a shop a day at
-- most, covering every review it hasn't been told of (src/server/notify.ts notifyReviews). Opening
-- the shop's reviews counts as being told.
ALTER TABLE reviews ADD COLUMN noticed INTEGER NOT NULL DEFAULT 0 CHECK (noticed IN (0, 1));
CREATE INDEX reviews_unnoticed ON reviews (shop_id) WHERE noticed = 0;
-- the reviews written before this are old news: no mail for them
UPDATE reviews SET noticed = 1;
