// Opening, consent, home and shared controls. Other screens add their own words in i18n.ts.
// Use the browser language until the person chooses one. Both sets of words follow VAULT-6.
export type Lang = "zh" | "en";

export const FIRST = {
  surveyTitle: { zh: "帮我们改进", en: "Help us improve" },
  surveyLink: { zh: "帮我们改进（选填问卷，约 2 分钟）", en: "Help us improve (optional, about 2 minutes)" },
  surveyFailed: { zh: "没保存好，请重试。", en: "Could not save. Please try again." },
  surveyAnswer: { zh: "填一下", en: "Answer" },
  surveyLater: { zh: "以后再说", en: "Later" },
  surveyNever: { zh: "不了", en: "No thanks" },
  surveyInvite: { zh: "选填问卷，约 2 分钟。说说你最想要什么，每题都能不答。", en: "An optional survey, about 2 minutes. Tell us what you'd want most; skip any question." },
  feedbackTitle: { zh: "提意见", en: "Send feedback" },
  ownerTitle: { zh: "后台", en: "Owner" },

  budgetsTitle: { zh: "预算", en: "Budgets" },
  budgetsTick: { zh: "进度条上的竖线：按今天是这个月的第几天，平均该花到的地方。", en: "The mark on each bar: where spending would be by today, spread evenly over the month." },
  budgetsEmptyWhy: { zh: "给几类开销定个数，这里就能看出这个月花到哪了。", en: "Set an amount for a few categories to see here how the month is going." },
  budgetsSet: { zh: "定预算", en: "Set budgets" },
  budgetsChange: { zh: "改预算", en: "Change budgets" },
  budgetsAll: { zh: "全部预算（{n}）", en: "All budgets ({n})" },
  budgetsFewer: { zh: "只看前 5 个", en: "Show the first 5 only" },
  budgetsSpent: { zh: "花了 {spent}，预算 {amount}", en: "{spent} of {amount}" },
  budgetsWithin: { zh: "还剩 {left}", en: "{left} left" },
  overviewMonthBefore: { zh: "上个月", en: "Month before" },
  overviewMonthAfter: { zh: "下个月", en: "Month after" },
  budgetsAhead: { zh: "还剩 {left}，比按日子算的多花了 {extra}", en: "{left} left, {extra} more than the days so far" },
  budgetsOver: { zh: "超出 {amount}", en: "{amount} over" },
  rulesTitle: { zh: "规则和商家名", en: "Rules and merchant names" },
  moreRules: { zh: "改分类、删规则或商家名", en: "Change categories or remove rules and names" },
  goalsTitle: { zh: "目标", en: "Goals" },
  goalsEmpty: { zh: "还没有目标。", en: "No goals yet." },
  goalsEmptyWhy: { zh: "定一个存钱目标，这里就能看出离它还有多远。", en: "Set a savings goal to see here how far there is to go." },
  goalsSet: { zh: "定目标", en: "Set a goal" },
  goalsChange: { zh: "改目标", en: "Change goals" },
  goalsSaved: { zh: "存了 {saved}，目标 {target}", en: "{saved} saved of {target}" },
  goalsAsOf: { zh: "截至 {day}的账单", en: "As of the statement ending {day}" },
  goalsPlan: { zh: "到 {day}还差 {left}，每月约 {perMonth}", en: "{left} to go by {day}, about {perMonth} a month" },
  goalsPast: { zh: "已过 {day}，还差 {left}", en: "{day} has passed, {left} to go" },
  goalsLeft: { zh: "还差 {left}", en: "{left} to go" },
  goalsReached: { zh: "到了", en: "Reached" },
  goalsNoBalance: { zh: "这个账户还没有带余额的账单", en: "This account has no statement with a balance yet" },
  dashMonth: { zh: "这个月", en: "This month" },
  dashInsights: { zh: "心里有数发现了", en: "MoneyLens noticed" },
  worthTitle: { zh: "你有多少", en: "What you have" },
  worthExplain: { zh: "把账户余额加起来，扣掉欠款。不同币种分开算。", en: "Balances minus what you owe, shown separately by currency." },
  worthInvite: { zh: "导入有余额的账单，或填入今天的余额，就能看到净值。", en: "Import a statement with a balance or enter today’s balance to see your net worth." },
  worthNone: { zh: "所有账户都已排除。点开账户，把想计入净值的账户勾上。", en: "All accounts are excluded. Choose which accounts to include in your net worth." },
  worthIncomplete: { zh: "还有账户缺少今天的余额", en: "Some balances are missing today" },
  worthChange: { zh: "比上月底 {change}", en: "{change} since last month’s end" },
  worthNoChange: { zh: "上月底的净值未知", en: "Last month’s closing total is unknown" },
  worthGaps: { zh: "线断开、只剩虚线的月份，记录不全，算不出净值。", en: "Where the line breaks to a dotted baseline, those months' records are incomplete." },
  worthToday: { zh: "今天", en: "Today" },
  worthAsOf: { zh: "截至 {day}", en: "As of {day}" },
  worthAsOfAll: { zh: "按各账户最近的余额算，最早的截至 {day}", en: "From each account's latest balance, the oldest as of {day}" },
  dashWhere: { zh: "这个月钱花在哪", en: "Where it went this month" },
  dashFlow: { zh: "最近六个月", en: "The last six months" },
  dashEmpty: { zh: "导入第一份账单后，这里就会有图表。", en: "Charts appear here after your first import." },
  spendOpenHint: { zh: "看这一类这个月的每一笔，也能重新分类。", en: "See this category's transactions for this month, and change their categories." },
  chartBars: { zh: "每月进账和支出，金额以 {currency} 计", en: "Monthly money in and out, amounts in {currency}" },
  chartPace: { zh: "按日累计支出：这个月和上个月，金额以 {currency} 计", en: "Cumulative daily spending this month and last month, amounts in {currency}" },
  chartDaily: { zh: "查看每日金额", en: "See daily amounts" },
  chartDay: { zh: "日", en: "Day" },
  chartCurrent: { zh: "这个月", en: "This month" },
  chartPrevious: { zh: "上个月", en: "Last month" },
  chartRefunds: { zh: "有分类的退款超过支出；环形图暂不显示，各项净额列在下面。", en: "Refunds exceed spending in a category; the ring is omitted and net amounts are listed below." },
  chartMissing: { zh: "—", en: "—" },
  privacyTitle: { zh: "隐私和数据", en: "Privacy and data" },
  privacyLink: { zh: "隐私和数据", en: "Privacy and data" },
  exportNone: { zh: "还没导出过。导出一份放在自己的地方，留一份自己保管的副本。", en: "You have not exported yet. Keep an export somewhere of your own, so you have your own copy." },
  exportLast: { zh: "上次导出是 {n} 天前。", en: "Last export: {n} {n:day|days} ago." },
  exportRemindButton: { zh: "导出", en: "Export" },
  brand: { zh: "心里有数", en: "MoneyLens" },
  brandOther: { zh: "MoneyLens", en: "心里有数" },
  backToTools: { zh: "工具", en: "Tools" },
  infoAbout: { zh: "说明 · {title}", en: "About {title}" },
  infoClose: { zh: "关闭", en: "Close" },
  switchLang: { zh: "English", en: "中文" },
  language: { zh: "语言", en: "Language" },
  chinese: { zh: "中文", en: "中文" },
  english: { zh: "English", en: "English" },
  screenFailed: { zh: "这一页没打开，可能是网络或刚更新", en: "This page didn't open: the network, or a new version" },
  retry: { zh: "再试一次", en: "Try again" },
  working: { zh: "稍等", en: "One moment" },
  licences: { zh: "字体和代码的许可", en: "Font and code licences" },

  // ---------- starting, and trouble ----------
  starting: { zh: "正在打开你的账…", en: "Opening your records…" },
  slow: { zh: "网有点慢，马上就好", en: "Slow connection, nearly there" },
  offlineTitle: { zh: "没连上", en: "Couldn't connect" },
  offlineBody: { zh: "检查一下网络，再试一次。", en: "Check your connection, then try again." },
  serverTitle: { zh: "服务器没答上来", en: "The server didn't answer properly" },
  serverBody: { zh: "不是你的问题。过一会儿再试一次。", en: "Nothing you did. Try again in a little while." },
  busyTitle: { zh: "请求太多了", en: "Too many requests" },

  // ---------- signed out ----------
  outTitle: { zh: "把账单变成一本看得懂的账", en: "Bank statements, turned into a ledger you can read" },
  outLead: { zh: "账单在你自己的设备上读。存下来的账是加密的。钥匙由服务器另外保管，只在你登录以后用来打开你的账。我们不看你的账。", en: "Statements are read on your own device. What is stored is encrypted. The key is kept by the server, apart from the records, and is used only to open them once you have signed in. We don't look at your records." },
  signIn: { zh: "用 changle.ca 账号登录", en: "Sign in with your changle.ca account" },
  signInSafari: { zh: "在 Safari 里登录后再打开", en: "Sign in in Safari, then open the app again" },
  outBeta: { zh: "还在内测，只有受邀的账号进得来。", en: "In a closed test: invited accounts only." },
  outNotAdmitted: { zh: "这个账号还没有受邀，暂时进不来。", en: "This account hasn't been invited yet." },
  outClosed: { zh: "心里有数还没有开放。", en: "MoneyLens is not open yet." },
  outCode: { zh: "登录没有完成，再点一次。", en: "The sign-in didn't finish. Try once more." },
  outTooMany: { zh: "登录太频繁了，过一小时再试。", en: "Too many sign-ins. Try again in an hour." },
  outTryAgain: { zh: "刚才没进去，再点一次就好。", en: "That didn't go through. Once more will do it." },
  busy: { zh: "这一会儿请求太多了，过一分钟再试。", en: "Too many requests just now. Try again in a minute." },
  outLeft: { zh: "已经退出登录。", en: "You're signed out." },

  // ---------- importing: its three steps ----------
  importStepsLabel: { zh: "导入账单的三步", en: "Importing a statement, in three steps" },
  importStepFile: { zh: "选文件", en: "File" },
  importStepCheck: { zh: "核对", en: "Check" },
  importStepSave: { zh: "存进去", en: "Save" },
  stepDone: { zh: "（已完成）", en: "(done)" },

  // ---------- making and opening account vaults ----------
  accountMaking: { zh: "登录后就能打开你的账，不用另记口令。", en: "Your sign-in opens your records. There is no extra passphrase to remember." },
  newTitle: { zh: "正在建保险库", en: "Creating your vault" },

  // ---------- the vault, open ----------
  homeHeading: { zh: "{month}，{greeting}", en: "{month} · {greeting}" },
  greetLate: { zh: "夜深了", en: "Up late" },
  greetMorning: { zh: "早上好", en: "Good morning" },
  greetNoon: { zh: "中午好", en: "Good afternoon" },
  greetAfternoon: { zh: "下午好", en: "Good afternoon" },
  greetEvening: { zh: "晚上好", en: "Good evening" },
  syncOpenLabel: { zh: "保险库打开了", en: "Vault open" },
  installSafari: { zh: "把心里有数加到主屏幕：点分享按钮，再点「添加到主屏幕」", en: "Add MoneyLens to your Home Screen: tap Share, then Add to Home Screen" },
  installAndroid: { zh: "把心里有数加到主屏幕", en: "Add MoneyLens to your Home Screen" },
  installButton: { zh: "安装", en: "Install" },
  installClose: { zh: "关闭安装提示", en: "Dismiss installation tip" },
  updateReady: { zh: "有新版本 · 点一下更新", en: "A new version is ready · Tap to update" },
  updateWaiting: { zh: "同步完成后更新", en: "Updating after sync" },
  updateFailed: { zh: "还有改动没同步，暂时没有更新。请稍后重试。", en: "Some changes haven’t synced. Try updating again later." },
  // one account kept as several cards (App.tsx, SameCards)
  moveTitle: { zh: "这两笔是同一笔钱吗？", en: "Is this the same money?" },
  moveWhy: { zh: "一个账户转出、另一个账户转入，金额一样，日子挨着，但只有一边写得像转账。是同一笔钱的话，两笔都不算收入，也不算支出。", en: "It left one account and the same amount reached another a few days apart, but only one side reads like a transfer. If it is the same money, neither counts as income or spending." },
  moveMore: { zh: "还有 {n} 对等你看。", en: "{n} more {n:pair|pairs} to look at." },
  moveYes: { zh: "是同一笔钱", en: "Same money" },
  moveNo: { zh: "不是", en: "Not the same" },
  moveLater: { zh: "以后再说", en: "Later" },
  moveFailed: { zh: "没存上，再试一次。", en: "That didn't save. Try again." },
  sameTitle: { zh: "有几张卡片像是同一个账户", en: "Some cards look like the same account" },
  sameWhy: { zh: "同一个账户的几份账单，之前各存成了一张卡片。合并以后一个账户一张卡片，交易一笔都不少。", en: "Statements of one account were each kept as a card of its own. Merged, each account is one card, and every line is kept." },
  sameGroup: { zh: "{n} 张卡片，一共 {lines} 笔交易", en: "{n} cards, {lines} {lines:line|lines} in all" },
  sameMerge: { zh: "合并", en: "Merge them" },
  sameLater: { zh: "先不合并", en: "Not now" },
  sameDone: { zh: "合并好了，一个账户一张卡片。", en: "Merged: one card for each account." },
  sameCopies: { zh: "有 {n} 笔在两份账单里都有，现在算作重复。到「流水」里可以一次删掉。", en: "{n} {n:line was|lines were} in two of the statements and {n:shows|show} as {n:a copy|copies} now. Transactions can remove them at once." },
  sameSee: { zh: "去流水", en: "Open Transactions" },
  sameFailed: { zh: "没合并成。再试一次；合并好的那些不会变回去。", en: "Some could not be merged. Try again; those already merged stay merged." },
  pullSync: { zh: "下拉同步", en: "Pull to sync" },
  pullReady: { zh: "松开同步", en: "Release to sync" },
  syncDone: { zh: "已同步", en: "Synced" },
  syncResolve: { zh: "服务器的账倒退后怎么办", en: "Recover after the server went back" },
  syncing: { zh: "同步中", en: "Syncing" },
  syncPending: { zh: "有 {n} 处改动只存在这台设备上，还没送到服务器。", en: "{n} {n:change is|changes are} saved on this device only, not yet on the server." },
  syncOffline: { zh: "没连上服务器，改动先存在这台设备上。", en: "Couldn't reach the server. Changes stay on this device for now." },
  syncTrouble: { zh: "和服务器对不上（{why}）。这台设备上的账还在。", en: "Couldn't get in step with the server ({why}). What this device holds is still here." },
  syncWhyGone: { zh: "这个保险库在别的设备上被清空或重置了。重新打开就能看到现在的样子。", en: "This vault was erased or reset on another device. Open it again to see where it stands." },
  syncWhyOlder: { zh: "服务器上的账比这台设备上次看到的旧，可能是服务器出了问题。这台设备上的账都还在，先别清除这个浏览器的数据。", en: "The server holds an older copy than this device last saw, which may be a fault on the server. Everything on this device is still here; don't clear this browser's data for now." },
  syncWhyNewer: { zh: "别的设备用新版本的心里有数存过账。刷新这一页，换成新版本。", en: "Another device saved with a newer version of MoneyLens. Reload this page to get it." },
  syncWhyUnreadable: { zh: "服务器上有一部分账打不开，这次没有同步。这台设备上的账都还在。", en: "Part of what the server holds can't be opened, so nothing was synced. Everything on this device is still here." },
  syncWhyTooBig: { zh: "这次要存的东西太大，服务器没收。改动还在这台设备上；分几次做再试。", en: "This change is too large for the server to take. It is still on this device; try it in smaller steps." },
  syncWhyFull: { zh: "保险库存满了，服务器不再收新的。这台设备上的账都还在。", en: "The vault is full, and the server takes nothing more. Everything on this device is still here." },
  syncWhyWrites: { zh: "今天能同步的次数用完了，明天打开时会接着同步。这台设备上的账都还在。", en: "Today's syncs are used up; it carries on when you open it tomorrow. Everything on this device is still here." },
  syncWhyServer: { zh: "服务器的回答对不上，这次没有同步。过一会儿刷新这一页再试。", en: "The server's answer didn't make sense, so nothing was synced. Reload the page in a while to try again." },
  syncWhyBusy: { zh: "别的设备一直在写，这台这次没轮上。过一会儿刷新这一页再试。", en: "Other devices kept writing, so this one didn't get a turn. Reload the page in a while to try again." },
  syncWhyDevice: { zh: "这个浏览器存不了东西（可能空间满了，或者是无痕窗口）。刷新试试。", en: "This browser couldn't store anything (it may be full, or a private window). Try reloading." },
  cacheTaken: { zh: "心里有数已经在这个浏览器的另一个标签页里打开了。到那一页去用，或者关掉它再回来。", en: "MoneyLens is already open in another tab of this browser. Use that one, or close it and come back." },
  roomBroken: { zh: "这台设备上的保险库副本打不开，或者写不进去（可能空间满了，或者浏览器不让存）。请刷新再试；还不行就换个浏览器。", en: "This device's copy of the vault cannot be opened or written. The storage may be full or unavailable. Reload and try again; if that fails, try another browser." },
  cacheNone: { zh: "这个窗口不让网页存东西（比如无痕窗口），所以这台设备上什么都不会留，每次都从服务器取。", en: "This window won't let pages keep anything (a private window, for one), so nothing is kept on this device: everything comes from the server each time." },
  signOut: { zh: "退出登录", en: "Sign out" },
  signingOut: { zh: "正在退出", en: "Signing out" },
  signOutFailed: { zh: "没连上服务器，登录还在。再试一次。", en: "Couldn't reach the server, so you are still signed in. Try again." },

  // ---------- the devices that are signed in, and what has happened ----------
  devices: { zh: "设备和记录", en: "Devices and activity" },
  back: { zh: "返回", en: "Back" },
  endOffline: { zh: "没连上服务器，这一步没做成。检查一下网络，再试一次。", en: "Couldn't reach the server, so that wasn't done. Check your connection, then try again." },
  endServer: { zh: "服务器没答上来，这一步没做成。不是你的问题，过一会儿再试一次。", en: "The server didn't answer, so that wasn't done. Nothing you did. Try again in a little while." },
  endBusy: { zh: "这一会儿请求太多了，这一步没做成。过一分钟再试。", en: "Too many requests just now, so that wasn't done. Try again in a minute." },

  // ---------- erasing the vault: at once, with it open ----------
  eraseTitle: { zh: "清空保险库", en: "Erase the vault" },
  newGone: { zh: "这个保险库已经清空了。现在可以建一个新的。", en: "This vault has been erased. You can make a new one now." },
  closingNewTitle: { zh: "心里有数要关闭了", en: "MoneyLens is closing" },
  navImport: { zh: "导入账单", en: "Import" },
  importTitle: { zh: "导入账单", en: "Import a statement" },
  kindChequing: { zh: "支票账户", en: "Chequing" },
  kindSavings: { zh: "储蓄账户", en: "Savings" },
  kindCredit: { zh: "信用卡", en: "Credit card" },
  homeAccountLines: { zh: "{n} 笔交易", en: "{n} {n:transaction|transactions}" },
  homeAccountLast: { zh: "最近一次导入：{at}", en: "Last import: {at}" },
  navLabel: { zh: "各个页面", en: "Pages" },
  navHome: { zh: "首页", en: "Home" },
  navMore: { zh: "更多", en: "More" },
  moreGoals: { zh: "在存的钱，各存到了哪一步", en: "What you are saving toward, and how far along" },
  moreOverview: { zh: "这个月的钱花在了哪，一圈看清", en: "Where this month's money went, in one ring" },
  moreReport: { zh: "一年的进和出，一个月一个月看", en: "The year's money in and out, month by month" },
  morePrivacy: { zh: "存着什么、导出、更正记录", en: "What is kept, exports and corrections" },
  moreDevices: { zh: "登录着的设备，和最近发生的事", en: "Signed-in devices, and what happened lately" },
  walletOpen: { zh: "展开 {n} 个账户", en: "Show the {n} {n:account|accounts}" },
  walletClose: { zh: "收起账户", en: "Fold the accounts" },
  walletPrev: { zh: "上一张卡片", en: "Previous card" },
  walletNext: { zh: "下一张卡片", en: "Next card" },
  walletShow: { zh: "查看{account}的月度支出", en: "Show monthly spending for {account}" },
  walletCardSpent: { zh: "本月花了", en: "Spent this month" },
  walletCounts: { zh: "{n} 个账户 · {m} 笔", en: "{n} {n:account|accounts} · {m} {m:transaction|transactions}" },
  walletAhead: { zh: "比上个月这时多花 {amount}", en: "{amount} more than this time last month" },
  walletBehind: { zh: "比上个月这时少花 {amount}", en: "{amount} less than this time last month" },
  walletEven: { zh: "和上个月这时花得一样多", en: "The same as this time last month" },
  walletThrough: { zh: "到 {day}", en: "Through {day}" },
  paceValue: { zh: "{day}：这个月累计 {now}，上个月同一天 {then}", en: "{day}: {now} so far this month; {then} by the same day last month" },
  rhythmLabel: { zh: "每天花了多少：{n} 天有支出，最多的一天是 {day}，{amount}", en: "What each day cost: spending on {n} {n:day|days}, the most on {day}, {amount}" },
  rhythmNone: { zh: "这个月还没有支出", en: "Nothing has gone out this month yet" },
  rhythmLess: { zh: "少", en: "Less" },
  rhythmMore: { zh: "多", en: "More" },
  chartMonthSaid: { zh: "{month}：收入 {in}，支出 {out}", en: "{month}: {in} in, {out} out" },
  walletShares: { zh: "这个月的钱按分类：{list}", en: "This month by category: {list}" },
  spendAll: { zh: "全部分类", en: "All categories" },
  importFirst: { zh: "导入第一份账单", en: "Bring in your first statement" },
  dashSeeDemo: { zh: "先看看演示", en: "See the demo first" },
  consentTitle: { zh: "开始之前", en: "Before you start" },
  consentTitleAgain: { zh: "条款有更新", en: "The terms have changed" },
  consentLead: { zh: "心里有数是这样用的。下面每一项都要同意：一项一项勾，或者点「全部同意」。", en: "Here is how MoneyLens works. Each item below needs your yes: tick them one by one, or tick \"Agree to all\"." },
  consentLeadAgain: { zh: "下面这几项改了。请再看一下，同意了再接着用。", en: "These have changed. Please read them again, and agree before you go on." },
  consentPointPrivate: { zh: "账单在你的手机或电脑上读。存下来的账是加密的。钥匙由服务器另外保管，只在你登录以后用来打开你的账。我们不看你的账。", en: "Statements are read on your phone or computer. What is stored is encrypted. The key is kept by the server, apart from the records, and is used only to open them once you have signed in. We don't look at your records." },
  consentPointLost: { zh: "登录 changle.ca 就能打开保险库。请看好收登录验证码的邮箱。", en: "Your changle.ca sign-in opens the vault. Keep the mailbox that receives your sign-in codes safe." },
  consentPointAdvice: { zh: "它不是理财建议。读出来的数可能有错，要紧的数请对照账单。", en: "It isn't financial advice. What it reads can be wrong, so check the numbers that matter against your statements." },
  consentPointOwn: { zh: "只导入你自己的、或者你有权管理的账户。", en: "Import only accounts that are yours, or that you're authorized to manage." },
  consentTerms: { zh: "我同意《心里有数使用条款》", en: "I agree to the MoneyLens Terms" },
  consentPrivacy: { zh: "我同意《心里有数隐私说明》，以及它说的数据处理", en: "I agree to the MoneyLens Privacy Notice, and to the processing it describes" },
  consentDisclaimers: { zh: "我看过并接受《心里有数理财和 AI 免责说明》", en: "I have read and accept the MoneyLens Financial and AI Disclaimer" },
  consentRead: { zh: "看全文：{title}", en: "Read: {title}" },
  consentEnglish: { zh: "条款和说明以英文版为准，中文译文仅供参考。", en: "The English text of the terms and notices is the authoritative one." },
  consentDo: { zh: "同意，继续", en: "Agree and continue" },
  consentAll: { zh: "全部同意", en: "Agree to all" },
  consentWorking: { zh: "正在记下", en: "Saving" },
  consentNewer: { zh: "条款刚更新过，这个页面是旧的。请刷新页面，再同意一次。", en: "The terms were just updated, and this page is out of date. Please reload it and agree again." },
  consentNotForLink: { zh: "我不住在 BC，或者还不到 19 岁", en: "I don't live in BC, or I'm under 19" },
  consentNotForTitle: { zh: "暂时还不能用", en: "Not available to you yet" },
  consentNotFor: { zh: "心里有数现在只对住在不列颠哥伦比亚省（BC）、满 19 岁、并且受到邀请的人开放。以后开放到更多地方时，会在 changle.ca 上说。", en: "For now, MoneyLens is open only to invited people who live in British Columbia and are 19 or older. When it opens more widely, changle.ca will say so." },
  consentBack: { zh: "回到上一步", en: "Go back" },
  consentLater: { zh: "以后再说，先打开保险库", en: "Later: open the vault now" },
  legalTitle: { zh: "条款和说明", en: "Terms and notices" },
  paceTitle: { zh: "这个月的节奏", en: "This month's rhythm" },
  chartMonths: { zh: "每个月的数", en: "Month by month" },
  // the overview (Overview.tsx)
  overviewLink: { zh: "看板", en: "Overview" },
  // ---------- a month gone by, told (Review.tsx) ----------
  reviewTitle: { zh: "月度小结", en: "Month in review" },
  reviewPrompt: { zh: "{month}小结", en: "{month} in review" },
  reviewPromptWhy: { zh: "花了多少、钱去哪了、和平时有什么不一样。", en: "What you spent, where it went, what was unlike the usual." },

  overviewTitle: { zh: "看板", en: "Overview" },
  overviewMonth: { zh: "月份", en: "Month" },
  overviewIn: { zh: "收入", en: "Money in" },
  overviewOut: { zh: "支出", en: "Money out" },
  overviewNet: { zh: "结余", en: "Left over" },
  overviewUnsorted: { zh: "未分类", en: "Uncategorized" },
  overviewNoShares: { zh: "这个月没有。", en: "None this month." },
  overviewPercent: { zh: "{n}%", en: "{n}%" },
  overviewTinyPercent: { zh: "<1%", en: "<1%" },
  overviewNoPercent: { zh: "算不出占比", en: "No share to show" },
  overviewFlow: { zh: "这几个月", en: "Month by month" },
  dashComing: { zh: "接下来 7 天", en: "The next 7 days" },
  dashComingNone: { zh: "接下来 7 天没有固定的账单。", en: "No regular bills in the next 7 days." },
  dashCalendar: { zh: "看这个月的日历", en: "See the month's calendar" },
  comingTitle: { zh: "进出日历", en: "Money calendar" },
  leftLabel: { zh: "还能花", en: "Left to spend" },
  leftOver: { zh: "这个月超出", en: "Over this month" },
  leftPerDay: { zh: "每天约 {amount}", en: "about {amount} a day" },
  leftThrough: { zh: "算到 {day}", en: "to {day}" },
  leftHow: { zh: "还能花多少，怎么算的", en: "How this is worked out" },
  leftEarned: { zh: "这个月已经进账", en: "In so far this month" },
  leftIn: { zh: "还会进账", en: "Still to come in" },
  leftSpent: { zh: "已经花了", en: "Spent so far" },
  leftBill: { zh: "还要付的账单", en: "Bill still to come" },
  leftGoal: { zh: "存给目标", en: "Set aside for" },
  leftDays: { zh: "这个月还剩 {n} 天，每天约 {amount}。", en: "{n} days left this month: about {amount} a day." },
  leftHowThrough: { zh: "你的流水到 {day} 为止，这之后花的还没算进去。", en: "Your lines go up to {day}; anything spent after that isn't in this yet." },
  leftHowFound: { zh: "工资和账单是从你以前的流水里认出来的：按发生过的算，不是建议。", en: "Pay and bills are recognised from your own past lines: worked out from what has happened, not advice." },
  // which statements are ready to import, and when the next will be (src/app/statements.ts; Steve, 2026-12-20)
  dashStatements: { zh: "账单", en: "Statements" },
  dashStatementsHint: { zh: "按你导入过的账单推算：同一个账户的账单通常每月同一天结束，几天后能在网银下载。只是推算，以银行为准。", en: "Worked out from the statements you've imported: an account's statement usually ends on the same day each month and can be downloaded a few days later. An estimate: your bank's dates come first." },
  dashStatementReady: { zh: "{dates} 的账单可以导入了", en: "Ready to import: the statement ending {dates}" },
  dashStatementsReady: { zh: "{dates} 的 {n} 份账单可以导入了", en: "Ready to import: {n} statements, ending {dates}" },
  dashStatementsMany: { zh: "{n} 份账单可以导入了，最早的到 {date}", en: "{n} statements ready to import, the first ending {date}" },
  dashStatementBehind: { zh: "上次导入到 {date}，之后的还没导入", en: "Imported up to {date}, nothing since" },
  dashStatementNext: { zh: "下一份 {date} 结束，{ready} 前后可以导入", en: "The next ends {date}, ready around {ready}" },
  dashStatementsOpen: { zh: "打开导入账单", en: "Opens Import" },
  overviewAbout: { zh: "约 {amount}", en: "About {amount}" },
  // a year's report (Report.tsx, C31)
  reportTitle: { zh: "年度报告", en: "Year report" },
  reportYearBefore: { zh: "前一年", en: "Year before" },
  reportYearAfter: { zh: "后一年", en: "Year after" },
  reportYear: { zh: "年份", en: "Year" },

  // the transactions screen (Ledger.tsx)
  ledgerLink: { zh: "流水", en: "Transactions" },
  askTitle: { zh: "问一问", en: "Ask" },
  askPrompt: { zh: "上个月花了多少？", en: "How much did I spend last month?" },
  ledgerTitle: { zh: "流水", en: "Transactions" },
  ledgerAll: { zh: "全部账户", en: "All accounts" },
  recurringOpenHint: { zh: "看这家商家每个月的扣款，也能重新分类。", en: "See this merchant's charges across all months, and change their categories." },

  // ---------- quick sort: what nothing has filed, one line at a time (Sort.tsx) ----------
  sortTitle: { zh: "分一分", en: "Quick sort" },
  sortPrompt: { zh: "有 {n} 笔还没分类", en: "{n} {n:line isn't|lines aren't} filed yet" },
  sortPromptWhy: { zh: "分好了，花在哪、预算才算得准。", en: "Filed, your spending and budgets add up." },
} as const;

