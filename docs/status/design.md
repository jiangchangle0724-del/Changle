# 全站设计 · 状态

- 现状：共用组件在 `site/src/ui/`，规则在 docs/DESIGN.md；历史在 docs/briefs/design.md。首页脚本 114.5 KB（预算 115）。
- 升级方案（12-12 批，Project 文档 claude/changle-roadmap-2026-12.md）。已上线：两下开局 #1398、免费规则（游戏和工具不限次，AI 每天 3 次，#1667）、小红书短地址 /hi #1668、产品记录 #1681（后台「数据」）、跨年页 /nye 和 /nye/tv #1680、全家模式 #1682、首页瘦身 #1697、搜索合集页 /games/<id> #1694、AI 主持人 #1698（没钥匙不出现）、新首页转盘 #1726、战报卡 #1724。
- Codex 的 C1 到 C8 都合并了。下一步：钥匙进去后把 AI 打开（`AI_LIVE`）并给战报卡加一句 AI 的话；春节年夜饭页照 /nye 做，用 B 剪纸灯笼皮肤；规则做成 3 格动图。
- 视觉方向（12-19 Steve 让我挑）：A 霓虹夜宴做主线，吉祥物骰子团子；B 剪纸灯笼做春节皮肤；C 不用。画布 https://claude.ai/artifact/7zJdQpfQ58VgPhRFVHmVJv 。
- 决定：电视画面跟手机共用组件一起换；电台按温哥华时间；主人请人离开不拉黑，后台踢人才拉黑；回座按名字或账号，不按 IP；扫码只认 changle.ca 的码；不花钱的功能不计次。
- 等 Steve：12-19 同意给 API 钥匙，要他在电脑前登录 Claude 后台（内置浏览器没登录），我建钥匙、设每月 20 美元上限，他在 Cloudflare `changle-rooms` 的 Secret `ANTHROPIC_API_KEY` 里自己粘贴；钥匙进去后把 `src/shared/member.ts` 的 `AI_LIVE` 改成 true，再在线上试一次 AI 出题；新访客背景音乐默认开不开；正式收钱（激活 Stripe 账户、商家名、条款、正式钥匙）。
- 待办：春节年夜饭页和 B 皮肤的卡；AI 战报那一句；规则 3 格动图；真 iPhone 上试（掉线回座、扫码入座、换语言、电台同拍、长按改字）。
- 交出去的（见 brief 交给别的对话）：CI 装字体那步会卡住；藏在人群里竖着时「请横过来」盖住「回到这桌」；`local_check.py`、`live_check.py` 过期。
