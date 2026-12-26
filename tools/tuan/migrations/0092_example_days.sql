-- 示例店每天都像在开门 (T145, 2026-12-25). The orders that show how an example shop runs were all placed within one minute, once
-- (0067). They keep up with the days now (src/engine/samples.ts), the last of each list the newest. So here the ones that wait
-- to be confirmed get the last numbers and the ones long handed over the first. Only where a list's first six are samples, and
-- through negative numbers, as no two orders of a list may have one number, not even for a moment.
UPDATE orders SET seq = -seq WHERE sample = 1 AND seq BETWEEN 1 AND 6
  AND offer_id IN (SELECT f.id FROM offers f JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1 AND s.slug IN ('demo-granny', 'demo-cloud-bakery', 'demo-green-farm'))
  AND offer_id IN (SELECT offer_id FROM orders WHERE sample = 1 AND seq BETWEEN 1 AND 6 GROUP BY offer_id HAVING COUNT(*) = 6);
UPDATE orders SET seq = CASE (SELECT kind FROM offers WHERE id = orders.offer_id)
    WHEN 'store' THEN CASE seq WHEN -4 THEN 1 WHEN -5 THEN 2 WHEN -3 THEN 3 WHEN -6 THEN 4 WHEN -2 THEN 5 ELSE 6 END
    ELSE CASE seq WHEN -5 THEN 1 WHEN -6 THEN 2 WHEN -4 THEN 3 WHEN -3 THEN 4 WHEN -2 THEN 5 ELSE 6 END END
WHERE sample = 1 AND seq BETWEEN -6 AND -1;

-- Some of what their buyers asked for made no sense there: no spring onions on a toast, left at the door for who comes to get it.
WITH said (slug, was, now) AS (VALUES
  ('demo-granny', '请放门口，谢谢', '汤汁多一点，谢谢'),
  ('demo-cloud-bakery', '少放点葱', '吐司麻烦切片，谢谢'),
  ('demo-cloud-bakery', '请放门口，谢谢', '给孩子带去学校的'),
  ('demo-cloud-bakery', '周六下午两点后来取', '周日中午来取'),
  ('demo-cloud-bakery', '要两副餐具', '要一个手提袋'),
  ('demo-green-farm', '少放点葱', '有双黄的给我留一盒'),
  ('demo-green-farm', '请放门口，谢谢', '自己带篮子来装'),
  ('demo-green-farm', '周六下午两点后来取', '周六早上十点来取'),
  ('demo-green-farm', '要两副餐具', '下午在 Oakridge 取也可以'))
UPDATE orders SET note = said.now FROM said, shops s, offers f
WHERE orders.sample = 1 AND orders.how = 'pickup' AND orders.note = said.was AND f.id = orders.offer_id AND s.id = f.shop_id AND s.demo = 1 AND s.slug = said.slug;
-- Where they came in from (订单从哪来), for the report to show.
UPDATE orders SET source = CASE seq WHEN 1 THEN 'home' WHEN 3 THEN 'friend' WHEN 4 THEN 'xhs' WHEN 5 THEN 'poster' ELSE 'wechat' END
WHERE sample = 1 AND source IS NULL AND offer_id IN (SELECT f.id FROM offers f JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1);

-- What their buyers said, as 示例台球厅 has some (0076): made up, and the pages say so. One of each shop's has no answer yet, for
-- whoever looks around the back office. First those of an order that was handed over (its list, its number there).
WITH said (slug, kind, seq, stars, words, name, goods, reply, days, helpful) AS (VALUES
  ('demo-granny', 'store', 2, 5, '糯米鸡分量足，蒸十分钟就能吃。汤很清，女儿喝了两碗。', 'T*n', '腊味糯米鸡、冬瓜薏米排骨汤 · 2 升', '谢谢！天冷，多喝点汤。', 3, 5),
  ('demo-granny', 'store', 1, 5, '扣肉肥瘦刚好，梅菜很香，第二天热一热更入味。', '马*生', '梅菜扣肉', '', 1, 2),
  ('demo-granny', 'group', 1, 4, '狮子头很嫩。周六下午来取的人多，等了一小会儿。', '杨*姐', '红烧狮子头', '谢谢提醒，现在可以选半小时一段来取了。', 5, 3),
  ('demo-cloud-bakery', 'store', 2, 5, '巴斯克中间是软的，不甜。给妈妈过生日，一家人都说好吃。', 'T*n', '北海道牛奶吐司 · 全麦、巴斯克芝士蛋糕 6 寸', '祝阿姨生日快乐！', 3, 6),
  ('demo-cloud-bakery', 'store', 1, 5, '可颂一层一层的，开车回家路上就吃掉了一个。', '马*生', '黄油可颂', '', 1, 3),
  ('demo-cloud-bakery', 'group', 1, 4, 'The mochi bun is soft and chewy. They sell out by noon, so order the day before.', 'L*g', '抹茶红豆麻薯包', '谢谢！前一天晚上订，就留得到。', 6, 2),
  ('demo-green-farm', 'store', 2, 5, '蛋黄颜色深，煎出来很香。蜂蜜不呛喉。', 'H*o', '散养土鸡蛋、本地蜂蜜 500 克', '谢谢，鸡每天都在外面跑。', 4, 5),
  ('demo-green-farm', 'store', 1, 5, '南瓜又粉又甜，煮粥一个够全家喝。', '宋*太', '冬南瓜', '', 1, 1),
  ('demo-green-farm', 'group', 1, 4, '鸡蛋很新鲜，就是农场有点远，下次选 Oakridge 取。', '唐*学', '散养土鸡蛋', '可以，每周六下午都送到 Oakridge。', 6, 2))
