-- 0014: the categories the AI chose before 3 December 2026's split of music (src/music.ts): its
-- "shows" then meant concerts and stage shows together (演出音乐), its "nightlife" every kind of
-- party, and a band at a pub stayed a stage show (Showpass's tribute nights, 4 December). Those are
-- asked again under the new instructions: the hourly catch-up (src/ai.ts) writes them again, their
-- Chinese with them. Steve's own choices and the rules' stay as they are.
UPDATE events SET ai_hash = NULL WHERE category_by = 'ai' AND category IN ('shows', 'nightlife');
