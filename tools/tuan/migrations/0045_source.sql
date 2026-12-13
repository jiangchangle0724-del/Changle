-- 订单从哪来 (Steve's "继续，按你推荐的", 2026-12-12): where the buyer's phone came in from on the visit
-- that led to the order (src/engine/types.ts SOURCES): a poster's code, a friend's 拼单 link, the
-- tool's home, opened in WeChat or Xiaohongshu, or another way. Orders from before it have none.
ALTER TABLE orders ADD COLUMN source TEXT;
