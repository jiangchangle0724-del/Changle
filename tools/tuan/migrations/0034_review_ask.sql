-- 评价提醒 (Steve's "继续", 2026-12-04): an order in its buyer's hands a few hours, with no review
-- yet, is asked about once on the phones that follow it ("这一单怎么样？"); when it was asked.
ALTER TABLE orders ADD COLUMN review_told INTEGER;
CREATE INDEX orders_review_due ON orders (picked_at) WHERE review_told IS NULL AND picked_at IS NOT NULL;
