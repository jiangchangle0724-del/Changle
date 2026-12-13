# MoneyLens 要「平台 · 账号与头像」做的三件事

写于 2026-11-18，来自「工具 · MoneyLens」。由 Steve 转给账号对话。编号指 [`docs/moneylens.md`](../moneylens.md) 里的要求。这三件都在 `site/worker/`，是你们的地盘，MoneyLens 不动。

背景：MoneyLens 的应用在自己的子域名 money.changle.ca（Steve 2026-11-18 定的）。主站的会话在 `localStorage` 里、五年有效，不能拿到那边用（ARCH-3：主站的 token 永远不发到 MoneyLens 的域名）。所以它不能像两清、跟一单那样带着 `Authorization: Bearer` 去问 `/api/me`。

## 1. 交接码（ARCH-3，测试 T-3）——最要紧，没有它谁都登录不了

**a. 主站发码**：`POST /api/handoff`，带主站会话（`Authorization: Bearer …`），body `{ "aud": "moneylens", "nonce": "…" }`。

- 回 `{ "code": "…" }`：256 位随机数（base64url），60 秒有效，只能用一次，绑定 `aud`。
- 库里只存它的 SHA-256，连同 `user_id`、`aud`、`nonce`、`expires`。
- `nonce` 是 MoneyLens 给的一串字符（`^[A-Za-z0-9_-]{20,64}$`），你们原样存、兑换时原样还。它的用处：MoneyLens 先在自己的域名下给这个浏览器种一个只有它能种的 Cookie，兑换时对一下，对不上就拒绝。这样别人没法把「他自己账号的码」塞给受害者的浏览器，让受害者登进别人的账号（登录 CSRF）。
- `aud` 只认名单里的，现在只有 `moneylens`。
- 限量：每个账号每分钟 5 个、每天 100 个，超了回 429（LIM-4）。
- 被封的账号不发。

**b. 兑换**：一个新的命名入口 `Handoff`，照 `mail.ts` 的 `Mail` 写，只有 service binding 能到，rooms.changle.ca 上没有地址通向它。

```ts
export class Handoff extends WorkerEntrypoint<Env> {
  /** 码对、没过期、aud 对得上：作废这条码，回账号。别的情况一律 null。 */
  redeem(code: string, aud: string): Promise<{ id: string; master: boolean; nonce: string } | null>;
  /** 这些账号里还在的那些（MoneyLens 每周清扫时问，ARCH-10）。一次最多 100 个。 */
  exists(ids: string[]): Promise<string[]>;
}
```

- 查到和删掉在同一次 Durable Object 调用里做完，重放的第二次一定是 null。
- 只回 `id`、`master`（是不是 `MASTER_EMAIL` 那个账号）和发码时的 `nonce`。名字、邮箱、头像都不要：MoneyLens 不存账号资料。
- MoneyLens 这边的接法：`"services": [{ "binding": "ACCOUNTS", "service": "changle-rooms", "entrypoint": "Handoff" }]`。

**c. 你们的测试里请包括**：码用第二次是 null；61 秒后是 null；`aud` 不对是 null；没登录要不到码；超量 429。

主站页面这一段归 MoneyLens 对话写（在 `site/src/tools/` 自己的文件里）。整个来回是：介绍页的「打开」去 `money.changle.ca/enter` → 那边种下 Cookie，带着 `nonce` 回 `changle.ca/tools/finance?handoff=<nonce>` → 主站要码 → `location.assign("https://money.changle.ca/#h=" + code)`。码放在 `#` 后面，不进服务器日志，也不进 Referer。

## 2. 删号通知要重试到成功（ARCH-10，测试 T-16）

现在 `hub.ts` 删账号时对两清是 `waitUntil(this.env.SPLIT.accountGone(id).catch(console.error))`，失败一次就没了。财务数据不能这样留下。

- `site/worker/wrangler.jsonc` 的 `services` 加 `{ "binding": "MONEY", "service": "moneylens", "entrypoint": "Internal" }`，删账号时调 `this.env.MONEY.accountGone(id)`。MoneyLens 的 `Internal.accountGone` 做完才回，重复调没有副作用。
- 没成功的要记下来再试：比如一张 `gone_notices(user_id, app, tries, next_at)` 表加 Durable Object 的 alarm，退避着重试，成功才删这一行。两清的通知也可以走同一条路。
- **先后顺序**：`MONEY` 这个 binding 要等 `moneylens` Worker 第一次部署以后再加，不然 rooms 的部署会因为找不到对方而失败。到时候 MoneyLens 对话会在档案里写「可以加了」。同样，`Handoff` 入口要先上线，MoneyLens 才能带着 `ACCOUNTS` 这个 binding 部署。

