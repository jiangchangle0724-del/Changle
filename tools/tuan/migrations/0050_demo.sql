-- 示例店: examples the site owner shows to merchants. They take no orders.
ALTER TABLE shops ADD COLUMN demo INTEGER NOT NULL DEFAULT 0;
