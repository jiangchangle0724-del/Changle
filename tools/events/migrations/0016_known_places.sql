-- 0016: places the geocoders didn't find are asked again at the next hourly job, not 30 days after
-- they were last asked (12 December 2026): a few of them are now written down in src/geo.ts
-- (KNOWN_PLACES), found there without asking anyone.
UPDATE venues SET geo_at = NULL WHERE lat IS NULL AND geo_by = 'none';
