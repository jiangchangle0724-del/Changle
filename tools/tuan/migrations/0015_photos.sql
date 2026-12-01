-- A good's other pictures (Steve, 2026-11-30: learning from Taobao, whose goods open on pictures to
-- swipe through): after its first (items.photo), four at most, by name (photos.id), as a JSON array.
-- The first stays where it was, so a good's tile and its row show the same picture as before.
ALTER TABLE items ADD COLUMN more_photos TEXT NOT NULL DEFAULT '[]';
