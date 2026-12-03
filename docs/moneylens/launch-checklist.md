# 心里有数 · 放别人进来之前的清单（Phase 3）

2026-12-03。依据：要求文档第 9 节（Phase 2 出口、Phase 3 开门前）和第 5、8 节里开门前必须有的。
✅ 做好了 · 🔄 在做 · 👤 只有 Steve 能办 · 🔑 要 Steve 点头（钱、密钥、DNS、Cloudflare 或 GitHub 设置），点了头 Claude 来做。

## 一、Phase 2：先用你自己的真账单

| 项 | 状态 | 说明 |
|---|---|---|
| 三个月真账单，每家银行都对到分 | 👤 | 在 money.changle.ca 导入你每个月的账单；对不上的，把「账单试读」的摘要发来 |
| 恢复演练（在一个编出来的账号上，用 Cloudflare 的 30 天恢复） | 👤🔑 | 步骤在 `runbooks.md`。要一个测试账号和 Cloudflare 后台 |
| 删除演练（删掉测试账号，看心里有数清干净） | 👤 | 要第二个邮箱登录 changle.ca |
| 成本 | ✅ | `cost-sheet.md`，每月对一次 |
| 你签字 | 👤 | 上面几条做完 |

## 二、Phase 3 开门前（要求第 9 节）

| 项 | 状态 | 说明 |
|---|---|---|
| D3 运营方：个人还是公司、隐私负责人，文件里写真名 | 👤 | 问律师要不要成立公司、买保险 |
| 律师看条款、隐私说明、同意流程、附录 C | 👤 | 你说 Phase 3 前再找。一起问：删号以后同意记录留多久；条款加「关停到期全部删除」一句 |
| 隐私影响评估、安全评估 | ✅ | `privacy-impact-assessment.md`、`security-assessment.md` |
| 独立安全审查（SEC-15） | ✅ | Gemini 审（`reviews/sec15-independent-gemini.md`），改完、Sonnet 复看（#1193） |
| 审查的发现 1：认得的设备有自己的猜错次数 | ✅ | C35，Codex 写、Claude 审、Codex 复看 Claude 的改动（#1208） |
| 泄露演练 | 🔄👤 | 预案 `breach-runbook.md`；桌面演练初稿 `breach-tabletop-2026-12.md`，你走一遍、签名 |
| 名字（UX-8） | ✅ | `name-check.md`：加拿大、美国商标库都没有 MoneyLens；最近的是 SpendLens（加拿大在审，第 42 类） |

## 三、开门前还要有的

| 项 | 状态 | 说明 |
|---|---|---|
| `privacy@`、`security@` 两个邮箱（Cloudflare 邮件转发到你的邮箱） | ✅ | 12-03 设好，转到 jiangchangle0724@gmail.com；其他地址的信丢弃。`security.txt` 和中英文的漏洞报告说明也上线了（SEC-14） |
| 后台账号都用通行密钥（GitHub、Cloudflare、Resend、邮箱，SEC-8） | 👤 | 要你本人操作 |
| GitHub：密钥扫描、推送保护（SEC-7） | 👤 | 你点了头；Claude 的 GitHub 连接不许改仓库设置，Claude 应用里的浏览器又没登录 GitHub。你在那个浏览器里登录一次 GitHub，Claude 就能打开；或者你自己在仓库 Settings → Advanced Security 里打开两个开关 |
| GitHub：MoneyLens 路径必过检查、必须有人审、依赖更新 PR（SEC-9） | 先不开 | 「必须有人审」会挡住 AI 自己合并；必过检查要先让每个 PR 都跑一个检查，会影响别的对话 |
| 出错、猜错、到上限、请求量异常的告警（SEC-16） | ✅ | Cloudflare 的四个监控，异常时发信到你的邮箱 |
| 限速 | ✅ | 程序里本来就有（`TRADES`、`ASKS`）；免费版唯一的一条限速规则被 Cloudflare 的「泄露密码」规则占着，没动 |
| Cloudflare 往页面加的东西 | ✅ / 留着 | Web Analytics、Zaraz、邮件地址混淆、Rocket Loader 对 money.changle.ca 关了（配置规则）。防机器人和脚本监控免费版只能整个 changle.ca 一起关，留着：防机器人的脚本被 MoneyLens 的 CSP 挡住，脚本监控只把地址报给 Cloudflare |
| 第二个能关停的人（ADM-5） | 👤 | 关停的办法已做好（`server-shell.md`）；给谁、给 GitHub 还是 Cloudflare 的权限，你定 |
| 关停、清空、删号 | ✅ | 每周清扫（#1103）、清空发信（#1117）、提前 60 天通知再关（#1159） |
| 每天写入的上限（SEC-15 发现 2） | ✅ | #1193 |
| 依赖审计、Actions 钉版本（SEC-7） | ✅ | CI 里有 `npm audit` |

## 四、开门

👤 你决定放谁进来：`GATE` 改成名单（`wrangler.jsonc`），名单里放邀请的人（最多 25 个，住 BC、满 19 岁）。之后 60 天没有没解决的严重问题，才算过了 Phase 3。

Phase 4（公开）还要：请有资质的人或公司做独立审查（付费），另一处存一份每周快照（BAK-5），你签上线清单。
