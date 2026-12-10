-- 订单有问题 (Steve's "继续", 2026-12-10): what a buyer said went wrong with an order in their hands
-- (one an order: its kind, which of its goods, words, pictures), and what its shop answered: words,
-- the cents it wrote down as given back, and when it called the problem settled.
CREATE TABLE issues (
  order_code TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  offer_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  items TEXT NOT NULL DEFAULT '[]',
  words TEXT NOT NULL DEFAULT '',
  photos TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  reply TEXT NOT NULL DEFAULT '',
  refund INTEGER,
  replied_at INTEGER,
  closed_at INTEGER
);
CREATE INDEX issues_offer ON issues (offer_id, closed_at);
