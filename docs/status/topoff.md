# 游戏 · 顶住了（topoff）· 状态

- 现状：线上 changle.ca/g/top-it-off（2026-12-24 做的）。手机平放额头当一杯水，不许扶，走到终点倒进自己队的桶。一部手机接力、每人一部两队同时走、一个人破纪录，大屏看两只桶。
- 2026-12-26：水会真的流了。手机哪边低就往哪边跑，倒过来、横着拿都对，从低的那边洒出去；以前的水钉在屏幕底边（Steve 在真手机上发现的）。
- 决定：放稳那一刻的角度就是水平，画面和判定用同一个；多少度开始洒、洒多快没有动；感应不到动作的手机照样能玩，剩多少大家说。
- 待办（要 Steve 真手机）：水流得快慢、走路时晃得多不多；躺下认不认得出「放稳」；站起来那一下洒得快不快；掉到垫子上抓不抓得到。
- 要调的数：水在 `site/src/party/topoff/flow.ts` 的 `FALL` 和 `cup.ts` 的 `pull()`；洒在 `shared/topoff/rules.ts` 的 `dry` 和 `judge.ts` 的 `POUR`。
- 详细：`docs/briefs/topoff.md`。检查：`npx tsx tests/topoff.test.ts`，`node scripts/topoff_check.cjs`。
