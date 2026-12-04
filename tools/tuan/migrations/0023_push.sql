-- 手机推送 (Steve's "继续", 2026-12-03: src/server/push.ts). The Worker's own key pair for Web Push,
-- made the first time it's needed and kept only here (nothing to set on Cloudflare), and the phones
-- that asked to be told: a merchant's (by account) of new orders, a buyer's (by order) of where it
-- stands. A phone is its push service's address for it and the two keys it gave.
CREATE TABLE push_keys (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  public_key TEXT NOT NULL,
  private_jwk TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE push_subs (
  kind TEXT NOT NULL CHECK (kind IN ('merchant', 'order')),
  ref TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'zh',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (kind, ref, endpoint)
);
CREATE INDEX push_subs_endpoint ON push_subs (endpoint);
