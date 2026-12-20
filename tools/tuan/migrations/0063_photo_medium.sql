-- T61: a third copy of each picture, at most 800 px across and 140 KB, for cards and tiles (p/<id>/m in KV);
-- 1 once it's kept. Pictures from before it get one from the owner's 补上 (Owner.tsx).
ALTER TABLE photos ADD COLUMN medium INTEGER NOT NULL DEFAULT 0;
