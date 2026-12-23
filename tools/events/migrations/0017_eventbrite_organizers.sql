-- 0017: whose each Eventbrite event followed is (src/follows.ts): the organizer (the number at the end
-- of eventbrite.ca/o/<name>-<id>). Its list of public events goes to any token
-- (/v3/organizers/{id}/events/), where a venue's turned out nearly empty: an organizer's next event
-- often makes a venue of its own (22 December 2026: 12 of the 16 venues followed listed nothing).
-- NULL: not asked yet; '': asked, Eventbrite didn't say.
ALTER TABLE eventbrite_follows ADD COLUMN organizer_id TEXT;
-- When its organizer was learned: the order they're read in, so one learned during the day comes
-- last and moves nobody's place.
ALTER TABLE eventbrite_follows ADD COLUMN organizer_since TEXT;
CREATE INDEX IF NOT EXISTS eventbrite_follows_organizer ON eventbrite_follows(organizer_id);
