# 平台 · 首页与上线 · 状态
- 现状：12-22 大升级（施工单在 Project 文档 claude/home-upgrade-2026-12.md）：小屏一屏放得下，弹层跟手，「谁来了」小圆桌（颜色和帽子跟着人走），玩完有「下一道」，返回键不再把人送出网站，iPhone 手感，首页跟着过节（帽子、雪）。
- 现状：更新不打断正在玩的人，没信号会说清楚，玩过的离线也能开（`scripts/keep.ts`、`sw.template.js`）；能放到手机桌面（`lib/install.ts`，图标 `scripts/art/icon.py`）；带走的图在微信里能长按（`lib/handOut.ts`，新游戏都用它）。
- 现状：跨年页 `/nye` 和春节页 `/cny` 重做（`src/season/`）。`og/nye.jpg` 写着年份，每年 12 月重画（`scripts/nye_og.mjs`）；`og/cny.jpg` 不用。
- 现状：页面出错自动报到后台「数据 · 出错」（`lib/oops.ts`、`worker/oops.ts`），不记是谁；复制一条发给对应的对话，`scripts/where.mjs` 找回源码第几行。
- 现状：分享的 `/g/<slug>` 第一眼就是整张卡片（出包时画进网页，`scripts/cards.ts`；和应用的是不是一样，`tests/visual/cards.spec.ts` 比着）。链接图、卡片三张图都是各游戏自己的 3D 画面，22 个游戏都换完了。每天 3:41 自动巡查线上（`scripts/patrol.mjs`），有问题开 issue 提到 Steve。
- 现状：12-23 起每页各有一个中文和英文的网址给搜索引擎（`/zh/…`、`/en/…`，`scripts/found.ts` 写标题、介绍和问答，`guide.ts` 画卡片底下那一段），原来的网址不变。
- 决定：不做「今晚菜单」，只做「下一道」（90 天里少加新功能）；不用 Pages Functions 拦静态文件；12-26 起首页只有一个「开局」，在底栏正中（两种玩法，一次问一句，见 docs/DESIGN.md）；首页第一次下载预算 112 KB（现在 110.8），加游戏加页面在 `screens.tsx`。
- 待办：各游戏自己的结束页也放上「下一道」（`games/NextUp.tsx`，由各游戏的对话接）；老 python 回归脚本的选择器过期。
- 待办：真 iPhone 锁屏回来的声音、微信里打开、点按钮的手感，没在真机上试过。
