# 工具 · 玩什么 · 状态

- 现状：changle.ca/go，每天 06:00 起抓 35 个来源（Luma、三个图书馆、UBC、SFU、两校球队、Capilano、Langara、Douglas、VCC、Meetup、Showpass、Eventbrite、Ticketmaster、Roundhouse、The Dance Centre、Evergreen、高贵林市、MOSAIC、ISSofBC、中侨互助会、Harbour、PNE、Fortune Sound、Celebrities、温哥华市政剧院（Orpheum 等四个剧场）、VIFF Centre，和 AI 读文字的北岸、新西敏、兰里、列治文旅游局、卡皮拉诺吊桥公园、温哥华歌剧院），读完就发布（07:21 左右，最晚 07:40），两周 700 到 900 个活动（12 月 4 日 916 个，12 月 11 日 735 个：往圣诞走，图书馆和大学的活动少了）；10 个分类。页面有搜索（中英互通）、每天的天气、本周末、同名活动合成一张卡、「想去」（存在手机上，复制清单发微信，发成一页链接 /go/s/…，一次加到手机日历）、记住上次的筛选、英文页的一句话介绍、分享一个活动（单独一页 /go/e/<短码>，能加到日历）、地图（?view=map，能定位）、每周精选图（/go/weekly）、能装到手机桌面、没网也能看打开过的页面，两个来源的同一活动只显示一条。网友在 /go/submit 投稿，/go/admin 同意。GitHub 每天检查前一天那一轮；图书馆接力晚上也交第二天的页。
- 12 月 10 日全面升级（Steve：「完整的优化和系统的升级」）：图片向来源要小图（Showpass 每张从 1.4 MB 到几十 KB），小图不来退回原图；页面和 API 在 Cloudflare 边缘存 5 分钟；搜索省了三遍比对；每个回答带安全响应头和内容安全策略；没分类的活动按名字补分类；每日检查不再把「网页没变」当成读到 0 个；工具链升到 wrangler 4.172、vitest 5.1、TypeScript 7；每小时的数据库读行数不再随历史涨。
- 决定：求职就业按名字和来源标签定，LinkedIn 不接；只在文字里写日期的来源让 AI 读，直接上清单；Eventbrite 按场地读；同一活动多个来源只显示一条，保留主办方自己的，AI 读的和只有日期的排最后；只收大家都能去的（公司内部的派对不收）；Meetup 只读群组的公开日历；天气用 Open-Meteo；页面要从别的网站加载新东西先改内容安全策略（`src/safety.ts`）；每小时或每一步都跑的数据库查询，合并前先量读多少行（`tests/rows.test.ts`）。
- 12 月 12 日：没有小图的图片（图书馆、旅游局、PNE）走 `/go/pic`，由 Cloudflare 缩成 800 宽（免费版每月 5000 张，不收费）：清单上 151 张从 50 MB 降到 6 MB，今天首页整页的图 4 MB（不缩要 18 MB）；`changle.ca/go` 跳到 `/go/`，微信转发不再打开网站首页；9 个常用地方补了坐标；首页和本周末（中英）可以被搜索引擎收录（有 `/go/sitemap.xml`，Codex 做的 C13）；精选图二维码带 `?from=qr`。
- 待办（等 Steve 定）：旧活动和日志要不要定期清（不急，够两三年）。
- 待办（这边）：`compatibility_date` 升到 2026-11-17 以后要单独试；Lonsdale Quay 过几天再试；Fever 要 Steve 发邮件。交给网站：手打的 `changle.ca/go?…` 还落到网站首页；`robots.txt` 加 `Sitemap:` 一行（见简报）。
- 详细记录：docs/briefs/events.md。
