-- Older beacons have no explicit position. Keep their insertion order as a fallback.
ALTER TABLE events ADD COLUMN batch_pos INTEGER;
