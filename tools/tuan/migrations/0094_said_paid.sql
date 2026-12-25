-- 我付好了 (T150, 2026-12-25): when an order's buyer last told the shop they've paid (a ready line of 订单留言, src/engine/talk.ts;
-- 0 where they haven't). The shop's lists put those first to be looked for in the bank, and nobody asks them again.
ALTER TABLE order_talks ADD COLUMN said_paid_at INTEGER NOT NULL DEFAULT 0;
UPDATE order_talks SET said_paid_at = COALESCE((SELECT MAX(n.at) FROM order_notes n WHERE n.code = order_talks.code AND n.by_shop = 0 AND n.ready = 'paid'), 0);

-- 示例店: one of each one's sample orders has a buyer who says so, for whoever looks around its back office: the last on its
-- shelf that's confirmed, waits for its money and has nothing written on it yet.
INSERT INTO order_talks (code, shop_id, offer_id, n, by_shop, ready, words, at, buyer_at, buyer_seen, said_paid_at)
SELECT o.code, f.shop_id, o.offer_id, 1, 0, 'paid', '', o.created_at + 2700000, o.created_at + 2700000, o.created_at + 2700000, o.created_at + 2700000
FROM orders o JOIN offers f ON f.id = o.offer_id JOIN shops s ON s.id = f.shop_id
WHERE s.demo = 1 AND f.kind = 'store' AND o.seq = (
  SELECT MAX(x.seq) FROM orders x WHERE x.offer_id = f.id AND x.sample = 1 AND x.status = 'confirmed' AND x.paid_at IS NULL AND x.picked_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM order_talks t WHERE t.code = x.code)
);
INSERT INTO order_notes (id, code, by_shop, ready, words, at)
SELECT 'sample4' || t.code, t.code, 0, 'paid', '', t.at FROM order_talks t
WHERE t.said_paid_at = t.at AND t.n = 1 AND NOT EXISTS (SELECT 1 FROM order_notes n WHERE n.code = t.code);
