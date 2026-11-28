// Every word a person reads, in Chinese and in English. The language is the one this browser was
// last switched to here, or else the browser's own; the switch at the top right changes it at any
// time. Nothing here is about anyone: the wording of what the app holds follows VAULT-6 (what may
// be said about the encryption, and what may not).
export type Lang = "zh" | "en";

const STRINGS = {
  brand: { zh: "心里有数", en: "MoneyLens" },
  backToTools: { zh: "工具", en: "Tools" },
  switchLang: { zh: "English", en: "中文" },
  retry: { zh: "再试一次", en: "Try again" },
  working: { zh: "稍等", en: "One moment" },
  licences: { zh: "字体和代码的许可", en: "Font and code licences" },

  // ---------- starting, and trouble ----------
  starting: { zh: "正在打开", en: "Opening" },
  slow: { zh: "网有点慢，马上就好", en: "Slow connection, nearly there" },
  offlineTitle: { zh: "没连上", en: "Couldn't connect" },
  offlineBody: { zh: "检查一下网络，再试一次。", en: "Check your connection, then try again." },
  serverTitle: { zh: "服务器没答上来", en: "The server didn't answer properly" },
  serverBody: { zh: "不是你的问题。过一会儿再试一次。", en: "Nothing you did. Try again in a little while." },
  busyTitle: { zh: "请求太多了", en: "Too many requests" },

  // ---------- signed out ----------
  outTitle: { zh: "把账单变成一本看得懂的账", en: "Bank statements, turned into a ledger you can read" },
  outLead: { zh: "账单在你自己的设备上读。存下来的账是加密的，钥匙只在你的设备上，网站的经营者读不了你存的交易。", en: "Statements are read on your own device. What is stored is encrypted with a key that stays on your devices; the operator cannot read your stored transactions." },
  signIn: { zh: "用 changle.ca 账号登录", en: "Sign in with your changle.ca account" },
  outBeta: { zh: "还在内测，只有受邀的账号进得来。", en: "In a closed test: invited accounts only." },
  outNotAdmitted: { zh: "这个账号还没有受邀，暂时进不来。", en: "This account hasn't been invited yet." },
  outClosed: { zh: "心里有数还没有开放。", en: "MoneyLens is not open yet." },
  outCode: { zh: "登录没有完成，再点一次。", en: "The sign-in didn't finish. Try once more." },
  outTooMany: { zh: "登录太频繁了，过一小时再试。", en: "Too many sign-ins. Try again in an hour." },
  outTryAgain: { zh: "刚才没进去，再点一次就好。", en: "That didn't go through. Once more will do it." },
  busy: { zh: "这一会儿请求太多了，过一分钟再试。", en: "Too many requests just now. Try again in a minute." },
  outLeft: { zh: "已经退出登录。", en: "You're signed out." },

  // ---------- a new vault: the passphrase ----------
  newTitle: { zh: "先定一个口令", en: "First, a passphrase" },
  newTimedOut: { zh: "超过 15 分钟没有动静，这个页面把刚才那把钥匙和恢复码丢掉了。重新定一次口令。", en: "More than 15 quiet minutes went by, so this page dropped that key and its recovery code. Choose the passphrase again." },
  newLead: { zh: "口令用来给你的账加密。我们不知道它，也没法帮你找回，所以要定一个你记得住、别人猜不到的。", en: "The passphrase encrypts your records. We never learn it and cannot recover it for you, so make it one you will remember and nobody would guess." },
  passphrase: { zh: "口令", en: "Passphrase" },
  passphraseAgain: { zh: "再输一遍", en: "Once more" },
  passphraseHint: { zh: "至少 12 个字符（中文至少 8 个字）。几个不相干的词连在一起最好记，也最难猜。", en: "At least 12 characters. A few unrelated words in a row are the easiest to remember and the hardest to guess." },
  show: { zh: "显示", en: "Show" },
  hide: { zh: "隐藏", en: "Hide" },
  next: { zh: "下一步", en: "Next" },
  makingKey: { zh: "正在生成钥匙", en: "Making your key" },
  mismatch: { zh: "两次输的不一样。", en: "The two don't match." },
  weakTooShort: { zh: "太短了。至少 12 个字符（中文至少 8 个字）。", en: "Too short. At least 12 characters." },
  weakTooLong: { zh: "太长了，最多 256 个字符。", en: "Too long: 256 characters at most." },
  weakPattern: { zh: "太有规律了：重复的字、键盘上连着的键、一串数字，都是别人最先试的。", en: "Too regular: repeats, keys in a row and strings of digits are what gets tried first." },
  weakCommon: { zh: "这是个常见的密码，换一个。", en: "That is a well-known password. Choose another." },
  weakFewWords: { zh: "只有一两个词加上数字和符号，不够。再加几个词。", en: "One or two words with digits and marks isn't enough. Add a few more words." },

  // ---------- a new vault: the recovery code ----------
  codeTitle: { zh: "把恢复码抄下来", en: "Write down your recovery code" },
  codeLead: { zh: "忘了口令的时候，只有它能打开你的账。它只显示这一次。", en: "If you forget the passphrase, this code is the only other way in. It is shown this once." },
  codeWarn: { zh: "口令和恢复码都丢了，谁也打不开你的账，我们也不行，只能清空重来。", en: "Lose both the passphrase and this code and nobody can open your records, us included: the only way forward is to start over." },
  codeLabel: { zh: "恢复码", en: "Recovery code" },
  copy: { zh: "复制", en: "Copy" },
  copied: { zh: "复制好了", en: "Copied" },
  copyByHand: { zh: "这台设备不让网页复制。按住下面这行，全选再复制。", en: "This device won't let a page copy. Press and hold the line below, select all, then copy." },
  codeKept: { zh: "我已经把恢复码抄下来，放在安全的地方了", en: "I have written the recovery code down and put it somewhere safe" },
  codeDone: { zh: "建好保险库", en: "Create my vault" },
  keeping: { zh: "正在建保险库", en: "Creating your vault" },
  keepOffline: { zh: "没连上，保险库还没建好。检查一下网络，再点一次。恢复码不变。", en: "Couldn't connect, so the vault isn't created yet. Check your connection and press again. The code stays the same." },
  keepServer: { zh: "服务器没答上来，保险库还没建好。过一会儿再点一次。恢复码不变。", en: "The server didn't answer properly, so the vault isn't created yet. Press again in a little while. The code stays the same." },
  keepBusy: { zh: "这一会儿请求太多了，保险库还没建好。过一分钟再点一次。恢复码不变。", en: "Too many requests just now, so the vault isn't created yet. Press again in a minute. The code stays the same." },
  keepAnother: { zh: "这个账号已经有一个保险库了：可能是刚在另一台设备上建的，也可能是你刚才在这里建的那一个。这一个不建了，去打开那一个，用建它时定的口令。", en: "This account already has a vault: perhaps one just made on another device, or the one you made here a moment ago. This one won't be created: open that one, with the passphrase chosen when it was made." },

  // ---------- opening a vault ----------
  openTitle: { zh: "打开你的账", en: "Open your records" },
  openLead: { zh: "输入建保险库时定的口令。", en: "Enter the passphrase you chose when the vault was made." },
  openLeadCode: { zh: "输入建保险库时抄下的恢复码。大小写、空格和横线都不要紧。", en: "Enter the recovery code you wrote down when the vault was made. Capitals, spaces and dashes don't matter." },
  openDo: { zh: "打开", en: "Open" },
  opening: { zh: "正在打开", en: "Opening" },
  useCode: { zh: "忘了口令？用恢复码", en: "Forgot it? Use the recovery code" },
  usePassphrase: { zh: "用口令", en: "Use the passphrase" },
  autoLocked: { zh: "15 分钟没有动静，已经锁上了。", en: "Locked after 15 quiet minutes." },
  wrongPassphrase: { zh: "口令不对。", en: "That's not the passphrase." },
  wrongCode: { zh: "恢复码不对。", en: "That's not the recovery code." },
  triesLeft: { zh: "还能再试 {n} 次，之后要等一阵。", en: "{n} more tries before a wait." },
  triesNone: { zh: "再错就要等一阵才能再试。", en: "One more miss and there's a wait before the next try." },
  tooManyMinutes: { zh: "试错的次数太多了。大约 {n} 分钟以后再试。", en: "Too many wrong tries. Try again in about {n} minutes." },
  tooManyHours: { zh: "试错的次数太多了。大约 {n} 小时以后再试。", en: "Too many wrong tries. Try again in about {n} hours." },
  codeMalformed: { zh: "这不是恢复码：里面有恢复码不会有的字符。", en: "That isn't a recovery code: it has characters no code has." },
  codeLength: { zh: "恢复码有 34 位，这里是 {n} 位。看看是不是抄漏了，或者多输了。", en: "A recovery code has 34 symbols; this has {n}. One may be missing, or typed twice." },
  codeTypo: { zh: "有一位抄错了。对着抄下来的那份再看一遍。", en: "One symbol was miscopied. Check it against what you wrote down." },
  noWay: { zh: "这个保险库没有这种打开方式。", en: "This vault has no way in of that kind." },
  // (never worded as a wrong passphrase, and never as a reason to start over: crypto.ts, `Unlocked`)
  unsupported: { zh: "这台设备看不懂服务器上存的钥匙。多半是页面该更新了：刷新一下再试。口令很可能是对的，先不要清空重来。", en: "This device can't read the key the server holds. Most likely the page needs updating: refresh and try again. Your passphrase may well be right, so don't start over." },
  changed: { zh: "服务器认了这个口令，但它存的钥匙用这个口令打不开，说明存的钥匙被改动过。先不要清空重来，联系我们。", en: "The server accepted this passphrase, but the key it holds doesn't open with it, which means the stored key was altered. Don't start over: contact us." },

  // ---------- the vault, open ----------
  homeTitle: { zh: "保险库打开了", en: "Your vault is open" },
  homeEmpty: { zh: "里面还没有账。用「导入账单」把银行的账单放进来。", en: "Nothing in it yet. Import a statement from your bank to begin." },
  syncDone: { zh: "已经和服务器对过。", en: "In step with the server." },
  syncPending: { zh: "有 {n} 处改动只存在这台设备上，还没送到服务器。", en: "{n} changes are saved on this device only, not yet on the server." },
  syncOffline: { zh: "没连上服务器，改动先存在这台设备上。", en: "Couldn't reach the server. Changes stay on this device for now." },
  syncTrouble: { zh: "和服务器对不上（{why}）。这台设备上的账还在。", en: "Couldn't get in step with the server ({why}). What this device holds is still here." },
  cacheTaken: { zh: "心里有数已经在这个浏览器的另一个标签页里打开了。到那一页去用，或者关掉它再回来。", en: "MoneyLens is already open in another tab of this browser. Use that one, or close it and come back." },
  roomBroken: { zh: "这台设备上的保险库副本打不开，或者写不进去（可能空间满了，或者浏览器不让存）。锁上再打开试试；还不行就换个浏览器。", en: "This device's copy of the vault can't be opened or written (the storage may be full, or the browser refused). Lock and open again; if that fails, try another browser." },
  cacheNone: { zh: "这个窗口不让网页存东西（比如无痕窗口），所以这台设备上什么都不会留，每次都从服务器取。", en: "This window won't let pages keep anything (a private window, for one), so nothing is kept on this device: everything comes from the server each time." },
  lockNow: { zh: "锁上", en: "Lock" },
  signOut: { zh: "退出登录", en: "Sign out" },
  signingOut: { zh: "正在退出", en: "Signing out" },
  signOutFailed: { zh: "没连上服务器，登录还在。再试一次。", en: "Couldn't reach the server, so you are still signed in. Try again." },

  // ---------- the devices that are signed in, and what has happened ----------
  devices: { zh: "设备和记录", en: "Devices and activity" },
  devicesLead: { zh: "登录着这个账号的设备，和最近发生过的事。看到不认识的设备，就让它退出。", en: "The devices signed in to this account, and what has happened lately. If there is one you don't know, sign it out." },
  back: { zh: "返回", en: "Back" },
  devicesTitle: { zh: "登录着的设备", en: "Signed-in devices" },
  deviceHere: { zh: "这台设备", en: "This device" },
  deviceOn: { zh: "{system} 上的 {browser}", en: "{browser} on {system}" },
  deviceBrowser: { zh: "浏览器", en: "Browser" },
  deviceOpen: { zh: "保险库开着", en: "Vault open" },
  deviceOpened: { zh: "打开过保险库，后来说是锁上了", en: "Opened the vault, then said it had locked" },
  deviceNotOpened: { zh: "这次登录后没打开过保险库", en: "Has not opened the vault since this sign-in" },
  openedHint: { zh: "打开过保险库的设备拿到过钥匙，它后来怎么说都一样。其中要是有你不认识的，说明口令或恢复码已经被别人知道了。", en: "A device that has opened the vault has had its key, whatever it says since. If one of them is not yours, someone else knows your passphrase or recovery code." },
  deviceMade: { zh: "登录于", en: "Signed in" },
  deviceSeen: { zh: "最近使用", en: "Last used" },
  deviceEnd: { zh: "让它退出", en: "Sign it out" },
  othersEnd: { zh: "让其他设备全部退出", en: "Sign out all other devices" },
  endedOne: { zh: "那台设备已经退出。", en: "That device is signed out." },
  endedOthers: { zh: "已经让其他设备退出，一共 {n} 台。", en: "Other devices signed out: {n}." },
  endedNone: { zh: "没有别的设备登录着。", en: "No other device is signed in." },
  endOffline: { zh: "没连上服务器，这一步没做成。检查一下网络，再试一次。", en: "Couldn't reach the server, so that wasn't done. Check your connection, then try again." },
  endServer: { zh: "服务器没答上来，这一步没做成。不是你的问题，过一会儿再试一次。", en: "The server didn't answer, so that wasn't done. Nothing you did. Try again in a little while." },
  endBusy: { zh: "这一会儿请求太多了，这一步没做成。过一分钟再试。", en: "Too many requests just now, so that wasn't done. Try again in a minute." },
  listOffline: { zh: "没连上服务器，设备和记录没读到。检查一下网络，再试一次。", en: "Couldn't reach the server, so the devices and activity could not be read. Check your connection, then try again." },
  listServer: { zh: "服务器没答上来，设备和记录没读到。不是你的问题，过一会儿再试一次。", en: "The server didn't answer, so the devices and activity could not be read. Nothing you did. Try again in a little while." },
  wrongTitle: { zh: "口令或恢复码输错的记录", en: "Wrong tries to open the vault" },
  wrongToday: { zh: "过去 24 小时里输错了 {n} 次。", en: "Wrong tries in the last 24 hours: {n}." },
  wrongNone: { zh: "过去 24 小时里没有输错。下面是更早的记录。", en: "None in the last 24 hours. The ones below are older." },
  wrongAdvice: { zh: "如果不是你输的，说明有人登录了你的 changle.ca 账号在猜口令。先到 changle.ca 上你的主页，让别的手机退出；再回到这里，让其他设备退出；并看好收登录验证码的那个邮箱。没有口令或恢复码，他们读不了你存的账。", en: "If that wasn't you, someone has signed in to your changle.ca account and is guessing. First sign out your other phones on your profile at changle.ca, then sign out the other devices here, and look after the mailbox your sign-in codes go to. Without the passphrase or the recovery code they cannot read what you have stored." },
  eventsTitle: { zh: "最近的记录", en: "Recent activity" },
  eventsEmpty: { zh: "还没有别的记录。", en: "Nothing else yet." },
  evSignIn: { zh: "登录", en: "Signed in" },
  evSignOut: { zh: "退出登录", en: "Signed out" },
  evSessionEnded: { zh: "让一台设备退出", en: "Signed a device out" },
  evSessionsEnded: { zh: "让其他设备全部退出", en: "Signed all other devices out" },
  evVaultStarted: { zh: "建了保险库", en: "Created the vault" },
  evUnlocked: { zh: "打开了保险库", en: "Opened the vault" },
  evUnlockFailed: { zh: "口令或恢复码输错", en: "Wrong passphrase or recovery code" },
  evEmailChanged: { zh: "账号的邮箱变了，所有设备都被退出", en: "The account's email changed, and every device was signed out" },
  evOther: { zh: "其他记录", en: "Something else" },
  onGone: { zh: "一台已经退出的设备", en: "a device that has since signed out" },
  otherOpenedTitle: { zh: "别的设备打开过保险库", en: "Other devices opened the vault" },
  evEraseAsked: { zh: "要求 7 天后清空保险库", en: "Asked to erase the vault in 7 days" },
  evEraseCancelled: { zh: "取消了清空", en: "Called off erasing the vault" },
  evVaultErased: { zh: "清空了保险库", en: "Erased the vault" },
  evVaultErasedLater: { zh: "7 天到了，保险库清空了", en: "The 7 days were up, and the vault was erased" },

  // ---------- erasing the vault: at once with it open, in seven days without it ----------
  eraseLink: { zh: "清空保险库", en: "Erase the vault" },
  eraseTitle: { zh: "清空保险库", en: "Erase the vault" },
  eraseLead: { zh: "存在这里的一切都会删掉：账、账户、分类和规则。口令和恢复码也就没用了。删掉的，你在这里找不回来；服务器的恢复记录里可能还留着锁着的副本，最多 30 天。", en: "Everything stored here is deleted: transactions, accounts, categories and rules. The passphrase and the recovery code stop working with it. You can't bring back what is deleted; the service's recovery history may keep a sealed copy for up to 30 days." },
  eraseAfter: { zh: "清空以后马上可以建一个新的保险库，把账单重新导入。", en: "Afterwards you can make a new vault straight away and import your statements again." },
  eraseConfirm: { zh: "输入「{word}」确认", en: "Type {word} to confirm" },
  eraseWord: { zh: "清空", en: "ERASE" },
  eraseNow: { zh: "现在清空", en: "Erase now" },
  erasingNow: { zh: "正在清空", en: "Erasing" },
  eraseLocked: { zh: "服务器那边，这台设备的保险库已经锁上了。锁上再打开一次，就能清空。", en: "On the server this device's vault is locked already. Lock it and open it again, then erase it." },
  newErased: { zh: "保险库清空了。现在可以建一个新的。", en: "The vault is erased. You can make a new one now." },
  newGone: { zh: "这个保险库已经清空了：在别的设备上，或者要求的 7 天到了。现在可以建一个新的。", en: "This vault has been erased, on another device or because its 7 days came. You can make a new one now." },
  resetLink: { zh: "口令和恢复码都忘了？", en: "Lost the passphrase and the recovery code?" },
  resetTitle: { zh: "清空重来", en: "Start over" },
  resetLead: { zh: "口令和恢复码都没了的话，谁也找不回这个保险库里的东西，网站的经营者也不行。只能清空它，建一个新的，把账单重新导入。", en: "Without the passphrase and the recovery code, nobody can recover what is in this vault, the operator included. The way on is to erase it, make a new one and import your statements again." },
  resetHow: { zh: "清空要等 7 天。这 7 天里，每台登录着的设备都会看到提醒；用口令或恢复码打开保险库，清空就取消了。", en: "Erasing waits 7 days. Meanwhile every signed-in device is told, and opening the vault with the passphrase or the recovery code calls the erasing off." },
  resetAsk: { zh: "7 天后清空这个保险库", en: "Erase this vault in 7 days" },
  resetAsking: { zh: "正在提交", en: "Asking" },
  erasingTitle: { zh: "保险库要被清空了", en: "This vault is to be erased" },
  erasingDue: { zh: "这个保险库会在 {due} 清空。", en: "This vault will be erased on {due}." },
  erasingAsked: { zh: "是{who}在 {asked} 要求的。", en: "Asked for from {who} on {asked}." },
  whoHere: { zh: "这台设备", en: "this device" },
  whoOther: { zh: "另一次登录", en: "another sign-in" },
  erasingOpenHint: { zh: "用口令或恢复码打开保险库，清空就取消了。", en: "Open the vault with the passphrase or the recovery code, and the erasing is called off." },
  erasingIfNotYou: { zh: "如果不是你要求的，说明有人登录了你的 changle.ca 账号：打开保险库，清空就取消了；再让别的设备退出。", en: "If that wasn't you, someone has signed in to your changle.ca account: open the vault, which calls the erasing off, then sign the other devices out." },
  erasingKeep: { zh: "不清空了", en: "Don't erase it" },
  erasingKeeping: { zh: "正在取消", en: "Calling it off" },
  erasingKept: { zh: "好，不清空了。", en: "Done. It won't be erased." },
  erasingKeepLocked: { zh: "服务器那边，这台设备的保险库已经锁上了。锁上再打开一次，就能取消。", en: "On the server this device's vault is locked already. Lock it and open it again, then call it off." },
  erasingHolds: { zh: "期间试错的次数到了上限、登录的次数到了上限、新登录把别的设备挤下线，或者一台设备让别的设备退出，7 天都会重新算。", en: "Meanwhile, if wrong tries or sign-ins reach their limit, a new sign-in pushes another device out, or one device signs others out, the 7 days start again." },
  erasingHeld: { zh: "试错的次数满了的这段时间，谁来都打不开保险库，所以不算在 7 天里：清空跟着往后推。如果试的不是你，先到 changle.ca 上你的主页让别的手机退出，再回来打开保险库，清空就取消了。", en: "While wrong tries are at their limit, no one can open the vault, so that time doesn't count toward the 7 days: the erasing moves back. If it isn't you trying, sign the other phones out from your page on changle.ca first, then come back and open the vault: that calls the erasing off." },
  erasingCalledOff: { zh: "有人要求过清空这个保险库。你打开了它，清空就取消了。还想清空的话，用下面的「清空保险库」。", en: "Someone had asked for this vault to be erased. You opened it, and that called the erasing off. To erase it after all, use Erase the vault below." },
  importLink: { zh: "导入账单", en: "Import a statement" },
  importTitle: { zh: "导入账单", en: "Import a statement" },
  importWhich: { zh: "这份账单是哪个账户的？", en: "Which account is this statement for?" },
  importNew: { zh: "一个新账户", en: "A new account" },
  importKind: { zh: "账户类型", en: "Kind of account" },
  kindChequing: { zh: "支票账户", en: "Chequing" },
  kindSavings: { zh: "储蓄账户", en: "Savings" },
  kindCredit: { zh: "信用卡", en: "Credit card" },
  kindUnknown: { zh: "账户（文件里没写类型）", en: "Account (the file doesn't say what kind)" },
  importCurrency: { zh: "货币", en: "Currency" },
  importName: { zh: "叫它什么", en: "What to call it" },
  importNameHint: { zh: "只存在你的保险库里，比如 RBC 支票。", en: "Kept only in your vault, such as RBC chequing." },
  importNext: { zh: "下一步：选文件", en: "Next: choose the file" },
  importInto: { zh: "放进：{name}", en: "Into: {name}" },
  importOtherAccount: { zh: "换一个账户", en: "Choose another account" },
  importFileHint: { zh: "银行网站上下载的 CSV、OFX、QFX 或 PDF 账单。文件只在这台设备上读，不会发到任何地方；存进保险库的只有读出来的交易，而且是加密的。", en: "A CSV, OFX, QFX or PDF statement from your bank's website. The file is read on this device and sent nowhere; only the transactions read from it go into your vault, encrypted." },
  importChooseFile: { zh: "选账单文件", en: "Choose the statement file" },
  importAnother: { zh: "换一个文件", en: "Choose another file" },
  importReading: { zh: "正在读…", en: "Reading…" },
  importReadingPdf: { zh: "正在读 PDF，可能要一会儿…", en: "Reading the PDF; this can take a moment…" },
  refusedEmpty: { zh: "文件是空的。", en: "The file is empty." },
  refusedTooBig: { zh: "文件太大了，最多 10 MB。", en: "The file is too big: 10 MB at most." },
  refusedNotStatement: { zh: "这不像银行导出的账单。照片、表格文件和网页都读不了。", en: "This doesn't look like a statement export. Photos, spreadsheet files and web pages can't be read." },
  refusedNoParser: { zh: "读不出这份文件里的日期和金额。", en: "No dates and amounts could be read in this file." },
  refusedUnclear: { zh: "看不出哪一列是日期、哪一列是金额。", en: "It isn't clear which column is the date and which the amount." },
  refusedMalformed: { zh: "文件打不开，可能坏了或者不完整。", en: "The file can't be opened. It may be damaged or incomplete." },
  refusedTooLong: { zh: "这份文件太长了：一份最多 100 页，或者五万笔交易。", en: "The file is too long: 100 pages, or fifty thousand lines, at most." },
  refusedNoAccounts: { zh: "文件里没有支票、储蓄或信用卡账户。", en: "The file holds no chequing, savings or credit card account." },
  refusedNoLines: { zh: "文件里这个账户没有已经入账的交易。", en: "The account in the file has no posted transactions." },
  refusedTooSlow: { zh: "PDF 读得太久，停下了。可以从银行网站下载 CSV 或 OFX 再试。", en: "The PDF took too long to read, and was stopped. Try a CSV or OFX from your bank's website." },
  refusedLocked: { zh: "PDF 有密码。先在别的程序里去掉密码，或者下载 CSV。", en: "The PDF has a password. Remove it in another program first, or download a CSV." },
  refusedNoText: { zh: "PDF 里没有文字，可能是扫描出来的图片。", en: "There is no text in the PDF; it may be a scanned picture." },
  refusedNoPdfReader: { zh: "这个浏览器里读不了 PDF。可以从银行网站下载 CSV 或 OFX 再试。", en: "PDFs can't be read in this browser. Try a CSV or OFX from your bank's website." },
  columnsTitle: { zh: "哪一列是什么？", en: "Which column is which?" },
  columnsLead: { zh: "这份文件有两种读法都说得通。下面是它的前几行，请指出每一列是什么。", en: "Two readings of this file both make sense. Here are its first rows: say what each column is." },
  columnsSample: { zh: "文件的前几行", en: "The file's first rows" },
  columnN: { zh: "第 {n} 列", en: "Column {n}" },
  columnPick: { zh: "选一列", en: "Pick a column" },
  columnNone: { zh: "没有", en: "None" },
  columnDate: { zh: "日期", en: "Date" },
  columnDateOrder: { zh: "日期的写法", en: "How the date is written" },
  orderYMD: { zh: "年、月、日", en: "Year, month, day" },
  orderMDY: { zh: "月、日、年", en: "Month, day, year" },
  orderDMY: { zh: "日、月、年", en: "Day, month, year" },
  columnDescription: { zh: "说明", en: "Description" },
  columnMoney: { zh: "金额怎么写", en: "How the money is written" },
  moneySigned: { zh: "一列，带正负号", en: "One column, with a sign" },
  moneySplit: { zh: "两列：一列支出，一列收入", en: "Two columns: money out, and money in" },
  columnAmount: { zh: "金额", en: "Amount" },
  columnSign: { zh: "支出怎么写", en: "How money out is written" },
  signOutMinus: { zh: "支出是负数", en: "Money out is negative" },
  signOutPlus: { zh: "支出是正数", en: "Money out is positive" },
  columnOut: { zh: "支出", en: "Money out" },
  columnIn: { zh: "收入", en: "Money in" },
  columnBalance: { zh: "余额（没有就选「没有」）", en: "Balance (None if there isn't one)" },
  columnsRead: { zh: "照这样读", en: "Read it this way" },
  columnsBad: { zh: "每个都要选，而且每一列只能用一次。", en: "Pick each, and use each column only once." },
  whichTitle: { zh: "文件里有几个账户", en: "The file holds several accounts" },
  whichLead: { zh: "选要放进「{name}」的那一个。", en: "Pick the one that goes into {name}." },
  whichLines: { zh: "{n} 笔，{from} 到 {to}", en: "{n} lines, {from} to {to}" },
  askDateTitle: { zh: "日期对吗？", en: "Are the dates right?" },
  askDateMonth: { zh: "文件里看不出月和日谁在前，先按月在前读了（03/04 是 3 月 4 日）。下面这几笔的日期对吗？", en: "The file doesn't say whether the month or the day comes first. It was read month first (03/04 is March 4). Are these dates right?" },
  askDateDay: { zh: "文件里看不出月和日谁在前，先按日在前读了（03/04 是 4 月 3 日）。下面这几笔的日期对吗？", en: "The file doesn't say whether the month or the day comes first. It was read day first (03/04 is April 3). Are these dates right?" },
  askDateOther: { zh: "不对，日在前", en: "No, the day comes first" },
  askDateOtherBack: { zh: "不对，月在前", en: "No, the month comes first" },
  askSignTitle: { zh: "钱的方向对吗？", en: "Is the money going the right way?" },
  askSign: { zh: "文件里看不出钱是进还是出，是按习惯读的。下面负数是花出去的，正数是进账的，对吗？", en: "The file doesn't show which way the money went; it was read as banks usually write it. Below, minus is money out and plus is money in. Is that right?" },
  askRight: { zh: "对", en: "Right" },
  askSignWrong: { zh: "反了", en: "The other way round" },
  previewTitle: { zh: "看一下再存", en: "Check before saving" },
  previewPeriod: { zh: "{from} 到 {to}", en: "{from} to {to}" },
  previewReconciled: { zh: "余额对上了：期初加上这些交易，正好是期末。", en: "The balances add up: the opening balance plus these lines makes the closing one." },
  previewMismatch: { zh: "余额对不上，差 {amount}：文件里可能少了几笔。存之前看一下。", en: "The balances don't add up: {amount} is unaccounted for, so some lines may be missing. Have a look before saving." },
  previewUnchecked: { zh: "文件里没有能对的余额，没法核对这些交易。", en: "The file has no balances to check these lines against." },
  previewOtherNumber: { zh: "文件里账号的末四位是 {file}，「{name}」记的是 {held}。是同一个账户再存。", en: "The file's account number ends in {file}; {name} has {held}. Save only if they are the same account." },
  previewCounts: { zh: "新的 {fresh} 笔，账户里已经有的 {exact} 笔，可能重复的 {likely} 笔。", en: "{fresh} new, {exact} already in the account, {likely} possibly repeated." },
  rowExact: { zh: "已经有了", en: "Already in" },
  rowLikely: { zh: "可能重复", en: "Possibly repeated" },
  rowAlsoNew: { zh: "这笔是新的，也存", en: "This one is new: save it too" },
  uncategorized: { zh: "未分类", en: "Uncategorized" },
  previewSave: { zh: "存进保险库（{n} 笔）", en: "Save into the vault ({n})" },
  previewNothing: { zh: "没有新的交易要存。", en: "There's nothing new to save." },
  previewCancel: { zh: "不存了", en: "Don't save" },
  saveWrongAccount: { zh: "这份账单的货币和这个账户的不一样。", en: "The statement's currency isn't this account's." },
  saveTooBig: { zh: "文件里有一项太长，存不进保险库。", en: "Something in the file is too long to be kept in the vault." },
  saveAgain: { zh: "账户变了，请重新选一次。", en: "The account changed. Please choose again." },
  saving: { zh: "正在存…", en: "Saving…" },
  savedTitle: { zh: "存好了", en: "Saved" },
  notSavedTitle: { zh: "没存上", en: "Not saved" },
  unsureTitle: { zh: "可能没存上", en: "It may not be saved" },
  saved: { zh: "新加了 {added} 笔，跳过了 {skipped} 笔已经有的。", en: "{added} added; {skipped} already in were skipped." },
  savedSent: { zh: "已经送到服务器，你别的设备上也会有。", en: "Sent to the server: your other devices will have it too." },
  savedPending: { zh: "存在这台设备上了，还没送到服务器（{why}），下次打开会再送。", en: "Saved on this device, not yet on the server ({why}). It is sent next time." },
  savedQuota: { zh: "今天能写进服务器的次数用完了（今天清空过的保险库用掉的也算在内）。这份账单先存在这台设备上，明天会送到服务器。", en: "Today's writes to the server are used up (a vault erased today counts toward them). The statement is saved on this device and goes to the server tomorrow." },
  savedUnsure: { zh: "这台设备的存储写不进去（可能空间满了，或者浏览器不让存），这份账单可能没存上。回去看看账户里的笔数，不对就再导入一次：已经存上的不会存两遍。", en: "This device's storage couldn't be written (it may be full, or the browser refused), so the statement may not be saved. Check the account's count, and if it is short, import the file again: what was saved is not saved twice." },
  savedFull: { zh: "保险库满了，这份账单只存在这台设备上，送不到服务器。", en: "The vault is full: the statement is saved on this device only, and can't go to the server." },
  savedLocked: { zh: "保险库锁上了。这份账单存在这台设备上，再打开保险库时会送到服务器。", en: "The vault locked. The statement is saved on this device and goes to the server when you open the vault again." },
  savedGone: { zh: "服务器上已经没有这个保险库了（在别的设备上清空了，或者重新建过），这份账单没存上。", en: "This vault is no longer on the server (it was erased or made anew on another device), so the statement wasn't saved." },
  importDone: { zh: "好了", en: "Done" },
  homeAccounts: { zh: "账户", en: "Accounts" },
  homeAccountLines: { zh: "{n} 笔交易", en: "{n} transactions" },
  homeAccountLast: { zh: "最近一次导入：{at}", en: "Last import: {at}" },
} as const;

export type Key = keyof typeof STRINGS;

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
/** The words for `key` in the page's language, with `{name}` filled in. */
export function t(key: Key, values: Record<string, string | number> = {}): string {
  return STRINGS[key][lang].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""));
}
