# 游戏 · 最佳称号 · 状态

- 现状：2026-12-22 改版「颁奖夜」：一个 3D 小剧场，单机、联机、大屏同一套（代码在 `site/src/party/superlatives/`，舞台零件在 `night/`）。历史和细节在 docs/briefs/superlatives.md。
- 三种玩法：一起指（单机默认，数到三）、悄悄投（单机手机只传一圈；联机各投各的）、偷偷问。默认 5 个奖。
- 人人戴着帽子上台：联机是桌边戴的那顶，单机是首页那一排里他自己的。手机多小、人多少，台上的人都画得下（`night/room.ts`）。
- 题库 7 个、232 个称号。年终盘点 12-15 到 1-10 默认开，一个隔一个出，海报写「年度颁奖夜」；过了 2-20 自己收起来。
- iPhone 也有手感（`lib/tick.tsx`）：点人、点按钮、拉信封、扔东西。真机没试过。
- 招牌动作：手指把得奖卡从信封里拉出来。联机每轮换一个人开奖，别人的手机和大屏跟着他的手指动；名字先只有他看得到，他念出来，2.2 秒后全场才看到。
- 决定：印章不自己落，主人（单机是大家）按「XX 喝一口」才落，联机 9 秒没人按就自己落；每个人最后都有一个称号；全家模式没有喝酒的题和 18+ 题库。
- 测试：`site/tests/engine.test.ts`（superlatives 各段）、`scripts/party_test.py superlatives`、`scripts/watch_test.py zh superlatives`、`scripts/watch_players_check.py superlatives`。
- 待办（等 Steve 挑）：主持人念称号的真人声（用林波舞那套 MiniMax 录，花他的余额）；AI 按这桌人出称号（只给会员，走现有的 AI 路由和每月上限）。
