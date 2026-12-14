-- The old order already has both ends of its slot. Keep the words and the
-- referenced place once, including for orders that no longer stand.
ALTER TABLE orders ADD COLUMN agreement TEXT;
-- NULL means the first booking (created_at). Only a rebooking moves this clock.
ALTER TABLE orders ADD COLUMN rebooked_at INTEGER;

-- Vancouver used Pacific daylight time from the second Sunday in March
-- (10:00 UTC) to the first Sunday in November (09:00 UTC). From March 2026
-- it stays at UTC-7. Convert the two instants independently, never in host time.
WITH instants AS (
  SELECT code, slot_at AS ms, 0 AS ending FROM orders WHERE slot_at IS NOT NULL
  UNION ALL
  SELECT code, slot_end, 1 FROM orders WHERE slot_end IS NOT NULL
), utc AS (
  SELECT code, ending, datetime(ms / 1000, 'unixepoch') AS t FROM instants
), local_times AS (
  SELECT code, ending, datetime(t, CASE
    WHEN t >= '2026-03-08 10:00:00' OR (
      t >= datetime(t, 'start of year', '+2 months', '+7 days', 'weekday 0', '+10 hours')
      AND t < datetime(t, 'start of year', '+10 months', 'weekday 0', '+9 hours')
    ) THEN '-7 hours' ELSE '-8 hours' END) AS wall
  FROM utc
), labels AS (
  SELECT code, CAST(strftime('%m', min(CASE WHEN ending = 0 THEN wall END)) AS INTEGER) AS m,
    CAST(strftime('%d', min(CASE WHEN ending = 0 THEN wall END)) AS INTEGER) AS d,
    CAST(strftime('%w', min(CASE WHEN ending = 0 THEN wall END)) AS INTEGER) AS w,
    strftime('%H:%M', min(CASE WHEN ending = 0 THEN wall END)) || '–' ||
    strftime('%H:%M', min(CASE WHEN ending = 1 THEN wall END)) AS span
  FROM local_times GROUP BY code
)
UPDATE orders SET agreement = json_object(
  'point', (SELECT json_object('id', id, 'name', name, 'address', address, 'hours', hours)
            FROM pickup_points WHERE id = orders.pickup_id),
  'rule', (SELECT json_object('id', id, 'kind', kind, 'label', label, 'min', min_total,
            'fee', fee, 'freeFrom', free_from, 'hours', hours) FROM delivery_rules WHERE id = orders.rule_id),
  'slotWords', (SELECT json_object(
    'zh', m || '月' || d || '日 周' || substr('日一二三四五六', w + 1, 1) || ' ' || span,
    'en', substr('SunMonTueWedThuFriSat', 3 * w + 1, 3) || ' ' ||
          substr('JanFebMarAprMayJunJulAugSepOctNovDec', 3 * m - 2, 3) || ' ' || d || ', ' || span)
    FROM labels WHERE code = orders.code AND span IS NOT NULL)
);
