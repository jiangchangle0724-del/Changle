# 到此一游 · 状态

- 现状：游戏在 `games/been-there/`，线上 changle.ca/trip（一部手机 `/trip/demo`，大屏 `/trip/tv/房间号`）。历史在 docs/briefs/trip.md，样子和动作的规则在 games/been-there/DESIGN.md。
- 画面（12-02 起照着育碧 Monopoly 的水平改，规则不变，只用免费素材）：木桌和房间、真的 3D 棋盘、骰子、牌堆、图钉、房子、夜里亮灯、金币过手、木柄章；大屏和手机是同一个房间。12-21 起手机上桌子铺满屏幕，一个按钮开局。
- 12-22（Steve：走慢一点、可爱的卡通人物、中间的地球突兀）：走棋慢了四成多（#2068）；六个软胶公仔换掉真人（#2121），改样子只动 `scripts/toys/cast.mjs`；中间换成迷你小岛，买下哪座城，它的地标就从岛上长出来（#2145，`world3d/isles.ts`）；大厅照片、链接图、战报、网站卡片（#2157）跟着换。都上线了。
- 决定：规则、圆棋盘留着；3D 只是画法；不抄 Monopoly 的角色和图案；手机和大屏上不放只有老玩家懂的字。
- 等 Steve：中间四种方案（A 迷你小岛、B 立体书、C 水晶球、D 卡通小星球）里我先做了 A，他可以换；没用的旧文件能不能删（`scripts/travelers/final` 的真人模型、`world3d/globe.ts` 和它的测试、网站 `art/v1/how/trip-roll`、`trip-build`、`trip-win` 三张旧图）；要不要关掉 Cloudflare 的网站预览构建（上线排队，不花钱）。
- 等真机：公仔和小岛上线后看 `npm run reports` 里新的 `3D …Hz` 行（之前 12-22：60 帧，走棋迟到 0.9%）；投到电视上玩一局；找 3 到 5 个没玩过的人不讲解地玩。
- 下一步候选：后台「数据」里把 trip 单独算（`site/worker/events.ts`，归那边的对话）；`changle.ca/trip?from=…` 不带斜杠会开到首页（`site/public/_redirects`，归管首页的对话）。
- 测试：`npm test`（310 条）、浏览器测试 CI 六路约 20 分钟；看新图上线没有别直接开它的地址（docs/ART.md）。
