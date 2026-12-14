-- Existing points have no assigned area and appear under Other.
ALTER TABLE pickup_points ADD COLUMN area TEXT;
