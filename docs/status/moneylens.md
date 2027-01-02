# MoneyLens · 状态

- 现状：应用 https://money.changle.ca （Worker `moneylens`，main 上 `tools/moneylens` 有改动就自动部署），闸门只对 Steve 开（`wrangler.jsonc`：`GATE: owner`）；演示 money.changle.ca/demo 谁都能看，介绍页 changle.ca/tools/finance。登录 changle.ca 就打开保险库，钥匙服务器保管（D1′，12-03）。
- 能做的：导入（PDF 连扫描的、带密码的，CSV、Excel、OFX/QFX/QBO/QIF/ASO，照片和截图，网银页面上复制的，支付宝微信的截图和压缩包，邮箱和快捷指令发来的）；记一笔（说一句、拍小票）；首页一个月一朵花、流水、看板、小结、年度报告和报税用得上的、预算、目标、日历、旅行、问一问；朋友还的钱、退款、报销、信用卡还款日、取消了的订阅；规则和商家名、导出、隐私和数据、设备、清空、关停。中英文。
- 最近（Steve 1 月 1 日晚上说的，都上线了）：导入页一个框，发完邮件能刷新（#2880）；还信用卡不重复算，账单的「合计」不当成一笔（#2890）；第一次打开有人带着用，看演示的人也一样（#2901、#2909）；站长在主站按那张卡，直接打开应用（#2900）。每一批做了什么在档案 `docs/briefs/moneylens.md` 的「现在」。
- **等第二双眼睛才能合并**（SEC-9：要没写它的 AI 或人审，记在 `docs/moneylens/reviews/`；要问的话写在各自的 PR 里）：#1856 换页快三倍；#2722 邮箱收更多种文件；#2903 在主站登录着就直接进到账本，中间不再停；#2835 付款时手机自动记一笔（排在 #2722 后面，隐私说明到第 6 版，每个人再同意一次）。
- 决定（Steve）：D1 加密保险库，12-03 改成 D1′（服务器保管钥匙，打得开但不看）；D2 应用在 money.changle.ca，介绍页 changle.ca/tools/finance；D3 Steve Jiang 为运营方及隐私负责人，jiangchangle0724@gmail.com（12-13；成立公司再改）；D4 BC、19 岁、邀请制、25 人；D5 外部 AI 默认关、用户自选；D6 留在免费版；不点名银行，谁的账单都能传（11-19）。先不请律师，由 Claude 做法律审阅（12-13，不是律师意见）。
- 铁规矩：真实财务数据不进仓库、CI、截图、日志、AI 工具；功能挡在允许名单后面，Steve 开闸；登录、会话、加密、同步、权限的改动要有非作者的审查记录才合并。别动 `tests/golden-format.test.ts`（存下来的一块密文和一把账号钥匙，不能重新生成；格式要改只能加新版本，老的照样读）。
- 怎么查：`npm test`；`npm run build` 以后 `node scripts/build-app.mjs --budget`；整个应用走一遍 `TZ=UTC npx tsx scripts/check-app.ts`（二十多分钟）；iPhone：PR 贴 `ios-moneylens`（每一页拍下来）或 `ios-moneylens-hand`（真手指、真键盘，正文写 `ios-moneylens: tour app` 只跑那几段）。
- 等 Steve：用真账单走三个月；12-20 那份银行 PDF 再点一次（#1813）；`launch-checklist.md` 里要他办的（恢复和删除演练、泄露演练签名、第二个能关停的人、后台账号改用通行密钥、GitHub 密钥扫描、以后的公司和保险）；#2722 上线后在自己的 iPhone 上做一个快捷指令，把 iCloud 链接发来（苹果只认这样来的，成品才能放给大家装）；AI 分类（D5，要花钱）；WorkBuddy 的钥匙 401。
- 下一步：四件审完上线；请 3 到 5 个人试；应用出错时自己说一声（隐私说明里要加一句，先问 Steve）；Phase 3 前复核邮件额度。
- 交出去的：账号对话第 7 条（关停时发信，不急）和第 8 条（「清空了」的信写是哪台设备，C49 以后），见 `docs/moneylens/accounts-requests.md`；全站隐私政策和条款归首页对话（剩下的在 `docs/legal/site-data-inventory.md` 最后）。会员（Steve 11-26 定）：内测期间不计次，正式开放后导入一份账单前问 `MEMBER.use(uid, "moneylens")`（`docs/membership.md`）。
- 文档：要求 `docs/moneylens.md`；`docs/moneylens/` 里有威胁模型、数据清单、安全评估（版本写在它的第一段）、隐私影响评估、泄露预案和演练、运维手册、成本表、名字核查、放人进来前的清单 `launch-checklist.md`、审查记录 `reviews/`。
