-- 成本和赚了多少 (T151, 2026-12-25): what one price unit of a good costs its shop, as the merchant says (src/engine/cost.ts). In a
-- table of its own, so that nothing which reads goods for buyers can carry it along. `since`: the orders placed from then on
-- (0: all of them); a group buy's goods have one row each. `name`, `variant`, `unit`: what it was called when that was said.
CREATE TABLE item_costs (
  item_id TEXT NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  since INTEGER NOT NULL,
  cost INTEGER NOT NULL CHECK (cost >= 0),
  shop_id TEXT NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  variant TEXT NOT NULL,
  unit TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (item_id, since)
) WITHOUT ROWID;
CREATE INDEX item_costs_by_name ON item_costs (shop_id, name, variant, unit, at);

-- A good put on another list (再开一团, a group buy pasted again) costs what it did last, until its merchant says otherwise.
CREATE TRIGGER items_cost_in AFTER INSERT ON items BEGIN
  INSERT INTO item_costs (item_id, since, cost, shop_id, name, variant, unit, at)
  SELECT NEW.id, 0, c.cost, c.shop_id, c.name, c.variant, c.unit, c.at FROM item_costs c
  WHERE c.shop_id = (SELECT shop_id FROM offers WHERE id = NEW.offer_id) AND c.name = NEW.name AND c.variant = NEW.variant AND c.unit = COALESCE(NEW.weight_unit, NEW.unit)
  ORDER BY c.at DESC, c.since DESC LIMIT 1;
END;

-- (0077_tallies: whatever a shop's pages show, changed, so they're read again)
CREATE TRIGGER item_costs_rev_in AFTER INSERT ON item_costs BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER item_costs_rev_up AFTER UPDATE ON item_costs BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = NEW.shop_id;
END;
CREATE TRIGGER item_costs_rev_out AFTER DELETE ON item_costs BEGIN
  UPDATE shop_revs SET rev = rev + 1 WHERE shop_id = OLD.shop_id;
END;

-- 示例店: made-up costs, from four to six tenths of each price in quarters of a dollar, so their back offices show what's earned.
INSERT INTO item_costs (item_id, since, cost, shop_id, name, variant, unit, at)
SELECT i.id, 0, MAX(25, 25 * CAST(ROUND(i.price * (40 + (i.price / 25) % 9 * 2.5) / 2500.0) AS INTEGER)), f.shop_id, i.name, i.variant, COALESCE(i.weight_unit, i.unit), CAST(strftime('%s', 'now') AS INTEGER) * 1000
FROM items i JOIN offers f ON f.id = i.offer_id JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1 AND i.price >= 100;
