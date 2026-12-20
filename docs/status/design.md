# 全站设计 · 状态

- 现状：共用组件在 `site/src/ui/`，规则在 docs/DESIGN.md；历史在 docs/briefs/design.md。首页脚本 124.7 KB（预算 125）。
- 升级方案（12-12 批，Project 文档 claude/changle-roadmap-2026-12.md）。已上线：两下开局 #1398、免费规则（游戏和工具不限次，AI 每天 3 次，#1667）、小红书短地址 /hi #1668。
- 12-19 Codex 在做：grow-C1 产品记录、C2 跨年页、C3 全家模式。C4 首页瘦身卡写好了（#1670），等 ChatGPT 窗口空出来再交。
- 视觉方向三选一画布 https://claude.ai/artifact/7zJdQpfQ58VgPhRFVHmVJv ：A 霓虹夜宴（骰子团子）、B 剪纸灯笼（小饺子）、C 糖果玩具（小狸猫），等 Steve 挑。
- 决定：电视画面跟手机共用组件一起换；电台按温哥华时间；主人请人离开不拉黑，后台踢人才拉黑；回座按名字或账号，不按 IP；扫码只认 changle.ca 的码；不花钱的功能不计次。
- 等 Steve：挑视觉方向和吉祥物；Claude API 钥匙（确认套餐，建钥匙放进 Cloudflare，每月上限 20 美元）；新访客背景音乐默认开不开；正式收钱（激活 Stripe 账户、商家名、条款、正式钥匙）。
- 待办：审 C1 到 C4 的 PR、合并、线上核；C1 上线后告诉各工具对话 `track()` 和 `POST /api/ev`；挑了方向做新首页；C2 上线后照它做春节年夜饭页；真 iPhone 上试（掉线回座、扫码入座、换语言、电台同拍、长按改字）。
- 交出去的（见 brief 交给别的对话）：CI 装字体那步会卡住；藏在人群里竖着时「请横过来」盖住「回到这桌」；`local_check.py`、`live_check.py` 过期。
