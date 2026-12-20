-- 店员权限: existing helpers keep handling orders. Accounts that run the shop ignore this column.
ALTER TABLE shop_members ADD COLUMN rights TEXT NOT NULL DEFAULT '["handle"]';
