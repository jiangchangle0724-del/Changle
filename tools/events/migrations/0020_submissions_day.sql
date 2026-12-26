-- 0020: how many were sent in today is asked as each one is put in (src/submit.ts): only the day's own are read for it.
CREATE INDEX IF NOT EXISTS submissions_day ON submissions(created_at);
