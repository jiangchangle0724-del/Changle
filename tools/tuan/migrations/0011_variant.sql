-- One of a good's options (Steve, 2026-11-29: a necklace's lengths, a soap's scents, a dish's sizes):
-- goods of the same name, each with its option, are one good with a choice on the buyer's page. Each
-- option is still an item of its own, with its price, stock and orders, so everything that counts
-- items counts each option; what's ordered is named by both (src/engine/types.ts fullName).
ALTER TABLE items ADD COLUMN variant TEXT NOT NULL DEFAULT '';
