-- Merchant-written contents of one unit, separate for each option.
ALTER TABLE items ADD COLUMN pack TEXT NOT NULL DEFAULT '' CHECK (length(pack) <= 20);
