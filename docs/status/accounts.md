# 平台 · 账号与头像 · 状态

- 现状：账号、个人页、头像、好友聊天、战绩、后台、3D 小人都在线上，历史在 docs/briefs/accounts.md。
- MoneyLens 要的六件都做了（docs/moneylens/accounts-requests.md）：1 交接码、2 删号通知重试、3 换邮箱和「退出其他手机」、4 删号等 7 天、5 主站挡人告诉它（`accountHeld`，它已接上）、6 清空保险库发信（`Handoff.mailErase`，等它接）。
- 后台（12-02）：等着的删号和换邮箱能取消；最近 30 天换过的邮箱能改回去；今天代发几封。
- 决定：码兑换不管对错都作废；`exists` 问错就报错；管理员的邮箱不能在页面上换；发码时不说邮箱有没有人用；等着的删号被「退出其他手机」、换邮箱、踢、封都会取消，暂停时不删；清空保险库的信不放取消链接。
- 待办：根治 5 的代价先不做（会让在微信里要的码到 Safari 用不了，被拖的只有口令和恢复码都丢了的人），用的人多了再说。隐私政策草稿要补删号等 7 天，交给管法务的对话。
- 测试（都在 CI）：`tests/handoff.test.ts`、`email-change`、`delete-wait`、`erase-mail`、`hub.test.ts`（真的 hub 跑在 Node 的 SQLite 上）。
