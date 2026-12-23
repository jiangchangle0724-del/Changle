-- 单子再多也不慢 (T104, 2026-12-22): no page adds up a shop's whole past any more. D1's free plan reads five
-- million rows a day for all of changle.ca, and a page that counted every order a shop ever had, or a board that looked
-- through every booking on each of its looks, would have used them up within weeks of a busy hall.

-- What stands at a shop, by when it ends: the board, the screen and a booking being made look at these alone, however
-- many came before. In use now (a table nobody closed stays so past its time). And the ones people booked, apart from
-- walk-ins, for how many a day has.
CREATE INDEX bookings_standing ON bookings (shop_id, end_at) WHERE status IN ('new', 'confirmed', 'here');
CREATE INDEX bookings_here ON bookings (shop_id) WHERE status = 'here';
CREATE INDEX bookings_booked ON bookings (shop_id, at) WHERE source != 'walkin';
-- Orders that wait for their shop, and those with something still to weigh.
CREATE INDEX orders_new ON orders (offer_id) WHERE status = 'new';
CREATE INDEX orders_unweighed ON orders (offer_id) WHERE final IS NULL AND status != 'cancelled';
-- Those with something still to be done: to be paid, or handed over.
CREATE INDEX orders_open ON orders (offer_id, created_at) WHERE status != 'cancelled' AND (paid_at IS NULL OR picked_at IS NULL);
-- Which orders name a good, a pickup point, a way of delivery (the tables' own check too, when a merchant takes one off).
CREATE INDEX order_items_by_item ON order_items (item_id);
CREATE INDEX orders_by_pickup ON orders (pickup_id) WHERE pickup_id IS NOT NULL;
CREATE INDEX orders_by_rule ON orders (rule_id) WHERE rule_id IS NOT NULL;
-- A shop's orders that came by another buyer's link, and its reviews with pictures (大家晒的图).
CREATE INDEX orders_brought ON orders (offer_id) WHERE invited_by IS NOT NULL;
CREATE INDEX reviews_shown ON reviews (shop_id, created_at) WHERE photos != '[]' AND hidden = 0;

-- What a group buy's orders come to, kept as they change by the triggers below: how many stand, what the ones with
-- everything weighed come to (due, in cents), how many were handed over and what those came to (sales, in cents).
CREATE TABLE offer_tally (
  offer_id TEXT PRIMARY KEY,
  orders INTEGER NOT NULL DEFAULT 0,
  due INTEGER NOT NULL DEFAULT 0,
  handed INTEGER NOT NULL DEFAULT 0,
  sales INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
INSERT INTO offer_tally (offer_id, orders, due, handed, sales)
  SELECT f.id, COALESCE(SUM(o.status != 'cancelled'), 0), COALESCE(SUM((CASE WHEN o.status != 'cancelled' AND o.final IS NOT NULL THEN MAX(0, MAX(0, o.final - o.off) + o.gst + o.pst + o.tip - o.refunded) ELSE 0 END)), 0), COALESCE(SUM((o.status != 'cancelled' AND o.picked_at IS NOT NULL)), 0), COALESCE(SUM((CASE WHEN o.status != 'cancelled' AND o.picked_at IS NOT NULL THEN MAX(0, COALESCE(o.final, o.goods + o.fee) - o.off - o.refunded) ELSE 0 END)), 0)
  FROM offers f LEFT JOIN orders o ON o.offer_id = f.id GROUP BY f.id;
CREATE TRIGGER offers_tally_in AFTER INSERT ON offers BEGIN
  INSERT INTO offer_tally (offer_id) VALUES (NEW.id);
END;
CREATE TRIGGER offers_tally_out AFTER DELETE ON offers BEGIN
  DELETE FROM offer_tally WHERE offer_id = OLD.id;
END;
CREATE TRIGGER orders_tally_in AFTER INSERT ON orders BEGIN
  UPDATE offer_tally SET
    orders = orders + (NEW.status != 'cancelled'),
    due = due + (CASE WHEN NEW.status != 'cancelled' AND NEW.final IS NOT NULL THEN MAX(0, MAX(0, NEW.final - NEW.off) + NEW.gst + NEW.pst + NEW.tip - NEW.refunded) ELSE 0 END),
    handed = handed + (NEW.status != 'cancelled' AND NEW.picked_at IS NOT NULL),
    sales = sales + (CASE WHEN NEW.status != 'cancelled' AND NEW.picked_at IS NOT NULL THEN MAX(0, COALESCE(NEW.final, NEW.goods + NEW.fee) - NEW.off - NEW.refunded) ELSE 0 END)
  WHERE offer_id = NEW.offer_id;
END;
CREATE TRIGGER orders_tally_up AFTER UPDATE OF status, final, goods, fee, off, gst, pst, tip, refunded, picked_at ON orders BEGIN
  UPDATE offer_tally SET
    orders = orders + (NEW.status != 'cancelled') - (OLD.status != 'cancelled'),
    due = due + (CASE WHEN NEW.status != 'cancelled' AND NEW.final IS NOT NULL THEN MAX(0, MAX(0, NEW.final - NEW.off) + NEW.gst + NEW.pst + NEW.tip - NEW.refunded) ELSE 0 END)
      - (CASE WHEN OLD.status != 'cancelled' AND OLD.final IS NOT NULL THEN MAX(0, MAX(0, OLD.final - OLD.off) + OLD.gst + OLD.pst + OLD.tip - OLD.refunded) ELSE 0 END),
    handed = handed + (NEW.status != 'cancelled' AND NEW.picked_at IS NOT NULL) - (OLD.status != 'cancelled' AND OLD.picked_at IS NOT NULL),
    sales = sales + (CASE WHEN NEW.status != 'cancelled' AND NEW.picked_at IS NOT NULL THEN MAX(0, COALESCE(NEW.final, NEW.goods + NEW.fee) - NEW.off - NEW.refunded) ELSE 0 END)
      - (CASE WHEN OLD.status != 'cancelled' AND OLD.picked_at IS NOT NULL THEN MAX(0, COALESCE(OLD.final, OLD.goods + OLD.fee) - OLD.off - OLD.refunded) ELSE 0 END)
  WHERE offer_id = NEW.offer_id;
END;
CREATE TRIGGER orders_tally_out AFTER DELETE ON orders BEGIN
  UPDATE offer_tally SET
    orders = orders - (OLD.status != 'cancelled'),
    due = due - (CASE WHEN OLD.status != 'cancelled' AND OLD.final IS NOT NULL THEN MAX(0, MAX(0, OLD.final - OLD.off) + OLD.gst + OLD.pst + OLD.tip - OLD.refunded) ELSE 0 END),
    handed = handed - (OLD.status != 'cancelled' AND OLD.picked_at IS NOT NULL),
    sales = sales - (CASE WHEN OLD.status != 'cancelled' AND OLD.picked_at IS NOT NULL THEN MAX(0, COALESCE(OLD.final, OLD.goods + OLD.fee) - OLD.off - OLD.refunded) ELSE 0 END)
  WHERE offer_id = OLD.offer_id;
END;

-- What is said of a shop, the same way: its reviews, their stars added up, those its people haven't answered, and those
-- with pictures (none of the hidden ones).
CREATE TABLE review_tally (
  shop_id TEXT PRIMARY KEY,
  n INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  waiting INTEGER NOT NULL DEFAULT 0,
  shots INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
INSERT INTO review_tally (shop_id, n, total, waiting, shots)
  SELECT s.id, COALESCE(SUM(r.hidden = 0), 0), COALESCE(SUM((r.hidden = 0) * r.stars), 0), COALESCE(SUM(r.hidden = 0 AND r.reply = ''), 0), COALESCE(SUM(r.hidden = 0 AND r.photos != '[]'), 0)
  FROM shops s LEFT JOIN reviews r ON r.shop_id = s.id GROUP BY s.id;
CREATE TRIGGER reviews_tally_in AFTER INSERT ON reviews BEGIN
  UPDATE review_tally SET n = n + (NEW.hidden = 0), total = total + (NEW.hidden = 0) * NEW.stars, waiting = waiting + (NEW.hidden = 0 AND NEW.reply = ''), shots = shots + (NEW.hidden = 0 AND NEW.photos != '[]') WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER reviews_tally_up AFTER UPDATE OF hidden, stars, reply, photos ON reviews BEGIN
  UPDATE review_tally SET n = n - (OLD.hidden = 0), total = total - (OLD.hidden = 0) * OLD.stars, waiting = waiting - (OLD.hidden = 0 AND OLD.reply = ''), shots = shots - (OLD.hidden = 0 AND OLD.photos != '[]') WHERE shop_id = OLD.shop_id;
  UPDATE review_tally SET n = n + (NEW.hidden = 0), total = total + (NEW.hidden = 0) * NEW.stars, waiting = waiting + (NEW.hidden = 0 AND NEW.reply = ''), shots = shots + (NEW.hidden = 0 AND NEW.photos != '[]') WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER reviews_tally_out AFTER DELETE ON reviews BEGIN
  UPDATE review_tally SET n = n - (OLD.hidden = 0), total = total - (OLD.hidden = 0) * OLD.stars, waiting = waiting - (OLD.hidden = 0 AND OLD.reply = ''), shots = shots - (OLD.hidden = 0 AND OLD.photos != '[]') WHERE shop_id = OLD.shop_id;
END;

-- How often anything a shop's pages show has changed (rev), so a page that looks again is told that nothing has, from
-- this row alone, and how often what its buyers have had has (had), for what is worked out from all of it and kept:
-- how many buyers it has and how many came back, and how many orders had each good (shop_facts, src/server/past.ts).
CREATE TABLE shop_revs (
  shop_id TEXT PRIMARY KEY,
  rev INTEGER NOT NULL DEFAULT 1,
  had INTEGER NOT NULL DEFAULT 1
) WITHOUT ROWID;
INSERT INTO shop_revs (shop_id) SELECT id FROM shops;
CREATE TABLE shop_facts (
  shop_id TEXT PRIMARY KEY,             -- (…and the same with ':lately', for what sells best this month)
  had INTEGER NOT NULL,                 -- the count of changes it was worked out at
  at INTEGER NOT NULL,
  n INTEGER NOT NULL,                   -- the orders it took
  facts TEXT NOT NULL
);
CREATE TRIGGER shops_rev_in AFTER INSERT ON shops BEGIN
  INSERT INTO shop_revs (shop_id) VALUES (NEW.id);
  INSERT INTO review_tally (shop_id) VALUES (NEW.id);
END;
CREATE TRIGGER shops_rev_up AFTER UPDATE ON shops BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.id;
END;
CREATE TRIGGER shops_rev_out AFTER DELETE ON shops BEGIN
  DELETE FROM shop_revs WHERE shop_id = OLD.id;
  DELETE FROM review_tally WHERE shop_id = OLD.id;
  DELETE FROM shop_facts WHERE shop_id IN (OLD.id, OLD.id || ':lately');
END;
CREATE TRIGGER orders_had_in AFTER INSERT ON orders BEGIN
  UPDATE shop_revs SET rev = rev + 1, had = had + 1 WHERE shop_id = (SELECT shop_id FROM offers WHERE id = NEW.offer_id);
END;
CREATE TRIGGER orders_had_up AFTER UPDATE OF status, goods, phone_key ON orders BEGIN
  UPDATE shop_revs SET had = had + 1 WHERE shop_id = (SELECT shop_id FROM offers WHERE id = NEW.offer_id);
END;
CREATE TRIGGER orders_rev_up AFTER UPDATE OF rev, status, received_at, here_at, here_seen_at ON orders BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = (SELECT shop_id FROM offers WHERE id = NEW.offer_id);
END;
CREATE TRIGGER orders_had_out AFTER DELETE ON orders BEGIN
  UPDATE shop_revs SET rev = rev + 1, had = had + 1 WHERE shop_id = (SELECT shop_id FROM offers WHERE id = OLD.offer_id);
END;
CREATE TRIGGER offers_rev_in AFTER INSERT ON offers BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER offers_rev_up AFTER UPDATE ON offers BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER offers_rev_out AFTER DELETE ON offers BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER bookings_rev_in AFTER INSERT ON bookings BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER bookings_rev_up AFTER UPDATE OF rev, status ON bookings BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER bookings_rev_out AFTER DELETE ON bookings BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER customs_rev_in AFTER INSERT ON customs BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER customs_rev_up AFTER UPDATE ON customs BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER customs_rev_out AFTER DELETE ON customs BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER line_rev_in AFTER INSERT ON line BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER line_rev_up AFTER UPDATE ON line BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER line_rev_out AFTER DELETE ON line BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER wants_rev_in AFTER INSERT ON wants BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER wants_rev_up AFTER UPDATE ON wants BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER wants_rev_out AFTER DELETE ON wants BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER reviews_rev_in AFTER INSERT ON reviews BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER reviews_rev_up AFTER UPDATE OF words, hidden, stars, reply, photos ON reviews BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER reviews_rev_out AFTER DELETE ON reviews BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER questions_rev_in AFTER INSERT ON questions BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER questions_rev_up AFTER UPDATE ON questions BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER questions_rev_out AFTER DELETE ON questions BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER customer_notes_rev_in AFTER INSERT ON customer_notes BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER customer_notes_rev_up AFTER UPDATE ON customer_notes BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER customer_notes_rev_out AFTER DELETE ON customer_notes BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER shop_members_rev_in AFTER INSERT ON shop_members BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER shop_members_rev_up AFTER UPDATE ON shop_members BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER shop_members_rev_out AFTER DELETE ON shop_members BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER issues_rev_in AFTER INSERT ON issues BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER issues_rev_up AFTER UPDATE ON issues BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER issues_rev_out AFTER DELETE ON issues BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER items_rev_up AFTER UPDATE OF price, stock, name, photo ON items BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = (SELECT shop_id FROM offers WHERE id = NEW.offer_id);
END;
CREATE TRIGGER answers_rev_in AFTER INSERT ON answers BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = (SELECT shop_id FROM questions WHERE id = NEW.question_id);
END;
CREATE TRIGGER answers_rev_up AFTER UPDATE ON answers BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = (SELECT shop_id FROM questions WHERE id = NEW.question_id);
END;
CREATE TRIGGER custom_notes_rev_in AFTER INSERT ON custom_notes BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = (SELECT shop_id FROM customs WHERE code = NEW.code);
END;
-- (开团提醒: how many phones wait for a group buy to open)
CREATE TRIGGER push_subs_rev_in AFTER INSERT ON push_subs WHEN NEW.kind = 'offer' BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = (SELECT shop_id FROM offers WHERE id = NEW.ref);
END;
CREATE TRIGGER push_subs_rev_out AFTER DELETE ON push_subs WHEN OLD.kind = 'offer' BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = (SELECT shop_id FROM offers WHERE id = OLD.ref);
END;
CREATE TRIGGER applications_rev_up AFTER UPDATE ON applications BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