export type Key = keyof typeof FIRST;

function first(): Lang {
  try {
    const kept = localStorage.getItem("moneylens.lang");
    if (kept === "zh" || kept === "en") return kept;
  } catch {
    // (a window that keeps nothing: the browser's own language it is)
  }
  const own = (navigator.languages?.length ? navigator.languages : [navigator.language ?? "en"])[0] ?? "en";
  return /^zh\b/i.test(own) ? "zh" : "en";
}

let lang: Lang = first();
const listeners = new Set<() => void>();
const mark = (): void => {
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
};
mark();

export const getLang = (): Lang => lang;
export function setLang(next: Lang): void {
  lang = next;
  try {
    localStorage.setItem("moneylens.lang", next);
  } catch {
    // (not kept: it lasts as long as the page does)
  }
  mark();
  for (const listener of listeners) listener();
}
export function onLang(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
/** English `{name:one|other}` picks first, then `{name}` values filled in once in either language. */
export function format(pair: Record<Lang, string>, values: Record<string, string | number> = {}): string {
  const words = lang === "en" ? pair[lang].replace(/\{(\w+):([^{}|]*)\|([^{}|]*)\}/g, (_, name: string, one: string, other: string) => Number(values[name]) === 1 ? one : other) : pair[lang];
  return words.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""));
}

export function t(key: Key, values?: Record<string, string | number>): string {
  return format(FIRST[key], values);
}
