# 平台 · 账号与头像 · 状态

- 现状（12-22）：每个人一个公仔（/me/toy 换装，不登录也能先捏，登录后就是头像，各游戏的台上也是它）；「我的」重做成公仔、好友、最近的局、玩具架；名片扫码加好友；一晚的合照；聊天里发自己公仔的贴纸；联机的桌边和联机游戏里坐着的也是自己的公仔，喊「干杯」会举杯；桌上点一下好友就能叫来（开着网站的会弹出来）。12-26 起：桌上点一个人就能加好友，好友页能按名字、好友码、邮箱、手机号找（不说这个地址有没有账号），私信里发本站的网址是一张卡。后台分成五页，最上面列「等你处理」的。登录（/signin，Google 排第一，邮箱验证码第二）、注册（12-21 Steve 定：昵称、年龄、性别、生日选填，生日月送会员）、/privacy 和 /terms、后台的锁（通行密钥）和「进门先登录」是「全站设计」做的。历史在 docs/briefs/accounts.md。
- MoneyLens 要的六件都做了（docs/moneylens/accounts-requests.md），第 6 件 `Handoff.mailErase` 等它接。
- 决定：公仔只点图没有滑杆，全部免费；AI 画动漫头像只给会员（一个月最多 20 张）；照片还能选；退出、删号收在「我的 › 账号与安全」。
- 等 Steve：以前的写实小人（/me/figure，没有入口了）删不删；玩过游戏送不送公仔东西。
- 待办：公仔进打碟、一起跳、戏精的 3D 场子；国王、卧底、便利贴、流氓十三张、木头人里画的人也换成公仔；战报页直接给合照；推送（要一对 VAPID 钥匙，等 Steve 点头）。
- 测试（都在 CI）：`toy`、`nights`、`hub`、`handoff`、`email-change`、`delete-wait`、`erase-mail`；两部手机走一遍：`npx tsx scripts/account_check.ts`；桌边和领奖台：`python3 scripts/stage_check.py`；后台：`python3 scripts/admin_check.py`。