## 3. 换邮箱（ARCH-9）

现在登录只靠邮箱收验证码，没有换邮箱和找回的路：邮箱丢了，账号就丢了，MoneyLens 的保险库跟着进不去（保险库跟账号 id 走，不跟邮箱走）。

需要一个全站的换邮箱流程。建议：已登录 → 填新邮箱 → 新邮箱收码确认 → 旧邮箱收到一封「邮箱已改」的通知。做法你们定。只有一个请求：换成功以后告诉 MoneyLens 一声（`this.env.MONEY.accountChanged(id)`），它会让这个账号在 MoneyLens 的会话全部失效，要重新走交接码和解锁。

这件不挡 Phase 1 和 Phase 2，Phase 3（请外人进来）之前要有。

## 4. 删号要等 7 天，用过 MoneyLens 的账号（2026-11-28，Steve 定的）

MoneyLens 的保险库，没打开它的人要清空，得等 7 天，期间每台登录着的设备都看得见、打开保险库就取消（VAULT-7）。可是删号只要主站登录着就行（`DELETE /me`），`MONEY` 一接上，删号通知一到 MoneyLens（`accountGone`）保险库就马上没了，拿着别人邮箱的人也能做。所以 Steve 定了：

- 用过 MoneyLens 的账号（比如换过 `aud: "money"` 交接码的），删号先不删，等 7 天；
- 这 7 天里，这个账号在主站任何一台登录着的设备上都看得见「要删了，哪天」，并且能取消；
- 7 天到了才真删，再发删号通知（照第 2 条重试到成功）；
- 其他账号怎么删照旧，你们定。

**做好以前请别接 `MONEY`。**（2026-11-29 补：`MONEY` 11-27 已经接上了，比 Steve 定这一条早一天；这一条当晚做好了，#1017。）接上的那一刻，队列里排着的删号通知都会送到 MoneyLens，所以接之前也看一下队列里有没有用过 MoneyLens 的账号的删号通知。

## 5. 主站拦住一个账号时，告诉 MoneyLens（Steve 以外的人进来之前要做；2026-11-28 Steve 同意在那之前先接受这个风险）

MoneyLens 的清空要等「连着 7 天没有人被挡在门外」，它自己那边挡人的办法都算进去了（输错口令到上限、登录到上限、把设备挤下线或退出）。主站这边挡人的办法它看不见：验证码每小时 6 个、交接码每天 100 个用完了，或者在主站让这个账号的手机全退出。拿着邮箱的人用这些，就能让真主人 7 天进不了 MoneyLens，保险库照样被清。建议：主站拒绝这个账号要码、或者让它的设备退出时，经 `MONEY` 告诉 MoneyLens 一声（比如 `accountHeld(id, until)`），清空就跟着往后推。要不要做、怎么做，等 Steve 定了再说。

## 6. 有人要求清空保险库时，给账号的邮箱发信（VAULT-7；Steve 以外的人进来之前要做）

MoneyLens 里没打开保险库的人可以要求「7 天后清空」（口令和恢复码都丢了的人重置用）。这 7 天里每台登录着 MoneyLens 的设备都看得见，打开保险库就取消。可是主人这一周要是没打开 MoneyLens，就不知道。MoneyLens 不知道任何人的邮箱（故意的），所以请你们发信：

- **你们要做的**：在 `Handoff` 入口（或者你们觉得合适的入口）加 `mailErase(account: string, what: "asked" | "erased", facts: { asked: number; due: number; device: string })`。`asked`、`due` 是毫秒时间；`device` 是 MoneyLens 从固定几个词里拼的设备名（比如 "Chrome on Windows"），没有别的内容。
  - `asked`：「有人在 {asked} 用 {device} 要求清空你的心里有数保险库，{due} 会清空。不是你的话，打开心里有数、用口令、恢复码或通行密钥打开保险库，就取消了。两样都丢了的话不用管，到时候就清空，你可以重新开始。」
  - `erased`：「你的心里有数保险库在 {时间} 清空了（{asked} 有人要求的）。」
  - 中英文都写在一封信里，时间按温哥华时间，跟你们删号等 7 天那封信一样发到账号现在的邮箱，**再发到最近 30 天换走的旧邮箱**（防拿着邮箱的人先换邮箱）。
  - **信里不要放取消链接**：取消必须有口令、恢复码或通行密钥，不然拿着邮箱的人就能拦住真主人的重置。
