-- 0011: the venue of each Eventbrite event followed (src/follows.ts). Eventbrite refuses an
-- organization's list to anyone not in it (403, 29 November 2026); a venue's public events it gives
-- to anyone. NULL: not asked yet; '': asked, the event has no venue (online).
ALTER TABLE eventbrite_follows ADD COLUMN venue_id TEXT;