INSERT OR IGNORE INTO reviews (order_code, shop_id, stars, words, name, goods, reply, replied_at, created_at, ref, helpful, noticed)
SELECT o.code, s.id, said.stars, said.words, said.name, said.goods, said.reply, CASE said.reply WHEN '' THEN NULL ELSE unixepoch() * 1000 - said.days * 86400000 + 7200000 END, unixepoch() * 1000 - said.days * 86400000, lower(hex(randomblob(6))), said.helpful, 1
FROM said JOIN shops s ON s.slug = said.slug AND s.demo = 1 JOIN offers f ON f.shop_id = s.id AND f.kind = said.kind JOIN orders o ON o.offer_id = f.id AND o.sample = 1 AND o.seq = said.seq AND o.picked_at IS NOT NULL AND o.status != 'cancelled';
-- (…and a few of no order, `visit` "s:…", so of nothing one could open)
WITH said (n, slug, stars, words, name, goods, reply, days, helpful) AS (VALUES
  (1, 'demo-granny', 5, '两人家宴三个人吃都够，摆上桌像在饭店。', '李*', '两人家宴套餐', '人多的话提前一天说，我多备一份汤。', 8, 4),
  (2, 'demo-granny', 5, 'The dumplings keep well in the freezer. Dinner on a weeknight in ten minutes.', 'K*n', '手工猪肉白菜水饺', 'Thank you! There is a fresh batch every Saturday.', 12, 2),
  (3, 'demo-cloud-bakery', 5, '吐司撕开能拉丝，孩子早餐只要这个。', '周*', '北海道牛奶吐司 · 原味', '周三到周日早上都有新烤的。', 9, 3),
  (4, 'demo-cloud-bakery', 5, '早餐套餐够我们家吃两天。', '陈*文', '早餐面包套餐', '吃不完的切片冻起来，烤箱回烤五分钟。', 13, 1),
  (5, 'demo-green-farm', 5, 'Picked up at the gate on Saturday morning. The kids got to see the hens.', 'M*l', '农场周末篮', 'Come and say hi again!', 10, 4),
  (6, 'demo-green-farm', 5, '胡萝卜真的带泥，洗干净很甜，生吃都行。', '罗*太', '冬季胡萝卜（称重）', '带泥的放得久，吃多少洗多少。', 13, 2))
INSERT OR IGNORE INTO reviews (visit, shop_id, stars, words, name, goods, reply, replied_at, created_at, ref, helpful, noticed)
SELECT 's:SAMPLE' || said.n, s.id, said.stars, said.words, said.name, said.goods, said.reply, unixepoch() * 1000 - said.days * 86400000 + 7200000, unixepoch() * 1000 - said.days * 86400000, lower(hex(randomblob(6))), said.helpful, 1
FROM said JOIN shops s ON s.slug = said.slug AND s.demo = 1;

-- What was asked of their goods (问大家): two that are answered, and one that waits.
WITH asked (n, slug, good, words, days) AS (VALUES
  (1, 'demo-granny', '手工猪肉白菜水饺', '是生的还是熟的？能冻多久？', 4),
  (2, 'demo-granny', '冬瓜薏米排骨汤', '汤里放味精吗？', 7),
  (3, 'demo-granny', '两人家宴套餐', '老人不吃太咸，可以做淡一点吗？', 1),
  (4, 'demo-cloud-bakery', '黄油可颂', '放到第二天还脆吗？', 3),
  (5, 'demo-cloud-bakery', '北海道牛奶吐司', '全麦的有多少是全麦粉？', 6),
  (6, 'demo-cloud-bakery', '巴斯克芝士蛋糕 6 寸', '可以在上面写字吗？', 1),
  (7, 'demo-green-farm', '散养土鸡蛋', '鸡蛋是哪天捡的？', 5),
  (8, 'demo-green-farm', '本地蜂蜜 500 克', '会结晶吗？', 8),
  (9, 'demo-green-farm', '农场周末篮', '每周的东西都一样吗？', 1))
