# 工具 · 玩什么 · 状态

- 现状：changle.ca/go，每天 06:00 起抓 35 个来源（Luma、三个图书馆、UBC、SFU、两校球队、Capilano、Langara、Douglas、VCC、Meetup、Showpass、Eventbrite、Ticketmaster、Roundhouse、The Dance Centre、Evergreen、高贵林市、MOSAIC、ISSofBC、中侨互助会、Harbour、PNE、Fortune Sound、Celebrities、温哥华市政剧院（Orpheum 等四个剧场）、VIFF Centre，和 AI 读文字的北岸、新西敏、兰里、列治文旅游局、卡皮拉诺吊桥公园、温哥华歌剧院），读完就发布（最晚 07:40），12 月 2 日 858 个活动；10 个分类，12 月 3 日加了求职就业和演唱会，演出音乐改叫舞台演出，夜生活派对改叫电音夜店。页面有搜索（中英互通）、每天的天气、本周末、同名活动合成一张卡、「想去」（存在手机上，复制清单发微信，发成一页链接 /go/s/…，一次加到手机日历）、记住上次的筛选、英文页的一句话介绍、分享一个活动（单独一页 /go/e/<短码>，能加到日历）、地图（?view=map，底部按钮切换，能定位）、每周精选图（/go/weekly，给微信和小红书）、能装到手机桌面、没网也能看打开过的页面，两个来源的同一活动只显示一条。网友在 /go/submit 投稿，/go/admin 同意。每天 02:23 GitHub 检查前一天；图书馆接力晚上（UTC 01:00）也交第二天的页。
- 决定：求职就业按名字和来源标签定，机构只给某些人办的也收、介绍里写清楚面向谁，LinkedIn 不接（禁止程序读）（Steve 12 月 2 日要职业活动）；只在文字里写日期的来源让 AI 读，直接上清单（Steve 12 月 1 日）；Eventbrite 按场地读；同一活动多个来源只显示一条，保留主办方自己的，AI 读的排最后；只收大家都能去的；Meetup 只读群组的公开日历；天气用 Open-Meteo（页脚写出处）。
- 待办：12 月 4 日早上看新来源（Harbour、PNE、两家夜店、市政剧院、VIFF）、演唱会、舞台演出、电音夜店各有多少、市政剧院的场次和 Ticketmaster 合上没有；深度优化接下来的：读好的清单留在内存里（12 月 3 日已加：每个来源的数量异常、发布前挡下套票季票）；地点坐标每小时补 16 个（/go/api/status 的 places）；Lonsdale Quay 过几天再试；Fever 要 Steve 发邮件。
- 详细记录：docs/briefs/events.md。
