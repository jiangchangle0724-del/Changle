-- 计费 (T89): what a booking's time costs (src/engine/booking.ts). The shop's rules and prices are in its
-- plan and may change, so each booking keeps the ones it was made with, and what it was charged when closed.
-- rates: 分时段价格, as JSON: the kind's other prices, for some days between two times ('' for none).
ALTER TABLE bookings ADD COLUMN rates TEXT NOT NULL DEFAULT '';
-- billed: the minutes charged for. amount: what it came to, in cents, as worked out or as the shop then
-- wrote it. Both NULL while it isn't closed, and for one closed before there were rules (to the minute).
ALTER TABLE bookings ADD COLUMN billed INTEGER;
ALTER TABLE bookings ADD COLUMN amount INTEGER;
