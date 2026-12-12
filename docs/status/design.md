# 全站设计 · 状态

- 现状：共用组件在 `site/src/ui/`，规则在 docs/DESIGN.md；详细历史在 docs/briefs/design.md。首页脚本预算 124 KB（现在 123.4）。
- 12-12 升级方案 Steve 批了（Claude 文档 https://claude.ai/artifact/CCS75JwUmfH9a2oywRavPh ，和随便那份合进 Project 的 claude/changle-roadmap-2026-12.md）。已做：两下开局（#1398 马上开始）、产品记录的 Codex 卡（grow-C1，Codex 额度 12-19 才恢复）、小红书 3 篇草稿（Claude 文档）。下一步：跨年页、3 个视觉方向样稿。
- 11-23 到 11-29：游戏顶栏中 | EN（#768）、首页 ♪ 开关（#796）、扫码入座（#804）、会员第 1、2 步（准绳 docs/membership.md，测试模式全程走通，测试会员已清）。更早的见 brief。
- 决定：电视画面跟手机共用组件一起换；电台按温哥华时间；主人请人离开不拉黑，后台踢人才拉黑；回座按名字或账号，不按 IP；扫码只认 changle.ca 的码。
- 等 Steve：Claude API 钥匙（确认套餐，建钥匙放进 Cloudflare，每月上限 20 美元）；要不要用一次 Codex 重置；挑吉祥物和视觉方向；新访客背景音乐要不要默认开；正式收钱（激活 Stripe 账户、商家名改 changle.ca、条款和退款说明、正式钥匙）。
- 待办：真 iPhone 上试：掉线回座、扫码入座、换语言、两台手机电台同拍、长按改字。改字还不管输入框提示、读屏文字、画布上的字和独立应用；6 个独立应用没有横屏和工具栏提示。
- 交出去的（见 brief 交给别的对话）：CI 装字体那步会卡住；藏在人群里竖着时「请横过来」盖住「回到这桌」；`local_check.py`、`live_check.py` 过期。