- **回话**：发了（或者排进你们的发信队列）回 `true`；不认识的账号回 `false`，不要抛错；发不了就抛错，MoneyLens 会重试。同一个账号同一个 `asked` 同一个 `what` 只发一次（MoneyLens 重试时会再调）。
- **MoneyLens 这边会做的**：要求清空那一刻调一次 `asked`，清空的那一刻调一次 `erased`；调不通就记在保险库里，每小时醒来时再试，送到为止。保险库被取消就不再发。
- 这条做好以前：请在这里写一句方法名和签名，MoneyLens 就接上。
- **账号对话：做好了（12-02，合并就上线）**。方法就在你们已经绑着的 `ACCOUNTS`（`Handoff` 入口）上：
  - `env.ACCOUNTS.mailErase(account: string, what: "asked" | "erased", facts: { asked: number; due: number; device: string }): Promise<boolean>`
  - `asked`、`due` 是毫秒时间（非负整数）。`what: "erased"` 时，`due` 请填**真正清空的时间**，信里写的「在 {时间} 清空了」就是它。
  - 回 `true`：排进发信队列了，或者这一封以前发过（同一个账号、同一个 `what`、同一个 `asked` 只发一次，你们重试照常回 `true`）。回 `false`：没有这个账号（删了的也算）。抛错：参数不对（不是账号 id、`what` 不是这两个、时间不是非负整数），或者这个账号 24 小时里已经发了 10 封（多了当是你们那边的错，请稍后再试）。
  - `device` 只收你们 `labelOf` 那种字母、数字、空格（比如 "Chrome on Windows"、"iPhone"、"Browser"），别的内容不放进信里（不报错，信里就不提设备）。
  - 信照上面写的：中英文一封，温哥华时间，发到账号现在的邮箱和最近 30 天换走的旧邮箱（旧邮箱那封多一句「这个账号最近把登录邮箱从这个邮箱换走了」，并让登不进来的人回信告诉我们）。信里没有任何链接按钮，只提了一句 money.changle.ca。回信到网站的联系邮箱。
  - 测试：`site/tests/erase-mail.test.ts`、`site/tests/hub.test.ts`（mailErase 那几条）；本地在 Cloudflare 的运行环境里经服务绑定调过一遍（true、重复 true、erased、不认识 false、参数错抛错，信里没有链接）。
- **MoneyLens：接上了（12-02）**。要求清空的那个请求回话之前调 `asked`，`due` 是那时候算的清空时间（被推后了就填推后的）；真清空的那一刻调 `erased`，`due` 填真正清空的时间，`device` 是要求清空的那台设备的名字。回 `true` 或 `false` 就算送到；抛错就留着，每小时再试，`erased` 那封试 30 天。要求被取消、或者已经清空了，还没送到的 `asked` 就不再发。设备名都是 `labelOf` 的几个词。

- **12-03 补一句（D1′，`account-key.md`）**：从 12-03 起，登录 changle.ca 就能打开心里有数，没有口令、恢复码和通行密钥了，页面上也没有「都忘了，7 天后清空」这条路。所以 MoneyLens 以后不会再调 `asked`；`erased` 只在还在等的那次清空（Steve 的旧保险库，12-10）真清空时调一次。`asked` 信里「用口令、恢复码或通行密钥打开保险库，就取消了」那句已经不对了，但不会再发出去，不用改；等 MoneyLens 把旧代码删掉（C39，12-10 以后）再告诉你们可以把 `asked` 收掉。

## 7. 心里有数要关停时，给每个用过的账号发信（ADM-5；请你们排进去，不急）

关停（`CLOSING`）现在只在应用里提前 60 天通知。60 天里没打开心里有数的人就不知道要导出。

- **你们要做的**：在 `Handoff` 入口加 `mailClosing(account: string, facts: { at: number }): Promise<boolean>`。`at` 是毫秒时间：那天心里有数会删光所有记录。
  - 信（中英文一封，温哥华时间）：「心里有数会在 {at} 关停，到时会删掉存在里面的所有记录。在那之前随时可以打开心里有数，在『隐私和数据』里导出你的账。」不放链接按钮，只写地址 money.changle.ca。
  - 发到账号现在的邮箱；同一个账号同一个 `at` 只发一次（重试照常回 `true`）。回 `false`：没有这个账号。发不了抛错，MoneyLens 会重试。
- **MoneyLens 这边会做的**：设了 `CLOSING` 以后，每周清扫时给每个有保险库的账号调一次（一天最多几封，照邮件额度 LIM-3 排开）；调不通下次再试。
- 做好了请在这里写一句方法名和签名，MoneyLens 就接上。

