-- Keep the original items.unit CHECK and order references intact by storing newer weights alongside lb.
ALTER TABLE items ADD COLUMN weight_unit TEXT CHECK (weight_unit IS NULL OR weight_unit IN ('kg', 'g', 'oz'));
