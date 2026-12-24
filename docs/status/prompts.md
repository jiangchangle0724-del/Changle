# 我从来没有（prompts）现状

- 现状：v5（2026-12-22 上线，#1971、#2037、#2065、#2115）加全家版（#2187）。一屏玩到底：念卡、点脸、喝，滑一下就是下一张，甩错能退回。卡片是海报，每类一个颜色和 3D 玩具；桌边的人就是首页和大厅里的自己；加料卡、越玩越深、每 15 张颁一次称号；自己出题（联机匿名）；AI 出题（会员）；联机答案一张脸一张脸翻开；数手指、点名卡、大屏都在。发得出来的约 610 张。
- 全家版：手机开着全家模式就是它。五类新题约 360 张，不喝酒，做过的弯一根手指，五根先弯完的上台演小节目。联机跟主人的手机走，客人不用开。首页全家模式、`/games/family`、`/cny` 都能找到。
- 决定：盖章以后卡片留着，滑走才是下一张；分类里辣点上才出；AI 出题只给会员，旁边有免费的自己出题；新卡只接在列表最后，旧卡只收起（`off()`）不删；朋友写的题不发给家里人。
- 待办：联机匿名爆料、猜是谁。先看后台「数据」里再来一局的数字。
- 详细档案：`docs/briefs/prompts.md`。检查：`site/tests/engine.test.ts`（prompts 开头的）、`site/tests/ai-prompts.test.ts`、`site/scripts/net_test.py prompts`、`watch_test.py prompts`、`prompts_check.py`（量卡片、乱点、快甩，加 `family` 是全家版）；Safari 的引擎：`site/scripts/webkit.py`；真 iPhone 模拟器：PR 里写 `ios-look: prompts`，贴标签 `ios-look`。
