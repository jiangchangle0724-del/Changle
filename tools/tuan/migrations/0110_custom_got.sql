-- 定制收过的钱 (T205, 2026-12-31): what a shop had had (cents) of one it priced again after something was paid for it, kept till its ticks say
-- otherwise; and when it said that what was to go back to whoever asked for it (called off, or priced lower) has. NULL for most.
ALTER TABLE customs ADD COLUMN got INTEGER;
ALTER TABLE customs ADD COLUMN back_at INTEGER;