INSERT OR IGNORE INTO questions (id, shop_id, good, words, asker, created_at)
SELECT 'sample-' || asked.n, s.id, asked.good, asked.words, 'sample', unixepoch() * 1000 - asked.days * 86400000 FROM asked JOIN shops s ON s.slug = asked.slug AND s.demo = 1;
WITH told (n, by_shop, name, words, hours) AS (VALUES
  (1, 1, '', '生的，包好就冷冻。水开下锅煮八分钟，冷冻能放一个月。', 2),
  (1, 0, '王*', '我冻了三个星期，煮出来一样好吃。', 9),
  (2, 1, '', '不放，只有盐。排骨先焯水，煲足三小时。', 3),
  (4, 1, '', '会软一点。180 度回烤五分钟，又是脆的。', 1),
  (4, 0, 'H*o', '空气炸锅三分钟也行。', 20),
  (5, 1, '', '三成。再多口感会硬，这样老人孩子都咬得动。', 4),
  (7, 1, '', '取货前一两天捡的，盒子上写着日期。', 2),
  (7, 0, '高*生', '我那盒是前一天的。', 26),
  (8, 1, '', '天冷会。瓶子泡在温水里一会儿就化开。', 5))
INSERT OR IGNORE INTO answers (id, question_id, by_shop, name, words, created_at)
SELECT 'sample-' || told.n || '-' || told.by_shop, q.id, told.by_shop, told.name, told.words, q.created_at + told.hours * 3600000 FROM told JOIN questions q ON q.id = 'sample-' || told.n;

