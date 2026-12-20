-- 套餐 (T69): a good made up of a few others, each line a name and how many, as JSON ('' for a plain good);
-- an order keeps the lines it was placed with, as it keeps the name and price.
ALTER TABLE items ADD COLUMN meal TEXT NOT NULL DEFAULT '';
ALTER TABLE order_items ADD COLUMN meal TEXT NOT NULL DEFAULT '';
