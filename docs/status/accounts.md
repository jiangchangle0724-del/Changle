# 平台 · 账号与头像 · 状态

- 现状（12-22）：每个人一个公仔（/me/toy 换装，不登录也能先捏，登录后就是头像）；「我的」重做成公仔、好友、最近的局、玩具架；加好友靠名片二维码；注册只问名字。登录、聊天、后台、换邮箱、删号等 7 天照旧。历史在 docs/briefs/accounts.md。
- MoneyLens 要的六件都做了（docs/moneylens/accounts-requests.md），第 6 件 `Handoff.mailErase` 等它接。
- 决定：公仔只点图没有滑杆；照片、动漫还能选；手机号不再问（从来没用过）；退出、删号收在「我的 › 账号与安全」。
- 等 Steve：以前的写实小人（/me/figure，没有入口了）删不删。
- 待办：一晚的海报、聊天里的公仔贴纸、公仔进打碟和戏精的 3D 场子；玩过游戏送公仔东西（要 Steve 定）。隐私政策草稿要补删号等 7 天、公仔和不再收手机号，交给管法务的对话。
- 测试（都在 CI）：`toy`、`nights`、`hub`、`handoff`、`email-change`、`delete-wait`、`erase-mail`；两部手机走一遍：`npx tsx scripts/account_check.ts`。
