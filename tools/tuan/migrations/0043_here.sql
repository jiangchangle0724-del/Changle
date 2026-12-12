-- 我到了 (src/engine/here.ts): when a pickup's buyer said they had come to the pickup point, and the line they added (how to find them)
ALTER TABLE orders ADD COLUMN here_at INTEGER;
ALTER TABLE orders ADD COLUMN here_note TEXT NOT NULL DEFAULT '';
