-- 评价：来过的、定做的也能评 (T100). A review is of an order, or of a visit: a time booked and over (在线预约, a
-- walk-in's too, said from its table's page), or something made to order and handed over (定制). A visit goes by
-- the name its pushes use, "b:ABC234" or "c:ABC234" (src/engine/review.ts). An order's review has no visit and a
-- visit's has no order: a TEXT PRIMARY KEY may be NULL, and no two NULLs are alike.
ALTER TABLE reviews ADD COLUMN visit TEXT;
CREATE UNIQUE INDEX reviews_visit ON reviews (visit);
-- the pictures sent for a visit's review before it goes in, as review_uploads has an order's
CREATE TABLE visit_uploads (
  visit TEXT NOT NULL,
  photo_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (visit, photo_id)
);

-- asked_at: asked how it was (评价提醒), or nobody to ask
ALTER TABLE bookings ADD COLUMN asked_at INTEGER;
ALTER TABLE customs ADD COLUMN asked_at INTEGER;
CREATE INDEX bookings_to_ask ON bookings (done_at) WHERE asked_at IS NULL AND status = 'done';
CREATE INDEX customs_to_ask ON customs (updated_at) WHERE asked_at IS NULL AND status = 'done';

-- 示例台球厅 has a few, made up as everything there is, to show how they look (its page says so)
INSERT INTO reviews (visit, shop_id, stars, words, name, goods, reply, replied_at, created_at, ref, helpful, noticed)
SELECT 'b:SAMPLE1', id, 5, '周五晚上怕没位置，出门前先约了八点，到了直接开打。', '陈*文', '中式八球', '', NULL, unixepoch() * 1000 - 3 * 86400000, lower(hex(randomblob(6))), 4, 1 FROM shops WHERE slug = 'demo-hall' AND demo = 1;
INSERT INTO reviews (visit, shop_id, stars, words, name, goods, reply, replied_at, created_at, ref, helpful, noticed)
SELECT 'b:SAMPLE2', id, 5, '满了就取了个号，去隔壁买奶茶，手机响了再回来，不用站着等。', '林*', '中式八球', '欢迎再来，周末提前约更稳。', unixepoch() * 1000 - 5 * 86400000, unixepoch() * 1000 - 6 * 86400000, lower(hex(randomblob(6))), 7, 1 FROM shops WHERE slug = 'demo-hall' AND demo = 1;
INSERT INTO reviews (visit, shop_id, stars, words, name, goods, reply, replied_at, created_at, ref, helpful, noticed)
SELECT 'b:SAMPLE3', id, 4, '台面很平。扫桌上的码点可乐，几分钟就送到了。', '', '美式九球', '', NULL, unixepoch() * 1000 - 8 * 86400000, lower(hex(randomblob(6))), 2, 1 FROM shops WHERE slug = 'demo-hall' AND demo = 1;
INSERT INTO reviews (visit, shop_id, stars, words, name, goods, reply, replied_at, created_at, ref, helpful, noticed)
SELECT 'b:SAMPLE4', id, 5, 'Booked from the car and our table was waiting. Nice to see the clock on my phone.', 'K*n', '斯诺克', '', NULL, unixepoch() * 1000 - 11 * 86400000, lower(hex(randomblob(6))), 3, 1 FROM shops WHERE slug = 'demo-hall' AND demo = 1;
INSERT INTO reviews (visit, shop_id, stars, words, name, goods, reply, replied_at, created_at, ref, helpful, noticed)
SELECT 'b:SAMPLE5', id, 5, '结账的时候，时间和喝的分开写，几个人分钱很清楚。', '', '中式八球', '', NULL, unixepoch() * 1000 - 15 * 86400000, lower(hex(randomblob(6))), 0, 1 FROM shops WHERE slug = 'demo-hall' AND demo = 1;
