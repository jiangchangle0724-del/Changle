# 游戏 · 抓紧了 · 状态

- 现状：changle.ca/hang-on，48 关闯关、9 关多人、6 关大团队、4 个节日关（大厅「🎉 节日」），电视局和手机局。原版对照的 14 样（#794 到 #822）、C18 六关长关（#912）都上线了。
- 现状（2.0，Steve 11-27「最难的关一点也不难、多人要真配合」）：计划在 docs/hang-on-2.0/（research.md、design.md），Steve 11-28 同意：24 个 v2 新关做新「困难」，老困难挪「中等」。上线了 C20 大厅二维码不被挡（#915）、C21 v2 新物理（人链、手酸，#921）、C23 手机手柄不挡人（#923）。
- 在做（12-12）：试手感 4 关全上线（kitchen-212、snow-215、table-201、van-205）。剩下 20 关的卡 13:23 起交给 Codex 四个对话同时做：C27 在「Implement Hang-On C25 pilot」，C28「Add four Hang-On team levels」，C29「Implement ho-C29 team levels」，C30「Implement Hang-On v2 mechanics」（分支 codex/ho-c27-solo、ho-c28-team、ho-c29-team、ho-c30-v2-mechanics）；中途 Codex 额度用完，15:14 恢复后让它们接着做。C30 合并后发 C31（DeepSeek 12-12 看过，改成喷嚏要连着人、反重力只在区里翻）；两张机关卡合并后再出那 9 关的关卡卡，最后重排难度。
- 现状（12-05 #1338）：手机局房主回大厅，别的手机也出大厅菜单（谁按开始都行），不再停在画面上「等房主开始」。房主直接关掉网页的话，别的手机等 30 秒（怕他只是断网）再显示「这局结束了」，没改。
- 决定：手绕到台子边下面拉不回来时，按住那只手的键 1 秒、或摇杆推到头 2 秒自己摆回来（C24 #950）；出生就动不了的 table-06、table-13、van-10 不进单人（`node scripts/stuck-scan.mjs` 每关每种人数扫）。v2 新物理只给写了 `"v2": true` 的关；胳膊绕住只在玩家使劲时管（光挂着等人不动它，回放里有挂好几秒的）；动不了的关不挪台子，按规矩剔出单人。
- 派活：Steve 12-12：Codex、DeepSeek、WorkBuddy、豆包都多用，别的 AI 先问他，Antigravity 不到万不得已不用（额度老不够）。代码和关卡先给 Codex，第二意见给 DeepSeek（DeepSeek Harness 应用）。Codex 在 Steve 电脑的 Codex 应用发（新对话选「不在项目里」、This computer、Approve for me；同一块的活接着用同一个对话，它记得前面的事）。剪贴板没授权时粘贴会贴出别人的字，先看清再发；窗口右上角别点到关闭。审它们的 PR 先看 compare 只有卡上的文件。
- 待办（要 Steve）：玩一下试手感 4 关，说手感对不对（剩下 20 关照它们做）；真机上试 C24（手挂住时按住那只手或者推到头）；截图 6 那关（多人 multi-04）物理上两个人都爬得动，再遇到动不了告诉是哪关、另一个人动不动（可能是手机连接）。
- 详细历史在 docs/briefs/hang-on.md。
