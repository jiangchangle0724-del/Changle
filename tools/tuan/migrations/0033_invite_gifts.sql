-- 邀请有礼 (Steve's "继续", 2026-12-04): a shop's reward for a buyer whose link brought it a new
-- customer (its terms as JSON, "" for none), and the coupons it gave: one for each friend's order,
-- its sending named after that order (invite:<code>), kept to once by the index.
ALTER TABLE shops ADD COLUMN invite_gift TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX gifts_invite ON gifts (batch) WHERE substr(batch, 1, 7) = 'invite:';
