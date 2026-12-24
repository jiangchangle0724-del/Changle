-- 送货路线 (T118, 2026-12-24): what was made to order goes along too (定制, 0072_customs). The round one is brought in, the
-- latest, as an order's (0083_runs): whoever asked for it sees how many doors are still before theirs.
ALTER TABLE customs ADD COLUMN run TEXT;
-- What's to be brought of it, found without reading the rest.
CREATE INDEX customs_to_bring ON customs (shop_id, day) WHERE how = 'delivery' AND status IN ('agreed', 'making', 'ready');
