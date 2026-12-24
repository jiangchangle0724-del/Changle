-- 帮人开店 (T122, 2026-12-24): a shop the site's owner got ready for somebody who'd like one and doesn't know where to
-- start (src/engine/give.ts). It waits, 'pending' and with no application, until they take it by its link, which ends in
-- the key: good for one taking, until its time is over, and a new key puts the last out of use.
CREATE TABLE gives (
  shop_id TEXT PRIMARY KEY REFERENCES shops (id) ON DELETE CASCADE,
  key TEXT NOT NULL UNIQUE,
  made_at INTEGER NOT NULL,
  until INTEGER NOT NULL,
  seen_at INTEGER,                      -- when a phone last opened it
  taken_at INTEGER,
  email TEXT                            -- the account that took it, lower case
);
-- (the site owner's pages hear of it as of anything else there: 0077_tallies)
CREATE TRIGGER gives_rev_in AFTER INSERT ON gives BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER gives_rev_up AFTER UPDATE ON gives BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
