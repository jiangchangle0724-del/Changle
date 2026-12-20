-- 示例店 (T72): anyone may order at an example shop, to see how it goes. The orders its own people
-- place there are its samples: the example back office shows them in full, a visitor's only in part.
ALTER TABLE orders ADD COLUMN sample INTEGER NOT NULL DEFAULT 0;
