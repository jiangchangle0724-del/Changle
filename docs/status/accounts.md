# 平台 · 账号与头像 · 状态

- 现状：账号、个人页、头像、好友聊天、战绩、后台、3D 小人都在线上，历史在 docs/briefs/accounts.md。MoneyLens 要的（docs/moneylens/accounts-requests.md）：
  - 1 交接码、2 删号通知重试（#690，11-20）；3 换邮箱和「退出其他手机」（#704，11-21）；`MONEY` 绑定 11-27 加上。
  - 4 删号等 7 天（11-29）：用过 MoneyLens 的账号删号先等 7 天，每部登录着的手机在「我的」顶上和首页头像上看得到，能取消；邮箱马上收到带取消链接的信；7 天到了才真删，再通知 MoneyLens。其他账号照旧马上删。
- 决定：码兑换不管对错都作废；`exists` 问错就报错；用过 MoneyLens 的账号删号或换邮箱，MONEY 没绑也记下；管理员的邮箱不能在页面上换；发码时不说邮箱有没有人用；等着的删号，发起它的手机被「退出其他手机」或换邮箱退出、被踢、被封都会取消，暂停时不删、重开后至少再等一天。
  - 5 主站挡人时告诉 MoneyLens（11-30）：验证码、交接码用完，手机被别的手机退出，换邮箱，被踢或封，都经 `accountHeld(id, until)` 告诉它，重试到送到；MoneyLens 那边要加这个方法才接通。
  - 6 清空保险库发信（12-02）：`Handoff.mailErase` 给账号邮箱和最近 30 天的旧邮箱发中英文的信，没有取消链接；MoneyLens 已经接上 5，6 等它接。
- 待办：根治 5 的代价（让不认识的人用不光一个邮箱的验证码，比如按要码的人另算），不急。隐私政策草稿（docs/legal）要补一句删号等 7 天，交给管法务的对话。以后可加：后台看换邮箱记录、帮人改回去。
- 测试（都在 CI）：`tests/handoff.test.ts`、`tests/email-change.test.ts`、`tests/delete-wait.test.ts`、`tests/hub.test.ts`（真的 hub 跑在 Node 的 SQLite 上，替身运行时在 `tests/support/`）。
