# 全站设计 · 状态

- 现状：共用组件在 `site/src/ui/`，规则在 docs/DESIGN.md；历史在 docs/briefs/design.md。首页脚本 123.5 KB（预算 125）。
- 升级方案（12-12 批，Project 文档 claude/changle-roadmap-2026-12.md）。已上线：两下开局 #1398、免费规则（游戏和工具不限次，AI 每天 3 次，#1667）、小红书短地址 /hi #1668、产品记录 #1681（后台「数据」）、跨年页 /nye 和 /nye/tv #1680。
- 全家模式上线 #1682。Codex 在做（ChatGPT 应用，项目 new-chat-8，它会停下来等批准，要去看）：C4 首页瘦身、C5 搜索合集页、C6 AI 主持人（真心话大冒险，没钥匙就不出现）。C4 和 C5 都动 App.tsx、router.ts，先合一个再看另一个。
- 视觉方向（12-19 Steve 让我挑）：A 霓虹夜宴做主线，吉祥物骰子团子；B 剪纸灯笼做春节皮肤；C 不用。画布 https://claude.ai/artifact/7zJdQpfQ58VgPhRFVHmVJv 。新首页按 A 做，等 C4 合并后写卡。
- 决定：电视画面跟手机共用组件一起换；电台按温哥华时间；主人请人离开不拉黑，后台踢人才拉黑；回座按名字或账号，不按 IP；扫码只认 changle.ca 的码；不花钱的功能不计次。
- 等 Steve：12-19 同意给 API 钥匙，要他在电脑前登录 Claude 后台（内置浏览器没登录），我建钥匙、设每月 20 美元上限，他在 Cloudflare `changle-rooms` 的 Secret `ANTHROPIC_API_KEY` 里自己粘贴；钥匙进去后把 `AI_LIVE` 改成 true；新访客背景音乐默认开不开；正式收钱（激活 Stripe 账户、商家名、条款、正式钥匙）。
- 待办：审 C3、C4、C5 的 PR、合并、线上核；挑了方向做新首页；C2 上线后照它做春节年夜饭页；真 iPhone 上试（掉线回座、扫码入座、换语言、电台同拍、长按改字）。
- 交出去的（见 brief 交给别的对话）：CI 装字体那步会卡住；藏在人群里竖着时「请横过来」盖住「回到这桌」；`local_check.py`、`live_check.py` 过期。