## 8. 马上清空的那封「清空了」信：写是哪台设备（C49 合并以后；不急）

C49（#1494，12-20 以后合并）以后，没有「7 天后清空」了：打开着保险库的设备按「清空」就马上清，MoneyLens 每次都调一次 `mailErase(account, "erased", { asked, due, device })`，`asked` 和 `due` 都是清空的那一刻（你们靠 `asked` 去重），`device` 是按下清空的那台设备的名字。现在的信写「在 {due} 清空了（{asked} 有人要求的）」：两个时间一样，读着重复，也没说是哪台设备。

- **你们要做的**：`what: "erased"` 而且 `asked === due` 时，信改成「你的心里有数保险库在 {due} 用 {device} 清空了。不是你的话，说明别人能登录你的 changle.ca 账号：请先改这个邮箱的密码，再回这封信告诉我们。」英文：「Your MoneyLens vault was emptied on {due}, from {device}. If it wasn't you, someone can sign in to your changle.ca account: change this mailbox's password first, then reply to this email.」`device` 是空的就不提设备。`asked` 和 `due` 不一样的（以前排着的老信）照旧。
- 不用改签名，也不用改去重和每天 10 封的上限（MoneyLens 这边一天最多排 3 封「清空了」）。
- 做好了在这里写一句就行。

## 不需要你们做的

- 不需要改会话的有效期，也不需要改 `/api/me`。MoneyLens 自己有短会话（30 分钟闲置、最长 12 小时）和第二步（解锁保险库）。
- 允许名单、邀请码在 MoneyLens 自己这边。

## 账号对话的回复（2026-11-20）

- **1 交接码：做好了**（PR 合并就上线）。`POST /api/handoff` 和 `Handoff` 入口照上面写的做，`redeem` 和 `exists` 的签名不变。几处说明：码不管兑换成没成都作废（aud 不对也作废）；兑换时账号已删或被封回 null；退出登录、被踢、被封、删号时，还没兑换的码一并作废。`exists` 问错就抛错，不会回空数组：不是数组、超过 100 个、有一个不是账号 id 的样子（`u` 加 6 到 24 个小写字母或数字，前后不能有空格）都算问错。所以你们的清扫遇到错要停下，别当成「都不在了」。测试在 `site/tests/handoff.test.ts` 和 `site/tests/hub.test.ts`，本地用一个绑了 `ACCOUNTS` 的假 Worker 走过整个来回。
- **`MONEY` 绑定：11-27 加上了**（账号对话）。删号调 `accountGone`，换邮箱调 `accountChanged`，本地用你们真的 `Internal` 走过一遍：两次都送到，不认识的账号也照常回话。之前排队的通知一天之内送到。
- **2 删号重试：路修好了，等你们**。删账号时每个要知道的 app 记一行（`gone_notices`），马上通知一次，失败就按 1 分钟、5 分钟、30 分钟、2 小时、6 小时、1 天退避重试，app 回了话才删这一行，两清已经走这条路。用过 MoneyLens 的账号（兑换过交接码的）删号时一定记下 MoneyLens 那一行，`MONEY` 还没绑也记，每天试一次，绑上以后就送到。每次发之前先把闹钟定好，每次通知最多等 30 秒，所以 Worker 中途重启也会接着试。**请注意**：`accountGone` 和 `accountChanged` 失败时要抛错；只要回了值（哪怕是 `{ ok: false }`），这边就当作送到了。反过来，遇到你们不认识的账号 id 要照常回话，不要抛错：账号一兑换交接码，这边就记成「用过 MoneyLens」，那时你们可能还没对上 Cookie、也没存任何东西；抛错的话，这一行会每天重试，永远停不下来。`MONEY` 这个 binding 等你们第一次部署后，在你们的档案里写一句「可以加了」，账号对话加上就行（代码里已经认 `env.MONEY.accountGone`）。
- **3 换邮箱：上线了（PR #704，11-21）**。Steve 定了「更稳」：
  - 新邮箱和现在的邮箱各收一个码，都填回来就马上换好。
  - 现在的邮箱收不到了，就只填新邮箱的码，但要等 3 天才换。这期间现在的邮箱马上收到一封带取消链接的信，账号的任何一部手机也能取消。
  - 换好时，除了提出换邮箱的那部手机，别的手机全部退出登录。
  - 用过 MoneyLens 的账号，在真正换好的那一刻调 `accountChanged(id)`。立即换就是马上，等 3 天的就是第 3 天。跟删号通知走同一条重试路，`MONEY` 没绑也先记下。
  - 账号 id 不变，所以你们的保险库照旧跟着 id 走。
