# 真心话大冒险（truth）现状

- 现状：12-25 三件事（Steve 和朋友玩完说的）：被指到的人点不动，五种会卡住的情况都堵上了，再不行桌主 8 秒后能替 TA 点；卡片一翻开，电视上就看得到题（中英文都在，悄悄话要等硬币正面）；英文整个重写，589 张题和所有按钮、说明都用简单准确的话。那部手机当时到底怎么了，查不出来。
- 画面和操作是 12-22 重做的：单机、联机、大屏同一张桌子、同两张牌，玻璃瓶真的指着人，每人一只 3D 团子或自己的公仔，右滑做到了左滑认罚，题卡能存成图片。题：真心话大冒险 325 张加悄悄话 91 张，三档尺度；圣诞、跨年、过年另有 173 张应景的，到日子自己混进来。
- 决定：真心话蓝、大冒险黄、悄悄话紫，红色只给认罚；英文题中文说什么就说什么，最常见的词、短句子，同一件事永远同一个说法（写法在 `data/truthDare.ts` 开头）；题目是一整段字（Steve 能长按改）；这个游戏的代码不许用正则后行断言（旧 iPhone 打不开）；有人来有人走，单机这一转作废；应景题按日子来，没有开关。
- 待办：问 Steve 12-25 晚上玩得怎么样，后台「数据 · 出错」里有没有 `motion's frames had stopped`、`a table that never came to rest`；英文没请母语的人看过；真 iPhone 没试过；小红书跨年、过年两条在 Project 的 `claude/xiaohongshu-truth-2026-12.md`。
- 详细档案：`docs/briefs/truth.md`。检查：`site/scripts/truth_check.py`（single、seats、online、stuck、chairs、toys、screens、small、cards、feasts、pictures），电视 `watch_test.py truth`；真 iPhone（模拟器）`site/scripts/ios_touch/truth.mjs`。
