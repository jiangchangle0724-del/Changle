-- Structured payment methods and self-declared permits. Keep the original notes and numbers.
ALTER TABLE shops ADD COLUMN pays TEXT NOT NULL DEFAULT '';
ALTER TABLE shops ADD COLUMN permits TEXT NOT NULL DEFAULT '';
