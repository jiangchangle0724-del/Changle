-- Merchant retries are scoped to one shop. Existing clients can still omit a key.
ALTER TABLE offers ADD COLUMN client_key TEXT;
CREATE UNIQUE INDEX offers_by_client ON offers (shop_id, client_key) WHERE client_key IS NOT NULL;

-- A coupon sending uses its key as the batch id. Keep the original response even
-- as the shop sends other coupons, buyers redeem them, or the day rolls over.
CREATE TABLE gift_replies (
  shop_id TEXT NOT NULL,
  batch TEXT NOT NULL,
  reply TEXT NOT NULL,
  PRIMARY KEY (shop_id, batch)
);
