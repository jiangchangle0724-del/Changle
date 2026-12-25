-- 记一单 (T146, 2026-12-25): orders a shop wrote down itself have `source` 'shop' (WRITTEN, src/engine/types.ts). What buyers
-- are told of a shop (勋章, 已售) leaves them out, and finds them by this without looking through the rest.
CREATE INDEX orders_written ON orders (offer_id) WHERE source = 'shop';
