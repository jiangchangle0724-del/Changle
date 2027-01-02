# 全站设计 · 状态

- 线上（12-21 起的大升级，计划在 Project 文档 claude/changle-roadmap-2026-12.md）：首页 3D 圆桌，底栏正中一个「开局」（两种玩法，一次问一句）；17 个游戏里面换新；每个游戏和工具左上角「⌂ 大厅」；联机桌上点游戏先看介绍再选定；/signin 和四个工具的门。安防细节在 Project 文档 claude/security-2026-12.md，不进公开仓库。 自动试玩 `site/scripts/autopilot/`（PR 贴 `autopilot` 标签就在 GitHub 上跑）；查出来的、他提的，都写在 docs/briefs/design.md 最后。
- 皮肤（`skinOf`，`site/src/shared/season.ts`）：圣诞 12 月 17 到 29 日，新年 12 月 30 日到 1 月 20 日，春节 1 月 21 日到元宵节（2027 年是 2 月 20 日），三套都在线上，到日子自己换。提前看：网址后面加 `?skin=newyear`、`?skin=cny`。看的和听的是一整套，电视、投屏的手机都算（`season-sound.spec.ts` 看着）。
- 底栏不再飘到中间（Steve 12-25：「彻查，不许再有」）：从主屏幕打开，主站和九个独立小应用的每一页都在自己的框里滚（`site/src/lib/ownScroll.ts`，小应用用 `lib/still.ts`）。`pinned.spec.ts` 查每一页；新加的小应用没装，`unstick.test.ts` 会挂。 扫码：两根手指放大的是镜头，有 1×、2×、4×（01-01）。
- 好友（Steve 12-25）：第三次自己打开网站时提醒注册；同桌点一下就加；按名字、好友码、邮箱、手机号找；温村好物能发到好友的私信（变成一张卡），两清的「成员」里点一下就把好友加进账本。写在 docs/briefs/accounts.md。
- 跨年（Steve 12-30）：`/nye` 重做，零点节目（朋友的短片放到零点、最后十秒一起倒数，然后 2027、干杯、大合唱、天灯、合影），写在 docs/briefs/eve.md。当晚短片没放成（大屏上没选），01-01 加了零点前半小时的提醒。有大屏时只有大屏出声，手机只震动（规矩在 docs/DESIGN.md「一桌只有一个喇叭」）。
- 后台「用户 / Members」（Steve 01-02）：所有注册的人一页列出来，点开一张卡，看得到全部资料、登录的手机、IP 和城市（留 90 天），能送 VIP、踢出、拉黑；隐私说明跟着改了。写在 docs/briefs/accounts.md。弹层开着时的提示以前被弹层盖住，现在在最上面（`ui/Toast.tsx`）。
- 决定：主线 A 霓虹夜宴，吉祥物骰子团子；B 剪纸灯笼是春节皮肤。不登录也能玩所有游戏；朋友的链接永远不拦。Steve 的号在哪一桌都能随时当主人；主人能让一个人禁言、能关掉弹幕或音效（01-01，写在 docs/briefs/rooms.md）。不花钱的先做，收钱和要花钱的等盈利（Steve 12-22）。
- 等 Steve：在 Claude 桌面应用里登录 Cloudflare 和 GitHub，剩下的免费安全开关才能点（清单在 claude/security-2026-12.md）。
- 先放着（要花钱）：仓库私有、手机认证（分支 claude/phone）、Cloudflare 付费版、首页推广位收费。接着做：题库分批下发（等仓库私有）、面容登录给所有人。
