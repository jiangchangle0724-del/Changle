-- Only uploads made for a problem may be attached to it. Original and small
-- copies share a random ID, in a KV namespace separate from public pictures.
CREATE TABLE issue_uploads (
  photo_id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- Keep previous consent periods on re-enrolment. No existing subscription opts in.
CREATE TABLE promo_consent (
  shop_id TEXT NOT NULL,
  phone_key TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  lang TEXT NOT NULL,
  purpose TEXT NOT NULL,
  version INTEGER NOT NULL,
  granted_at INTEGER NOT NULL,
  withdrawn_at INTEGER
);
CREATE UNIQUE INDEX promo_active ON promo_consent(shop_id, phone_key, endpoint) WHERE withdrawn_at IS NULL;
