-- Sending goods by post (Steve, 2026-11-29: makers mail theirs across Canada): a way of delivery of
-- its own kind. A delivery area ('area') is brought to the door; a way of posting ('post') mails it,
-- to a whole address with its postal code (src/engine/order.ts POSTCODE_RE). Everything else about
-- them (a fee, free from so much, a least order, a word on when) is the same, and so are their orders.
ALTER TABLE delivery_rules ADD COLUMN kind TEXT NOT NULL DEFAULT 'area' CHECK (kind IN ('area', 'post'));
