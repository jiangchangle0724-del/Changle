-- 0015: what the AI filed as 演唱会 after migration 0014 asked it again (4 December 2026) took in
-- classical and choral concerts too ("UBC Symphony Orchestra & Choirs", a church's Messiah, a
-- pianist's recital), which are 舞台演出. Its instructions now name them; its concerts are asked
-- again under them.
UPDATE events SET ai_hash = NULL WHERE category_by = 'ai' AND category = 'concerts';