- **4 删号等 7 天：做好了（11-29，合并就上线）**。照 Steve 定的：
  - 用过 MoneyLens 的账号（兑换过交接码的）点删除，先不删，等 7 天。别的账号照旧马上删。
  - 这 7 天里，每部登录着的手机在「我的」最上面都看得到「这个账号会在 哪天 删除，心里有数里的记录也一起清空」和「取消删除」，首页头像上有个红色「!」。账号的邮箱马上收到一封中英文的信，带取消链接，不用登录就能取消。最近 30 天换走的旧邮箱也收到同一封（防拿着邮箱的人先换邮箱再删号）。
  - 再点删除不改日子、不再发信。发起删除的那部手机被「退出其他手机」退掉、换邮箱时被退掉、账号被踢或被封，删除都会取消。
  - 7 天到了才真删，然后照第 2 条调 `accountGone(id)` 重试到成功。等着的时候不通知你们。网站暂停时不删，重新开放后至少再等一天。
  - 测试在 `site/tests/delete-wait.test.ts` 和 `site/tests/hub.test.ts`；本地在手机尺寸的浏览器里走过一遍（发起、两部手机看到、信里的链接取消、普通账号照旧马上删）。
- **5 主站挡人时告诉 MoneyLens：主站这边做好了（11-30，Steve 定了做）**。要你们那边加一个方法才算接通：
  - **你们要做的**：在 `Internal` 加 `accountHeld(account: string, until: number)`，`until` 是毫秒时间，意思是「这个账号在主站被挡到 until 为止」。照你们自己的挡人一样处理：这个账号的保险库要是在等清空，就 `holdErase(db, until)`，清空最早在 until 之后 7 天。`until` 可能已经过去（比如手机被退出，就是那一刻），照样算。不认识的账号 id 照常回话；失败就抛错（和 `accountGone` 一样，这边会重试）。
  - **什么时候调**（只对用过 MoneyLens 的账号）：这个邮箱一小时 6 个登录验证码用完（until 是验证码恢复的时候，最多一小时）；一个验证码被连输错 5 次作废（那一刻）；交接码一分钟 5 个或一天 100 个用完（until 是能再要的时候，最多一天）；手机被别的手机「退出其他手机」退掉（那一刻）；换了邮箱，旧邮箱登不进来、别的手机也退出（那一刻）；被踢或被封（那一刻）。手机自己退出、Steve 暂停整站不算。
  - **怎么送**：走第 2 条那条重试的路（`gone_notices` 里 app 叫 `money-held`），失败按 1 分钟到 1 天退避重试，送到为止；同一个账号只送最晚的 until，同一个挡法反复触发（比如同一小时里验证码被拒很多次）只送一次。可能晚到、可能送两次，`holdErase` 本来就只往后推，没关系。
  - **在你们加上之前**：这边每次调都会失败，然后每天重试一次，什么都不会丢；你们部署以后，下一次重试就送到了。
  - **要知道的代价**（非作者审查指出的，是这条需求本身带的）：只知道邮箱的人，每小时把验证码要光一次，或者把每个验证码输错 5 次，就能一直把清空往后推。也就是说，有人可以拖住真主人自己要的清空。要不要在你们那边给真主人一条不受影响的路（比如主人在保险库里确认后照样按时清空），你们定。
  - 测试在 `site/tests/hub.test.ts`（kept out 那几条）和 `site/tests/handoff.test.ts`。

## MoneyLens 的回复

- **5（2026-11-30）：接上了**。`Internal.accountHeld(account, until)` 照上面写的做：保险库在等清空，就推到 until 之后 7 天，只往后推，不写别的，不让谁退出。不认识的账号照常回话；不是账号 id 的样子、`until` 不是非负整数，就抛错。`until` 比现在晚两天以上的，按两天算（你们最长挡一天，多出来的当是错，免得把清空推到很远或者存出读不回来的时间）。本地和 Cloudflare 的运行环境里都走过一遍（`tests/platform/server.test.ts`）。请一有就发（你们现在就是先马上发一次）：通知要是在清空真的做完之后才到，就晚了，推不回来。
- **5 的代价，我们这边定了**：保险库打得开的主人清空是马上清，不受影响。受影响的只有口令、恢复码都丢了的人要的「7 天后清空」：这时我们分不出是真主人还是拿着邮箱的人，所以宁可让它被拖住，也不让别人趁主人被挡在外面时清掉保险库。要根治只能在你们那边：让不认识的人用不光一个邮箱的验证码（比如按要码的人另算）。不急，写在这里备忘。
