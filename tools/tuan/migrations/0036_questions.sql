-- 商品问答 (Steve's "继续", 2026-12-04): questions about a shop's good (by its name, as its group
-- buys come and go), from a phone (its own word for itself), and their answers: the shop's (one,
-- kept up to date) and those of buyers who got the good (one an order). The shop may hide either.
CREATE TABLE questions (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  good TEXT NOT NULL,
  words TEXT NOT NULL,
  asker TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX questions_good ON questions (shop_id, good, created_at);
CREATE INDEX questions_shop ON questions (shop_id, created_at);
CREATE TABLE answers (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL,
  by_shop INTEGER NOT NULL DEFAULT 0,
  order_code TEXT,
  name TEXT NOT NULL DEFAULT '',
  words TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX answers_question ON answers (question_id, created_at);
CREATE UNIQUE INDEX answers_shop ON answers (question_id) WHERE by_shop = 1;
CREATE UNIQUE INDEX answers_order ON answers (question_id, order_code) WHERE order_code IS NOT NULL;
