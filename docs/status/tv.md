# 平台 · 大屏 · 状态

- 现状：changle.ca/tv。12-22 大升级：整块屏幕是一间高处的夜景包厢（窗外是温哥华），中间是手机上那张转桌，每人一个 3D 团子；转到哪个游戏，霓虹招牌和整间屋子就换成它的颜色。窗外是温哥华此刻的天色和天气（`daylight.ts`、`weather.ts`；`?sky=dusk-rain` 随便看）。游戏里包厢虚焦留在后面。
- 决定：一间屋子从头到尾都在（`site/src/tv/Room.tsx`），颜色只跟着当前游戏走；挪桌子就要重画图（`site/scripts/art/tv.py`）。一局里舞台长成屏幕的形状（`stageOf.ts`），MacBook、iPad 上也没有黑边。
- 决定：第一下点击（或遥控器 OK）就是全屏加声音；F 全屏，M 静音；不动鼠标按钮和箭头都藏起来。
- 决定：惩罚盖章 2.5 秒，然后缩成左下角的小票，喝了打勾；右下角只写网址和桌号；谁在手机上点「叫人」，大屏自己亮出大二维码，人坐下了说一声（`corner.tsx`、`coming.ts`）。
- 决定：大屏上的人自动是 3D 团子（`Figure`、`SeatFace`），新画面不用自己画。投屏的手机从大厅到游戏都是大屏的样子。
- 待办：在真电视上看一遍（AirPlay、亮度、流畅、遥控器）；每条在 docs/briefs/tv.md「还剩什么」。
- 等 Steve 挑：手机的游戏画面也用 3D 的人。（扫一下把整桌搬到电视：房间对话做的，#2025。）
- 检查：`npx tsx tests/tv-room.test.ts`、`scripts/tv_test.py`、`scripts/watch_test.py`。
