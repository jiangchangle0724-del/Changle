-- 一般多久确认 (T188, src/engine/answers.ts): the waking minutes the latest orders and bookings waited for the shop's
-- first word, the latest first, each with its comma ("12,5,40,").
ALTER TABLE shops ADD COLUMN answers TEXT NOT NULL DEFAULT '';
-- An example shop's are made up, as its orders are.
UPDATE shops SET answers = '8,25,12,5,18,30,9,14,22,6,27,11,' WHERE demo = 1;
