# MoneyLens · 状态

- 现状：Phase 1。2026-11-27 上线 https://money.changle.ca （Worker `moneylens`，main 上 `tools/moneylens` 有改动就自动部署），闸门只对 Steve 开（`wrangler.jsonc`：`GATE: owner`）。D1′（12-03）：登录 changle.ca 就打开保险库，服务器保管钥匙。能做的：导入 CSV、OFX/QFX 和第一种 PDF 账单（对账、去重、转账配对）；流水（按字或金额搜、改分类、规则、商家名、拆分、手记、备注、账户改名和合并）；看板（花在哪、钱从哪来、定期扣的钱、前几个月）、月度小结、年度报告、预算、目标；每个数字都能点进背后的流水再分类（#1457、C48、C51、C52）；导出、隐私和数据、设备和记录、清空、关停（ADM-5）；演示 money.changle.ca/demo；中英文。
- 最近：12-12 到 12-13 做了 C46 到 C53、#1515、#1532。C53（#1538）：流水里任意一笔看「这家商家的每一笔」，「比平时多/少」的卡片点进那一类。每天做了什么在 `docs/briefs/moneylens.md` 的「现在」。
- 决定（Steve）：D1 加密保险库，12-03 改成 D1′（服务器保管钥匙，打得开但不看）；D2 应用在 money.changle.ca，介绍页 changle.ca/tools/finance；D4 BC、19 岁、邀请制、25 人；D5 外部 AI 默认关、用户自选；D6 留在免费版；不点名银行，谁的账单都能传（11-19）。D3 在 Phase 3 前定。
- 铁规矩：真实财务数据不进仓库、CI、截图、日志、AI 工具；功能挡在允许名单后面，Steve 开闸；登录、会话、加密、同步、权限的改动要有非作者的审查记录才合并。
- 文档：要求 `docs/moneylens.md`；`docs/moneylens/` 里有威胁模型、数据清单、安全评估（0.42）、隐私影响评估、泄露预案和演练、运维手册、成本表、名字核查、放人进来前的清单 `launch-checklist.md`；审查记录在 `docs/moneylens/reviews/` 和各个 PR。
- 别动：`tests/golden-format.test.ts`（存下来的一块密文和一把账号钥匙，不能重新生成；格式要改只能加新版本，老的照样读）。
- 下一步：深度检查和改进（`docs/moneylens/improvement-plan-2026-12.md`，Steve 12-13）：C54 第一次用少几步（上线）→ C55 花得最多的商家、要扣的钱（上线）→ C56 用量、来源、提意见、后台（Codex 在做，Claude 做非作者审查） → C57 选填问卷 → C58 匿名消费统计（可选同意、至少 20 人、卖之前律师看）；C49（#1494，拿掉「7 天后清空」，SEC-9 审过、可以合）12-20 起合并（Steve 12-13 确认过设备页没有「保险库要被清空了」，并 main、CI 绿了就合）；合并后把设备页最上面那块旧的「口令或恢复码输错的记录」挪到下面；Phase 3 前复核邮件额度。
- 等 Steve：`launch-checklist.md` 里要他办的（三个月真账单、恢复和删除演练、D3、律师、泄露演练签名、第二个能关停的人、后台设置）；GitHub 密钥扫描和推送保护开不开；用试读页面第 3 版把真 PDF 账单的「摘要」和「编出来的版本」发回来；AI 分类（D5，要花钱）。
- 交出去的：账号对话第 7 条（关停时发信，不急）和第 8 条（「清空了」的信写是哪台设备，C49 以后），见 `docs/moneylens/accounts-requests.md`；全站隐私政策和条款归首页对话（剩下的在 `docs/legal/site-data-inventory.md` 最后）。会员（Steve 11-26 定）：内测期间不计次，正式开放后导入一份账单前问 `MEMBER.use(uid, "moneylens")`（`docs/membership.md`）。
