-- 店认人，不认邮箱 (T170, 2026-12-25): a shop knows its people by the email of their changle.ca account (src/server/whose.ts).
-- `uid`: whose account that is, from when they're first here with it; '' till then.
ALTER TABLE shop_members ADD COLUMN uid TEXT NOT NULL DEFAULT '';
CREATE INDEX shop_members_by_uid ON shop_members (uid);
ALTER TABLE applications ADD COLUMN uid TEXT NOT NULL DEFAULT '';
CREATE INDEX applications_by_uid ON applications (uid);