-- …and all of it in the other language (words, 0071), so there's nothing to be asked of anyone.
WITH w (slug, kind, src, said) AS (VALUES
  ('demo-granny', 'review', '糯米鸡分量足，蒸十分钟就能吃。汤很清，女儿喝了两碗。', 'Generous sticky rice, ready after ten minutes of steaming. The soup is clear and light, and my daughter had two bowls.'),
  ('demo-granny', 'reply', '谢谢！天冷，多喝点汤。', 'Thank you! It is cold out, so have plenty of soup.'),
  ('demo-granny', 'review', '扣肉肥瘦刚好，梅菜很香，第二天热一热更入味。', 'Just the right mix of lean and fat, and the greens smell wonderful. Even better reheated the next day.'),
  ('demo-granny', 'review', '狮子头很嫩。周六下午来取的人多，等了一小会儿。', 'Very tender meatballs. Saturday afternoon pickup was busy, so I waited a little.'),
  ('demo-granny', 'reply', '谢谢提醒，现在可以选半小时一段来取了。', 'Thanks for telling me. You can choose a half-hour pickup time now.'),
  ('demo-granny', 'review', '两人家宴三个人吃都够，摆上桌像在饭店。', 'The dinner for two was plenty for three, and it looked like a restaurant on our table.'),
  ('demo-granny', 'reply', '人多的话提前一天说，我多备一份汤。', 'If there are more of you, tell me a day ahead and I will make extra soup.'),
  ('demo-granny', 'review', 'The dumplings keep well in the freezer. Dinner on a weeknight in ten minutes.', '水饺冻着放得住，平时晚上十分钟就能开饭。'),
  ('demo-granny', 'reply', 'Thank you! There is a fresh batch every Saturday.', '谢谢！每周六都有新包的。'),
  ('demo-granny', 'question', '是生的还是熟的？能冻多久？', 'Are they raw or cooked? How long do they keep in the freezer?'),
  ('demo-granny', 'answer', '生的，包好就冷冻。水开下锅煮八分钟，冷冻能放一个月。', 'Raw, and frozen as soon as they are made. Boil them for eight minutes. They keep for a month in the freezer.'),
  ('demo-granny', 'answer', '我冻了三个星期，煮出来一样好吃。', 'Mine were frozen for three weeks and tasted just as good.'),
  ('demo-granny', 'question', '汤里放味精吗？', 'Is there MSG in the soup?'),
  ('demo-granny', 'answer', '不放，只有盐。排骨先焯水，煲足三小时。', 'No, only salt. The ribs are blanched first, then simmered for a full three hours.'),
  ('demo-granny', 'question', '老人不吃太咸，可以做淡一点吗？', 'My parents cannot have much salt. Could you make it lighter?'),
  ('demo-cloud-bakery', 'review', '巴斯克中间是软的，不甜。给妈妈过生日，一家人都说好吃。', 'Soft in the middle and not too sweet. It was for my mum''s birthday, and the whole family loved it.'),
  ('demo-cloud-bakery', 'reply', '祝阿姨生日快乐！', 'Happy birthday to your mum!'),
  ('demo-cloud-bakery', 'review', '可颂一层一层的，开车回家路上就吃掉了一个。', 'Layer after layer. One of them was gone before I got home.'),
  ('demo-cloud-bakery', 'review', 'The mochi bun is soft and chewy. They sell out by noon, so order the day before.', '麻薯包又软又糯。中午前就卖完了，要提前一天订。'),
  ('demo-cloud-bakery', 'reply', '谢谢！前一天晚上订，就留得到。', 'Thank you! Order the evening before and I will keep some for you.'),
  ('demo-cloud-bakery', 'review', '吐司撕开能拉丝，孩子早餐只要这个。', 'The milk bread pulls apart in long strands. It is all my kids want for breakfast.'),
  ('demo-cloud-bakery', 'reply', '周三到周日早上都有新烤的。', 'Fresh out of the oven every morning, Wednesday to Sunday.'),
  ('demo-cloud-bakery', 'review', '早餐套餐够我们家吃两天。', 'The breakfast set lasts our family two days.'),
  ('demo-cloud-bakery', 'reply', '吃不完的切片冻起来，烤箱回烤五分钟。', 'Slice and freeze what is left. Five minutes in the oven brings it back.'),
  ('demo-cloud-bakery', 'question', '放到第二天还脆吗？', 'Are they still crisp the next day?'),
  ('demo-cloud-bakery', 'answer', '会软一点。180 度回烤五分钟，又是脆的。', 'A little softer. Five minutes at 180°C and they are crisp again.'),
  ('demo-cloud-bakery', 'answer', '空气炸锅三分钟也行。', 'Three minutes in an air fryer works too.'),
  ('demo-cloud-bakery', 'question', '全麦的有多少是全麦粉？', 'How much of the flour in the whole wheat one is whole wheat?'),
  ('demo-cloud-bakery', 'answer', '三成。再多口感会硬，这样老人孩子都咬得动。', 'Thirty percent. With more it turns tough. This way it is easy to eat for young and old.'),
  ('demo-cloud-bakery', 'question', '可以在上面写字吗？', 'Can you write something on it?'),
  ('demo-green-farm', 'review', '蛋黄颜色深，煎出来很香。蜂蜜不呛喉。', 'Deep orange yolks that smell great in the pan. The honey is smooth.'),
  ('demo-green-farm', 'reply', '谢谢，鸡每天都在外面跑。', 'Thank you. The hens are out in the field every day.'),
  ('demo-green-farm', 'review', '南瓜又粉又甜，煮粥一个够全家喝。', 'Sweet and fluffy. One squash makes congee for the whole family.'),
  ('demo-green-farm', 'review', '鸡蛋很新鲜，就是农场有点远，下次选 Oakridge 取。', 'Very fresh eggs. The farm is a bit far for me, so I will pick up at Oakridge next time.'),
  ('demo-green-farm', 'reply', '可以，每周六下午都送到 Oakridge。', 'Sure. We bring orders to Oakridge every Saturday afternoon.'),
  ('demo-green-farm', 'review', 'Picked up at the gate on Saturday morning. The kids got to see the hens.', '周六早上在农场门口取的，孩子还看到了鸡。'),
  ('demo-green-farm', 'reply', 'Come and say hi again!', '欢迎再来玩！'),
  ('demo-green-farm', 'review', '胡萝卜真的带泥，洗干净很甜，生吃都行。', 'The carrots really do come with soil on. Washed, they are sweet enough to eat raw.'),
  ('demo-green-farm', 'reply', '带泥的放得久，吃多少洗多少。', 'They keep longer that way. Wash only what you need.'),
  ('demo-green-farm', 'question', '鸡蛋是哪天捡的？', 'When were the eggs collected?'),
  ('demo-green-farm', 'answer', '取货前一两天捡的，盒子上写着日期。', 'A day or two before pickup. The date is on the box.'),
  ('demo-green-farm', 'answer', '我那盒是前一天的。', 'Mine were from the day before.'),
  ('demo-green-farm', 'question', '会结晶吗？', 'Does it crystallize?'),
  ('demo-green-farm', 'answer', '天冷会。瓶子泡在温水里一会儿就化开。', 'In cold weather, yes. Stand the jar in warm water for a while and it clears.'),
  ('demo-green-farm', 'question', '每周的东西都一样吗？', 'Is it the same every week?'))
INSERT OR IGNORE INTO words (shop_id, src, said, kind, own, at)
SELECT s.id, w.src, w.said, w.kind, 0, unixepoch() * 1000 FROM w JOIN shops s ON s.slug = w.slug AND s.demo = 1;
