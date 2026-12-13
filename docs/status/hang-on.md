# 游戏 · 抓紧了 · 状态

- 现状：changle.ca/hang-on，48 关闯关、9 关多人、6 关大团队、4 个节日关（大厅「🎉 节日」），电视局和手机局。原版对照的 14 样（#794 到 #822）、C18 六关长关（#912）都上线了。
- 现状（2.0，Steve 11-27「最难的关一点也不难、多人要真配合」）：计划在 docs/hang-on-2.0/（research.md、design.md），Steve 11-28 同意：24 个 v2 新关做新「困难」，老困难挪「中等」。上线了 C20 大厅二维码不被挡（#915）、C21 v2 新物理（人链、手酸，#921）、C23 手机手柄不挡人（#923）。
- 在做（12-12 晚）：第一批新机关 C30（雾和钟、隐形台子和面粉、烤网、抖手的海鸥）#1431 合并上线，只在开发页（play.html?mechanic=fog|flour|grill|gull），等关卡用。Codex 在做 C27（「Implement Hang-On C25 pilot」，单人 4 关，差最后验收）、C28、C29、C32（「Add four team v2 hard levels」）；Steve 17:07 换了 ChatGPT Pro，额度回来后都接着做了。C31（第二批机关）给 WorkBuddy：它那边没有 gh、git 也没登录，所以匿名克隆、做完把补丁写到 C:\Users\OWNER\Downloads\ho-c31.patch（截图在 ho-c31-shots），我从 Downloads 取（device_stage_files）、git am、推分支、开 PR。C31 合并后写 C33（kitchen-209、house-218、space-221、space-223、space-224）。
- 现状（12-05 #1338）：手机局房主回大厅，别的手机也出大厅菜单（谁按开始都行），不再停在画面上「等房主开始」。房主直接关掉网页的话，别的手机等 30 秒（怕他只是断网）再显示「这局结束了」，没改。
- 决定：手绕到台子边下面拉不回来时，按住那只手的键 1 秒、或摇杆推到头 2 秒自己摆回来（C24 #950）；出生就动不了的 table-06、table-13、van-10 不进单人（`node scripts/stuck-scan.mjs` 每关每种人数扫）。v2 新物理只给写了 `"v2": true` 的关；胳膊绕住只在玩家使劲时管（光挂着等人不动它，回放里有挂好几秒的）；动不了的关不挪台子，按规矩剔出单人。
- 派活：Steve 12-12：Codex、DeepSeek、WorkBuddy、豆包都多用，别的 AI 先问他，Antigravity 不到万不得已不用（额度老不够）。代码和关卡先给 Codex，第二意见给 DeepSeek（DeepSeek Harness 应用）。Codex 在 Steve 电脑的 Codex 应用发（新对话选「不在项目里」、This computer、Approve for me；同一块的活接着用同一个对话，它记得前面的事）。剪贴板没授权时粘贴会贴出别人的字，先看清再发；窗口右上角别点到关闭。审它们的 PR 先看 compare 只有卡上的文件。
- 待办（要 Steve）：玩一下试手感 4 关，说手感对不对（剩下 20 关照它们做）；真机上试 C24（手挂住时按住那只手或者推到头）；截图 6 那关（多人 multi-04）物理上两个人都爬得动，再遇到动不了告诉是哪关、另一个人动不动（可能是手机连接）。
- 详细历史在 docs/briefs/hang-on.md。
