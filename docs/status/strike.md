# 游戏 · 趁热打铁（strike）· 状态

- 现状：线上 changle.ca/g/strike-while-hot（2026-12-31）。一部手机一个人或两个人；一人一部最多 8 对 8，大屏看整张桌子；五种玩法，中英播报。
- 决定：每部手机自己算整张桌子，手机之间直接连，连不上的走服务器；一部手机负责转手势，它走了马上换一部。
- 决定：只借玩法，名字和样子都是自己的；播报用一号老师傅，还没让 Steve 挑过。
- 试过：线上走了一遍（一部手机、三部手机加大屏）；苹果模拟器打完一整局，每秒 55 帧，有声音。
- 待办（要 Steve 真手机）：同一个 Wi-Fi 是不是都直接连上；安卓顺不顺；播报好不好听；倾斜瞄准好不好用。
- 改规则、物理或消息时：`shared/strike/wire.ts` 的 `WIRE_VERSION` 加一。
- 详细：`docs/briefs/strike.md`。检查：`npx tsx tests/strike.test.ts`，`node scripts/strike_check.cjs`。
