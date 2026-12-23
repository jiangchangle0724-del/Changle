-- 勋章和回头客也算上预约和定制 (T105, 2026-12-22): what a shop's bookings and custom orders come to, kept as they
-- change (as 0077_tallies.sql keeps its orders): visits that are over and what they came to, things made and
-- collected and what those did, in cents.
CREATE TABLE came_tally (
  shop_id TEXT PRIMARY KEY,
  visits INTEGER NOT NULL DEFAULT 0,
  took INTEGER NOT NULL DEFAULT 0,
  made INTEGER NOT NULL DEFAULT 0,
  made_for INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
INSERT INTO came_tally (shop_id, visits, took, made, made_for)
  SELECT s.id,
    (SELECT COUNT(*) FROM bookings b WHERE b.shop_id = s.id AND b.status = 'done'), (SELECT COALESCE(SUM(b.amount), 0) FROM bookings b WHERE b.shop_id = s.id AND b.status = 'done'),
    (SELECT COUNT(*) FROM customs c WHERE c.shop_id = s.id AND c.status = 'done'), (SELECT COALESCE(SUM(c.price), 0) FROM customs c WHERE c.shop_id = s.id AND c.status = 'done')
  FROM shops s;
CREATE TRIGGER shops_came_in AFTER INSERT ON shops BEGIN
  INSERT INTO came_tally (shop_id) VALUES (NEW.id);
END;
CREATE TRIGGER shops_came_out AFTER DELETE ON shops BEGIN
  DELETE FROM came_tally WHERE shop_id = OLD.id;
END;
CREATE TRIGGER bookings_came_in AFTER INSERT ON bookings WHEN NEW.status = 'done' BEGIN
  UPDATE came_tally SET visits = visits + 1, took = took + COALESCE(NEW.amount, 0) WHERE shop_id = NEW.shop_id;
  UPDATE shop_revs SET had = had + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER bookings_came_up AFTER UPDATE OF status, amount ON bookings WHEN NEW.status = 'done' OR OLD.status = 'done' BEGIN
  UPDATE came_tally SET visits = visits + (NEW.status = 'done') - (OLD.status = 'done'), took = took + (NEW.status = 'done') * COALESCE(NEW.amount, 0) - (OLD.status = 'done') * COALESCE(OLD.amount, 0) WHERE shop_id = NEW.shop_id;
  UPDATE shop_revs SET had = had + ((NEW.status = 'done') != (OLD.status = 'done')) WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER bookings_came_out AFTER DELETE ON bookings WHEN OLD.status = 'done' BEGIN
  UPDATE came_tally SET visits = visits - 1, took = took - COALESCE(OLD.amount, 0) WHERE shop_id = OLD.shop_id;
  UPDATE shop_revs SET had = had + 1 WHERE shop_id = OLD.shop_id;
END;
CREATE TRIGGER customs_came_in AFTER INSERT ON customs WHEN NEW.status = 'done' BEGIN
  UPDATE came_tally SET made = made + 1, made_for = made_for + COALESCE(NEW.price, 0) WHERE shop_id = NEW.shop_id;
  UPDATE shop_revs SET had = had + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER customs_came_up AFTER UPDATE OF status, price ON customs WHEN NEW.status = 'done' OR OLD.status = 'done' BEGIN
  UPDATE came_tally SET made = made + (NEW.status = 'done') - (OLD.status = 'done'), made_for = made_for + (NEW.status = 'done') * COALESCE(NEW.price, 0) - (OLD.status = 'done') * COALESCE(OLD.price, 0) WHERE shop_id = NEW.shop_id;
  UPDATE shop_revs SET had = had + ((NEW.status = 'done') != (OLD.status = 'done')) WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER customs_came_out AFTER DELETE ON customs WHEN OLD.status = 'done' BEGIN
  UPDATE came_tally SET made = made - 1, made_for = made_for - COALESCE(OLD.price, 0) WHERE shop_id = OLD.shop_id;
  UPDATE shop_revs SET had = had + 1 WHERE shop_id = OLD.shop_id;
END;

-- (the example halls' reviews came with 0076, which nobody saved: they're due their English)
INSERT INTO words_due (shop_id, at) SELECT id, 0 FROM shops WHERE demo = 1 AND booking != '' ON CONFLICT (shop_id) DO UPDATE SET at = excluded.at, busy = 0;
