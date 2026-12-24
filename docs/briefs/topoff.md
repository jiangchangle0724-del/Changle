# 顶住了 · Top It Off

changle.ca/g/top-it-off，2026-12-24 做的。手机就是一杯水：躺着平放在额头，手拿开，站起来仰着头走到终点，剩下的倒进自己队的桶，桶更满的队赢。

## Steve 要什么

「体感游戏再设计做一个这个」（一张头顶水杯接力的图）。方案见这一局的 PR 说明；名字查过，没有同名游戏。

## 怎么做的

- 规则：`src/shared/topoff/rules.ts`（杯子、出局、趟数、桶、评奖）。一部手机：`src/party/topoff/TopOff.tsx`；一桌：`src/shared/engine/games/topoff.ts`、`NetTopOff.tsx`、大屏 `TvTopOff.tsx`。
- 顶在头上的那一屏是 `Carry.tsx`，两边共用：放稳 → 数三下 → 起！→ 到了 → 一斜倒进桶。
- 判定：`judge.ts`，用编出来的读数测（`tests/topoff.test.ts`）。水平 = 放稳那一刻的角度；倾斜平滑 160 毫秒，走路的颠簸不算；偏过 `GLASSES[杯].dry` 才往外流，越歪越快；猛晃一下溅一点。
- 掉了 = 失重之后撞一下（或者突然翻转加撞击）。扶了 = 手指按住超过半秒，碰一下只提醒；贴着屏幕边 26 像素内的不算（额头皮肤）。
- 三张说明图 `scripts/art/topoff_how.py`，团子 `scripts/art/topoff.py`。

## 和方案不一样的地方

- 「扶了」不在额头上那部手机里，在别人的手机上、一部手机玩就在这一趟的结果里。按到额头上的手机，本身就会被算成扶。
- 喊「起！」：哨声到处都有；人声只在念出来不会打断声音的浏览器里加（iPhone 上只有哨声）。
- 按「到了」之前 1.5 秒洒的不算：把手机从额头拿下来必然会歪。
- 按了「到了」不倒，4.5 秒后自己倒。
- 抱枕模式是一条提醒，判定不变。
- 感应不到动作的手机（权限不给、微信里、老手机）也能玩：放稳自己点，到了以后大家说还剩多少。
- 一个人玩记这部手机的最高纪录，每种杯子、每种起法各一个。

## 测过什么

- `tests/topoff.test.ts` 14 条；`scripts/topoff_check.cjs`：四部手机加大屏走完一局接力（走路不洒、歪了会洒、碰一下提醒、掉了算掉、一部感应不到的）。
- 一部手机在小屏、普通、横屏、电脑上各走完一局，Chrome 和 WebKit。
- **没在真手机上试过。** 要试：躺下能不能认出放稳（认不出就松 `judge.ts` 的 `settling`）；站起来那一下会不会洒太快（调 `GLASSES` 的 `dry` 和 `judge.ts` 的 `POUR`）；掉到垫子上抓不抓得到（`AIR_SHORT`）。

## 记住

- `useEffect(() => window.scrollTo(…))` 会让整页崩：新的 Chrome 里 `scrollTo` 返回一个 Promise，React 把它当清理函数。写成 `() => void window.scrollTo(…)`。
- 加一个游戏时，`tests/visual/found.spec.ts` 里英文首页的游戏数要加一，不然更新参考截图的那一步会停下来。

## 剩下的

- 真手机的手感，等 Steve 试过再调。
