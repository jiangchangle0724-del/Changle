-- 收藏跟着账号 (Steve, 2026-12-22: 玩什么先逛，收藏时登录; src/wallet.ts): the events an account keeps, each as the phone
-- keeps it (src/client/saved.ts), so they're there on any phone signed in to it. `until`: its last day.
CREATE TABLE IF NOT EXISTS saved (
  account TEXT NOT NULL,
  id TEXT NOT NULL,
  kept TEXT NOT NULL,
  until TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (account, id)
);
CREATE INDEX IF NOT EXISTS saved_until ON saved(until);
