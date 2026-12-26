# 命运转盘（wheel）现状

- 现状：12-22 整个重做上线（#1859）：立着的 3D 转盘（单机、联机、大屏同一个），真的物理，骰子团子举起落到的那一格；一轮只点「转」和「继续」。五套现成的转盘，加上按日子出来的圣诞、跨年、过年；「大家来写」（每人塞一格，转到了才说是谁塞的）和「说一句，AI 来做」（会员专用）。
- 12-23：「今晚的转盘」做成一张图，带二维码，发到微信，朋友扫了就玩同一个。架子上、小结里、联机时每个客人的手机上都能拿。
- 12-25：转盘上面实时看得到每个人被抽中几次（联机、单机、大屏）；主人的「结束」按钮：转盘躺平变成舞台，每人脚下升起中了几次的筹码，天选之人戴皇冠，然后是今晚的总结（`wheel/finale/`）。「接着转」能反悔。
- 决定：停在哪由力气和起点算出来，联机时服务器说了算；没有显卡或太卡自动换平面版；改字不改效果；全家模式没有酒杯、猛局和辣题；盖章仍是最响的一刻；AI 只给会员（`docs/membership.md`）；整个转盘写在网址里，服务器不存；`wheel/code.ts` 里的单子只能往后加。
- 待办：真手机上看一晚流畅度和声音（结束动画也是），微信里长按发图、扫码打开；用真的 AI 多问几种局。
- 详细档案：`docs/briefs/wheel.md`。检查：`npx tsx tests/wheel.test.ts`、`npx tsx tests/wheel-finale.test.ts`、`npx tsx tests/engine.test.ts`、`npx tsx --import ./tests/support/cloudflare.mjs tests/ai-wheel.test.ts`、`python3 scripts/wheel_picture_check.py`。
