# 真心话大冒险（truth）现状

- 现状：12-31 加了「串场」：抽到《江南 Style》这样的大冒险，一起跳的老师当场上来教两招、跳一段，再回到这张卡接着玩（25 支舞，还有木头人蹦迪、憋住别笑、顶住了；有电视就在电视上放）；「这局怎么玩」里能随时「全桌来一段」。12-25 晚上 Steve 和朋友玩着提了五件事，也都上线了：尺度挪到桌子上面三个大按钮；特辣又加 400 张更狠的；每个座位写着被抽中几次，桌主有「结束」，点了每块屏一起放结算动画（开瓶、大家漂在酒里、追光发称号），最后是记分板，能接着玩、再来一局、换个游戏；世界各地的玩法 160 张、73 个国家（加上串场现在一共 1205 张），像航空信，贴着国旗邮票，三张里有一张；联机也记住每部手机见过的题，下一局先出全桌没见过的。12-26 Steve 说「里面放不了任何音效」：电视没人点过时闹一闹整桌没声，12-30 改成从手机出。
- 画面和操作是 12-22 重做的：单机、联机、大屏同一张桌子、同两张牌，玻璃瓶真的指着人，每人一只 3D 团子或自己的公仔，右滑做到了左滑认罚，题卡能存成图片。圣诞、跨年、过年另有 173 张应景的，到日子自己混进来。
- 决定：真心话蓝、大冒险黄、悄悄话紫，红色只给认罚；特辣现在的线写在 `data/truthDare.ts` 开头；英文题中文说什么就说什么，最常见的词、短句子；加题只接在最后，题号不许动；世界各地的题先查出处再写（`docs/truth-world.md`）；这个游戏的代码不许用正则后行断言（旧 iPhone 打不开）；应景题按日子来，没有开关。
- 待办：后台「数据 · 出错」里有没有 `motion's frames had stopped`、`a table that never came to rest`；英文没请母语的人看过；真 iPhone 没试过，串场也没在真电视、真的 YouTube 上放过；小红书跨年、过年两条在 Project 的 `claude/xiaohongshu-truth-2026-12.md`。
- 详细档案：`docs/briefs/truth.md`。检查：`site/scripts/truth_check.py`（single、seats、online、ending、stuck、chairs、toys、screens、small、cards、world、guests、feasts、pictures），电视 `watch_test.py truth`；真 iPhone（模拟器）`site/scripts/ios_touch/truth.mjs`。
