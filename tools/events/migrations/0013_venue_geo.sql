-- 0013: where a venue is, for the map (src/geo.ts). A source's own coordinates stay as they are
-- (geo_by NULL); a place without them is asked once of the BC Address Geocoder ('bc') or of
-- OpenStreetMap's Nominatim ('osm'), and 'none' when neither found it (asked again after 30 days).
ALTER TABLE venues ADD COLUMN geo_by TEXT;
ALTER TABLE venues ADD COLUMN geo_at TEXT;
