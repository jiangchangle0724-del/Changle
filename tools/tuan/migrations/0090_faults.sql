-- 出错了我们自己知道 (T135: src/engine/faults.ts, src/server/faults.ts). What broke on somebody's phone, or on the server, and how
-- many times that day: the kind of fault, where in our own scripts, on which kind of page, in which browser. Never who, which
-- address, or what was on the page. Kept 30 days.
CREATE TABLE faults (
  day TEXT NOT NULL,
  what TEXT NOT NULL,
  place TEXT NOT NULL,
  page TEXT NOT NULL,
  browser TEXT NOT NULL,
  n INTEGER NOT NULL,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  PRIMARY KEY (day, what, place, page, browser)
) WITHOUT ROWID;
