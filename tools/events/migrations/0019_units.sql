-- 0019: an address with a unit ("200 12099 Harris Road", Pitt Meadows' library) is on the map: B.C.'s
-- geocoder knew the unit itself, and the answer was turned down for being neither a building nor a
-- block (25 December 2026). The places not found are asked again at the next hourly job, not 30 days on.
UPDATE venues SET geo_at = NULL WHERE lat IS NULL AND geo_by = 'none';
