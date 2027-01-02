/**
 * 怎么用: what 两清's own manual says (Steve, 2026-12-25: 做一个 user manual 来给新用户引导该怎么用这个软件，介绍每个功能的用法、
 * 目的), in Chinese and English side by side. It comes to a phone only with its page (Manual.tsx), so it isn't in words.ts.
 *
 * What is on a button is quoted, 「记一笔」 in Chinese and “Add expense” in English, letter for letter as words.ts has it:
 * tests/split-manual.test.ts looks each one up, so a button renamed without its line here is found. Nothing else is quoted
 * like that. A picture is named by its shot (scripts/split_manual_shots.ts).
 */
import type { T } from "../i18n";

export type Topic = {
  /** in the page's address: /split/guide#cover */
  id: string;
  name: T;
  /** what it is for: said before it is opened, too */
  why: T;
  how: T[];
  /** worth knowing, and no step */
  note?: T;
  /** pictures, in the order of the steps */
  shots?: string[];
};
export type Part = { id: string; name: T; topics: Topic[] };

export const LEAD = {
  title: { zh: "两清怎么用", en: "How All Square works" },
  body: { zh: "一起花的钱，谁先付了都记下来。最后算好谁给谁转多少，转几笔就两清。", en: "Note who paid for what. At the end it works out who pays whom, in as few transfers as it can." },
  quick: { zh: "三步就会", en: "Three steps" },
  steps: [
    { zh: "开账本，叫朋友", en: "Start a ledger, add friends" },
    { zh: "谁付了，记一笔", en: "Note down who paid" },
    { zh: "看结清，照着转", en: "Settle up, pay what it says" },
  ],
  /** on the picture a chat shows with its link (scripts/split_cards.ts) */
  card: { zh: "每个功能怎么点，一步一步，都有图。", en: "Every feature, step by step." },
  what: { zh: "想做什么？", en: "What do you want to do?" },
  how: { zh: "怎么用", en: "How to" },
  asks: { zh: "常见问题", en: "Questions" },
  try: { zh: "开一个试试", en: "Start one now" },
  send: { zh: "发给朋友", en: "Send to a friend" },
  sent: { zh: "链接复制好了，贴给朋友就行", en: "Link copied. Paste it to a friend" },
  notSent: { zh: "没复制上，再点一次", en: "Not copied. Try again" },
} satisfies Record<string, T | T[]>;
/** Who is in the three little pictures. */
export const CAST: T[] = [
  { zh: "小北", en: "Kevin" },
  { zh: "小美", en: "Emma" },
  { zh: "阿杰", en: "Leo" },
];

export const GUIDE: Part[] = [
  {
    id: "begin",
    name: { zh: "开始", en: "Start" },
    topics: [
      {
        id: "start",
        name: { zh: "开一个账本", en: "Start a ledger" },
        why: { zh: "一次聚餐、一趟旅行、一起合租，各开一本，花的钱都记在里面。", en: "One for a dinner, a trip or a shared flat. Everything spent goes in it." },
        how: [
          { zh: "在两清的首页点「开一个账本」。", en: "On the first page, tap “Start a ledger”." },
          { zh: "写上账本叫什么、你的名字，再加上朋友的名字。朋友可以先不写。", en: "Give it a name, add yours, then your friends'. You can leave them for later." },
          { zh: "点「开账本」就好了。", en: "Tap “Start the ledger”, and that's it." },
        ],
        note: { zh: "不用登录也能开。登录以后，换了手机账本也在。", en: "No sign-in needed. Sign in and your ledgers come along to a new phone." },
        shots: ["start"],
      },
      {
        id: "invite",
        name: { zh: "叫朋友进来", en: "Bring friends in" },
        why: { zh: "大家在自己的手机上都能看、都能记，不用你一个人记。", en: "Everyone can see it and add to it on their own phone, so it isn't all on you." },
        how: [
          { zh: "在账目那一页，点头像最后面的「邀请」。", en: "On the ledger's page, tap “Invite” at the end of the faces." },
          { zh: "让朋友扫码，或者点「发给朋友」，把链接发到群里。", en: "Let them scan the code, or tap “Share” and send the link to the group chat." },
          { zh: "朋友点开，点一下自己的名字，就进来了。", en: "They open it, tap their own name, and they're in." },
        ],
        note: { zh: "不用下载，也不用注册。有这条链接的人能看也能改。只想给人看，点同一个地方的「只给看」，发另一条。", en: "Nothing to install, no account. Whoever has the link can see it and change it. To only let people look, tap “View only” in the same place and send that link instead." },
        shots: ["invite", "who"],
      },
      {
        id: "people",
        name: { zh: "加一个人，去掉一个人", en: "Add someone, remove someone" },
        why: { zh: "有人漏了，有人提前走了，随时能改，前面的账也能一起改。", en: "Someone was left out, or left early. Change it at any time, in earlier expenses too." },
        how: [
          { zh: "在账目那一页，点头像上面的人数，大家都在里面。", en: "On the ledger's page, tap the number of people over the faces. Everyone is in there." },
          { zh: "加人：写上名字，点「加上」。前面的账算不算 TA 会问你：点「都算上」，或者「只算以后的」。", en: "To add someone, type a name and tap “Add”. It asks about earlier expenses: tap “Yes, all of them” or “Only from now on”." },
          { zh: "去掉人：点名字后面的垃圾桶。TA 已经在账里的话，点「前面的账也去掉」，或者「前面的留着，以后不算」。", en: "To remove someone, tap the bin beside their name. If they're in on expenses already, tap “Take them out of everything” or “Keep what's there, leave them out from now on”." },
        ],
        note: { zh: "点错了，点下面的「撤销」。付过钱的人，前面的账得留着，只能以后不算。", en: "Wrong one? Tap “Undo” at the bottom. Whoever paid for something stays in what's there, and can only be left out from now on." },
        shots: ["people"],
      },
      {
        id: "again",
        name: { zh: "还是这帮人，再开一本", en: "The same people again" },
        why: { zh: "下次再聚，不用一个一个打名字。", en: "Next time you get together, nobody's name has to be typed again." },
        how: [
          { zh: "开账本的时候，点「和上次一样」，上次那些人就都在了。", en: "While starting a ledger, tap “Same as last time” and everyone from last time is in it." },
          { zh: "只来了几个，就点他们的名字。", en: "Only a few of them this time? Tap their names instead." },
        ],
        note: { zh: "上一本还有人没转，新开的这本会问你要不要一起导入。", en: "If someone still hasn't paid from last time, the new ledger asks whether to import that too." },
        shots: ["again"],
      },
    ],
  },
  {
    id: "record",
    name: { zh: "记账", en: "Record" },
    topics: [
      {
        id: "add",
        name: { zh: "记一笔", en: "Add an expense" },
        why: { zh: "谁先付了钱就记下来，最后才算得清。", en: "Note who paid as you go, so the end is easy." },
        how: [
          { zh: "点「记一笔」，输金额。能用 + 加起来。", en: "Tap “Add expense” and type the amount. The + key adds things up." },
          { zh: "「谁付的」点付钱的人。「分给谁」本来就是所有人，没份的点一下去掉；还没进账本的人，点「加人」。", en: "Under “Paid by”, tap who paid. “Shared by” starts with everyone: tap whoever isn't in on it to take them out. Someone not in the ledger yet? Tap “Add”." },
          { zh: "点「记好了」。", en: "Tap “Save”." },
        ],
        shots: ["add"],
      },
      {
        id: "receipt",
        name: { zh: "拍小票", en: "Snap a receipt" },
        why: { zh: "照片跟着这一笔留着，以后对账有凭据。一次能选好几张，每张记一笔。", en: "The photo stays with the expense, so there's proof later. Pick several at once and each becomes its own." },
        how: [
          { zh: "点「拍小票」，拍一张，或者从相册里选。", en: "Tap “Receipt”, then take a photo or pick some." },
          { zh: "看一眼金额对不对。不对就直接输对的，原来的会换掉。", en: "Check the amounts. If one is off, just type the right one over it." },
          { zh: "点最下面的按钮，全部记上。", en: "Tap the button at the bottom to save them all." },
        ],
        note: { zh: "存照片要登录。会员的金额由 AI 从小票上读，不是会员就自己填一下，照片一样留着。", en: "Photos need a sign-in. For members, AI reads the amount off the receipt. Everyone else types it in, and the photo is kept all the same." },
        shots: ["ways"],
      },
      {
        id: "say",
        name: { zh: "一句话记账", en: "Just say it" },
        why: { zh: "懒得一样一样点，打一句话或者说一句话就行，几笔一起说也行。", en: "Skip the tapping: type or say a sentence, even with several expenses in it." },
        how: [
          { zh: "点「一句话」。", en: "Tap “Say it”." },
          { zh: "打字，或者按键盘上的麦克风说。比如：火鸡 180 我买的，红酒 60 阿杰带的。", en: "Type, or use the microphone on your keyboard. For example: Turkey 180 by me, wine 60 by Leo." },
          { zh: "看一眼读得对不对，再点最下面的按钮。", en: "Check that it was read right, then tap the button at the bottom." },
        ],
        note: { zh: "以前欠的也能说，比如：之前欠小美 20。", en: "Old debts work too, for example: I owe Emma 20." },
        shots: ["say"],
      },
      {
        id: "split",
        name: { zh: "不平分的时候", en: "When it isn't even" },
        why: { zh: "有人带了一家三口，有人只喝了一杯水，按份数或者按金额分更公平。", en: "Someone brought the family, someone only had a coffee. Split by shares or by amounts instead." },
        how: [
          { zh: "记一笔的时候，点「分给谁」。", en: "While adding an expense, tap “Shared by”." },
          { zh: "「按份数」：一家三口就算 3 份。", en: "“Shares”: a family of three counts as 3." },
          { zh: "「按金额」：每个人出多少自己填，没填的人平分剩下的。", en: "“Amounts”: type what each one pays. Whoever you leave blank shares the rest." },
        ],
        shots: ["split"],
      },
      {
        id: "items",
        name: { zh: "谁吃了什么算谁的", en: "Pay for what you had" },
        why: { zh: "一张小票上的菜各点各的，每个人在自己手机上认领，不用心算。", en: "Everyone claims their own dishes off one receipt, each on their own phone. No mental maths." },
        how: [
          { zh: "记一笔的时候，在详情那一行拍一张小票。", en: "While adding an expense, take a photo of the receipt on the details line." },
          { zh: "点「分给谁」，选「按小票」，读出小票上的每一样。", en: "Tap “Shared by”, choose “Items”, and it reads every line of the receipt." },
          { zh: "记好以后，大家点开这一笔，点自己吃了的。没人认领的先由大家平分，税和小费按比例算。", en: "Once it's saved, everyone opens it and taps what they had. What nobody claims is shared for now, and tax and tip follow in proportion." },
        ],
        note: { zh: "读小票上的每一样是会员功能。读出来以后，谁都能认领。", en: "Reading the items is for members. Once they're read, anyone can claim." },
        shots: ["claim"],
      },
      {
        id: "payers",
        name: { zh: "几个人一起付的", en: "More than one person paid" },
        why: { zh: "一顿饭两个人各刷了一半，记一笔就够，不用拆成两笔。", en: "Two people split the bill on two cards? It's still one expense." },
        how: [
          { zh: "记一笔的时候，点「谁付的」。", en: "While adding an expense, tap “Paid by”." },
          { zh: "选「几个人」，填上每个人付了多少。加起来要等于这一笔。", en: "Choose “Several” and type what each one paid. It has to add up to the total." },
        ],
        shots: ["payers"],
      },
      {
        id: "abroad",
        name: { zh: "用别的货币付的", en: "Paid in another currency" },
        why: { zh: "出去玩花了美元、日元，也记在同一本里，自动折算。", en: "Dollars, yen or euros on a trip all go in the same ledger, converted for you." },
        how: [
          { zh: "记一笔的时候，点右上角的货币。", en: "While adding an expense, tap the currency at the top right." },
          { zh: "选付钱用的货币，按今天的汇率折算。汇率想改也能改。", en: "Pick what you paid in. It converts at today's rate, and you can change the rate." },
        ],
        shots: ["abroad"],
      },
      {
        id: "refund",
        name: { zh: "退回来的钱", en: "Refunds" },
        why: { zh: "退房、退票、押金退了，把钱退给每一个摊过的人。", en: "A room, a ticket or a deposit came back. Give everyone their part of it." },
        how: [
          { zh: "记一笔，输退回来多少，再点「详情」，点「更多」。", en: "Add an expense with the amount that came back, tap “Details”, then “More”." },
          { zh: "打开「这是一笔退款」，选钱退给了谁。", en: "Turn on “It's a refund”, and choose who got the money." },
        ],
        shots: ["refund"],
      },
      {
        id: "fix",
        name: { zh: "改、删、再记一笔一样的", en: "Change, delete, repeat" },
        why: { zh: "记错了随时能改。每次都买的东西，不用从头再记。", en: "Mistakes are easy to fix, and what you buy every time needn't be typed again." },
        how: [
          { zh: "点那一笔，就能改。金额不对，直接输新的。", en: "Tap an expense to change it. If the amount is wrong, just type the new one." },
          { zh: "把它往左滑：「再记一笔」照着记一笔一样的，「删除」是删掉。", en: "Slide it to the left: “Record again” makes another like it, and “Delete” removes it." },
          { zh: "删错了，马上点「撤销」。", en: "Deleted the wrong one? Tap “Undo”." },
        ],
        note: { zh: "谁改过什么，右上角 ⋯ 里的「改动记录」都有，三十天里删掉的还能恢复。", en: "“History”, under ⋯ at the top right, has every change, and brings back anything deleted in the last thirty days." },
        shots: ["slide"],
      },
      {
        id: "monthly",
        name: { zh: "房租这样每个月都有的", en: "Rent and other monthly bills" },
        why: { zh: "合租的房租、网费、水电，到日子提醒你，点一下就记上。", en: "Rent, internet, hydro: it reminds you when one is due again, and one tap records it." },
        how: [
          { zh: "备注里写上是什么，比如房租、网费。", en: "Say what it is in the note, like rent or internet." },
          { zh: "下个月到了那天，账目上面会问你一句，点「记上」。", en: "A month later the list asks about it. Tap “Record”." },
        ],
        shots: ["monthly"],
      },
      {
        id: "search",
        name: { zh: "找一笔账", en: "Find an expense" },
        why: { zh: "记得多了，不用一直往下翻。", en: "For when the list gets long and you don't want to scroll." },
        how: [
          { zh: "记到六笔以后，第一天的旁边有一个放大镜，点它。", en: "Once there are six expenses, a magnifying glass appears beside the first day. Tap it." },
          { zh: "搜备注、店名、金额或者谁付的，都能找到。", en: "Search by note, place, amount, or who paid." },
        ],
        shots: ["search"],
      },
    ],
  },
  {
    id: "settle",
    name: { zh: "结清", en: "Settle up" },
    topics: [
      {
        id: "plan",
        name: { zh: "看谁给谁转多少", en: "See who pays whom" },
        why: { zh: "不用每两个人之间互相转。两清算出最少的几笔，照着转就全部两清。", en: "No need for everyone to pay everyone. It finds the fewest transfers that square the whole group." },
        how: [
          { zh: "点上面的「结清」。", en: "Tap “Settle up” at the top." },
          { zh: "图上一条线就是一笔转账：谁给谁，多少钱。下面还有一行一行的。", en: "Each line in the picture is a transfer: from whom, to whom, how much. The same is listed below." },
          { zh: "用 e-\u2060Transfer、微信或者支付宝转过去。", en: "Pay by e-\u2060Transfer, or whatever you both use." },
        ],
        note: { zh: "两清只算账，不经手钱。", en: "All Square only does the sums. It never touches the money." },
        shots: ["settle"],
      },
      {
        id: "why",
        name: { zh: "为什么我要付这么多？", en: "Why do I owe this much?" },
        why: { zh: "每个人付了多少、摊了多少，一笔一笔都写着，谁都能自己对。", en: "What everyone paid and what their share is, line by line, so anyone can check it for themselves." },
        how: [
          { zh: "在结清里点开你要转的那一笔，看「怎么算出来的」：有你的账单都在，谁付的、几个人分、你那份多少，加起来就是这个数。", en: "Open your transfer on the settle-up page and look at “How it adds up”: every bill you're in on, who paid, how many split it and your part, down to this very sum." },
          { zh: "点一个人的头像也看得到，账目里的、结清那张图上的都行，上面还有一共「付了」多少、「摊」了多少。", en: "It's on a person's face too, on the ledger's page and in the picture, with how much they “Paid” and their “Share” at the top." },
          { zh: "想看自己一共要付多少，看你该给、该收下面那一行，替别人付的、替大家垫的都算在里面。", en: "What you pay in all is on the line under what you owe or are owed, with what you pay for someone else and what you laid out for the rest in it." },
        ],
        note: { zh: "两个人合在一起付的，先各算各的，再合起来。", en: "When one of you pays for the other, each is added up first, then the two together." },
        shots: ["worked", "statement"],
      },
      {
        id: "paid",
        name: { zh: "转完了，标成已转", en: "Mark it as paid" },
        why: { zh: "谁转了、谁还没转，大家一看就知道，不会转两次。", en: "Everyone sees who has paid and who hasn't, and nobody pays twice." },
        how: [
          { zh: "在结清里，点那一笔前面的圆圈，变成对勾就是转过了。", en: "On the settle-up page, tap the circle in front of a transfer. A tick means it's paid." },
          { zh: "标错了，再点一下就撤销。", en: "Ticked the wrong one? Tap it again." },
        ],
        note: { zh: "在图上也行：按住金额，顺着线推到收钱的人那边。", en: "The picture does it too: hold an amount and push it along its line to whoever it's for." },
        shots: ["paid"],
      },
      {
        id: "hub",
        name: { zh: "大家都转给一个人", en: "Everyone pays one person" },
        why: { zh: "人多的时候更省事：每个人只转一笔，都给垫得最多的那个人，他再转给别人。", en: "Easier with a crowd: everybody makes one transfer, to whoever paid the most, and they pass on the rest." },
        how: [
          { zh: "在结清的图下面，选「都转给一个人」。", en: "Under the picture, choose “All to one”." },
          { zh: "想让别人来收，点「换人」。", en: "To have somebody else collect, tap “Change”." },
          { zh: "想定下来，开账本的人打开「锁定这种转法」，别人就只能看，换不了。", en: "To settle on it, whoever started the ledger turns on “Lock this in”. Then the others can see it and can't change it." },
        ],
        shots: ["hub"],
      },
      {
        id: "adjust",
        name: { zh: "改金额", en: "Change an amount" },
        why: { zh: "你们之间还有别的账，比如上次打车你欠他 20，在这一笔里抵掉就行。", en: "You owe each other for something else, say 20 for a taxi last week? Take it off this transfer." },
        how: [
          { zh: "在结清里点开那一笔，点「改金额」。", en: "Open the transfer and tap “Change amount”." },
          { zh: "选「减少」「增加」，或者直接「改成」多少。", en: "Choose “Less” or “More”, or “Set to” an exact amount." },
          { zh: "写一句为什么，不写也行，再点「改好了」。", en: "Say why if you like, then tap “Save”." },
        ],
        note: { zh: "只动你们两个人之间的，别人的不变，也不算进这本一共花了多少。", en: "Only the two of you are affected. Nobody else's amount changes, and it doesn't count as spending." },
        shots: ["transfer", "adjust"],
      },
      {
        id: "cover",
        name: { zh: "替别人付", en: "Pay for others" },
        why: { zh: "情侣、室友、兄妹，一个人愿意把几份一起转了，就不用各转各的。你请客也行，点「全选」。", en: "Couples, flatmates, siblings: one of them pays for everyone, in one transfer. Your treat? Tap “Everyone”." },
        how: [
          { zh: "在账目那一页，点头像上面的「替别人付」。", en: "On the ledger's page, tap “Pay for others” over the faces." },
          { zh: "「谁来付」本来就是你，不是你就换一个。「替谁付」点要替的人，可以点几个，再点「就这样」。", en: "“Who pays” starts with you: tap someone else if it isn't. Under “For whom”, tap everyone it's for, then “Save”." },
          { zh: "从这以后合成一个：一个头像、一个数，该转的一起转，后面记的账也算在一起。想分开，点那个头像，再点「拆开」。", en: "From then on you count as one: one face, one sum, one transfer, for whatever is added later too. To undo it, tap that face, then “Split up”." },
        ],
        note: { zh: "点一个人的头像，或者结清里的一笔，也有「代付」，选谁替 TA 付。他们之间还不还，自己商量，这里不记。", en: "There's “Pay for someone” on a person's face and on a transfer too: pick who pays for them. Whether it's paid back is up to them. It isn't kept here." },
        shots: ["cover"],
      },
      {
        id: "pay",
        name: { zh: "放上你的收款方式", en: "Say how to pay you" },
        why: { zh: "朋友转钱给你的时候，点一下就能复制你的邮箱，或者直接扫你的收款码。", en: "When a friend pays you, your e-\u2060Transfer email is one tap to copy, or they scan your payment code." },
        how: [
          { zh: "在账目里点自己的头像，点「改名字、收款方式」。", en: "Tap your own face on the ledger's page, then “Change name or how they're paid”." },
          { zh: "填上收 e-\u2060Transfer 的邮箱或电话。微信、支付宝的收款码也能放上去。", en: "Type the email or phone you take e-\u2060Transfers at. WeChat, Alipay and PayPal codes can go there too." },
        ],
        note: { zh: "只有账本里的人看得到，查看链接里没有。", en: "Only people in the ledger see it. It isn't on the view-only link." },
        shots: ["person"],
      },
      {
        id: "poster",
        name: { zh: "把结果发到群里", en: "Send the result to the group" },
        why: { zh: "一张图写清楚谁给谁多少，没打开过两清的人也看得懂。", en: "One picture says who pays whom, clear even to someone who has never opened All Square." },
        how: [
          { zh: "在结清最下面，点「发结清图」。", en: "At the bottom of the settle-up page, tap “Send picture”." },
          { zh: "点「发给朋友」选微信群，或者长按图片存下来。不想发图，就「复制成文字」。", en: "Tap “Share” and pick the chat, or press and hold the picture to save it. Rather send words? “Copy as text”." },
        ],
        note: { zh: "全部转完以后，这个按钮会变成「发两清图」，留个纪念。", en: "Once everything is paid, the button turns into “Send All Square”, a picture to remember it by." },
        shots: ["poster"],
      },
      {
        id: "look",
        name: { zh: "给大家看，但不让改", en: "Let people look, not change" },
        why: { zh: "想让大家看到每一笔花在哪，又不想账被改动。", en: "Show everyone where the money went without letting anyone change it." },
        how: [
          { zh: "在结清最下面，点「查看链接」。邀请朋友的那一页上，点「只给看」也一样。", en: "At the bottom of the settle-up page, tap “View link”. “View only”, where you invite friends, leads there too." },
          { zh: "点「发到群里」，或者「复制链接」自己贴。", en: "Tap “Share”, or “Copy link” and paste it." },
          { zh: "大家点开，先选自己是谁。每一笔都写着有没有他、他那份多少，点开看得到小票、谁付的、分给了谁。「结清」里点自己那一笔，看得到是怎么算出来的。", en: "Whoever opens it picks their name. Each expense then says whether it includes them and their part, and a tap on one shows its receipt, who paid and who shared it. Under “Settle up”, their own transfer shows how it adds up." },
        ],
        note: { zh: "大家的收款方式不会给他们看。", en: "How people get paid isn't shown to them." },
        shots: ["look", "looked"],
      },
    ],
  },
  {
    id: "before",
    name: { zh: "上一本没转完", en: "Left from last time" },
    topics: [
      {
        id: "import",
        name: { zh: "导入之前的账单", en: "Import an earlier ledger" },
        why: { zh: "上次还有人没转，不用两本分开算，导入到这一本，和这次的一起转。", en: "Someone still hasn't paid from last time? Bring it into this ledger and settle both at once." },
        how: [
          { zh: "在账目里，点「记一笔」旁边的「导入账单」（有别的账本才会出现）。刚开一本新的，它会自己问你。", en: "On the ledger's page, tap “Import”, next to “Add expense” (it's there once you have another ledger). A ledger you've just started asks you by itself." },
          { zh: "选一本。名字写得不一样的，先问你是不是同一个人，点「是 TA，加进来」或者「不是」。", en: "Pick a ledger. When a name is written differently, it asks whether it's the same person: “Yes, bring it in” or “No”." },
          { zh: "不想导的那几笔点一下去掉，再点最下面的按钮。", en: "Untick anything you don't want, then tap the button at the bottom." },
        ],
        note: { zh: "谁转给谁，和旧的那本一样。导入以后，那本就算清了，谁都不会转两次。不想要了，点开那一笔，点「撤销导入」。", en: "Who pays whom stays as it was in the old ledger, which then counts as settled, so nobody pays twice. Changed your mind? Open that line and tap “Undo import”." },
        shots: ["import"],
      },
      {
        id: "part",
        name: { zh: "有人先把上次的转给你了", en: "Someone paid just the old part" },
        why: { zh: "已经导入了，他又单独转了上次那份，标一下，这次就少算他那么多。", en: "Already imported, and then they pay you for last time by itself. Mark it, and this ledger asks them for that much less." },
        how: [
          { zh: "在账目里，点开从上一本导入的那一笔。", en: "In the list, open the line that was imported." },
          { zh: "点他的那一行，变成对勾就是已转。再点一下就撤销。", en: "Tap their row. A tick means it's paid, and another tap takes it back." },
        ],
        shots: ["part"],
      },
    ],
  },
  {
    id: "remind",
    name: { zh: "提醒和谢谢", en: "Reminders" },
    topics: [
      {
        id: "nudge",
        name: { zh: "催一下还没转的人", en: "Nudge someone" },
        why: { zh: "不好意思开口，话已经替你写好了，客客气气的。", en: "Awkward to ask? The message is already written, and it's a polite one." },
        how: [
          { zh: "在结清里，点开他要转给你的那一笔。", en: "On the settle-up page, open what they owe you." },
          { zh: "点发给他的那个按钮，选微信发出去。「复制这段话」自己贴也行。", en: "Tap the button that sends it to them and pick the chat, or “Copy it” and paste it yourself." },
          { zh: "也能填上邮箱，点「发邮件提醒」，或者用下面的「发短信提醒」。", en: "Or fill in their email and tap “Email a reminder”. “Remind by text” is just below." },
        ],
        note: { zh: "登录以后，邮件由网站替你发，每人一天最多一封。", en: "Signed in, the site sends the email for you, one a day for each person at most." },
        shots: ["remind"],
      },
      {
        id: "everyone",
        name: { zh: "一次提醒所有人", en: "Remind everyone at once" },
        why: { zh: "还有好几个人没转，不用一个一个催。每人一封邮件，只写自己的那份。", en: "Several still haven't paid? Each gets an email with their own part in it, all in one go." },
        how: [
          { zh: "把结清往下滑，点提醒还没转的那一行。", en: "Scroll down the settle-up page and tap the line about whoever hasn't paid." },
          { zh: "填上邮箱，填一次就记住了，再点发送。", en: "Fill in their emails, which are remembered from then on, and send." },
          { zh: "不想发邮件，就点「在群里说一声」。", en: "Rather not email? Tap “Say it in the group chat”." },
        ],
        note: { zh: "发邮件要登录。没登录，在群里说一声也行。", en: "The emails need a sign-in. The message for the group chat doesn't." },
        shots: ["everyone"],
      },
      {
        id: "auto",
        name: { zh: "过几天没转，自动提醒", en: "Automatic reminders" },
        why: { zh: "怕自己忘了催，让两清到日子替你发一封。每人只发一次。", en: "Afraid you'll forget? It sends one for you when the day comes, once for each person." },
        how: [
          { zh: "把结清往下滑，点「过几天没转，自动提醒一次」。", en: "Scroll down the settle-up page and tap “Automatic reminder”." },
          { zh: "选几天以后发。发之前的一天，会先写邮件告诉你。", en: "Choose after how many days. You get an email the day before it goes out." },
        ],
        note: { zh: "要登录。本来是关着的，打开了才会发。", en: "You need to be signed in. It's off until you turn it on." },
        shots: ["auto"],
      },
      {
        id: "thanks",
        name: { zh: "收到钱，自动说谢谢", en: "Say thank you by itself" },
        why: { zh: "朋友转了钱，知道你收到了，心里踏实。", en: "Friends know their money arrived, without you having to write." },
        how: [
          { zh: "把结清往下滑，点「大家的邮箱」，填上。朋友自己也能留。", en: "Scroll down the settle-up page, tap “Everyone's email” and fill them in. Friends can leave their own, too." },
          { zh: "收到钱，点「收到了」。两分钟以后，两清替你发一封谢谢。", en: "When the money comes, tap “I got it”. Two minutes later a thank-you goes out for you." },
        ],
        note: { zh: "要登录。点错了，两分钟里撤销就不发。", en: "You need to be signed in. Tapped it by mistake? Undo it within two minutes and nothing is sent." },
        shots: ["mails"],
      },
      {
        id: "late",
        name: { zh: "过几天没转，加点利息", en: "Late interest" },
        why: { zh: "大家说好几天里转，过了就每天加一点点。要不要开，你们自己商量。", en: "If your group agrees on a deadline, a little is added for every day after it. Entirely up to you." },
        how: [
          { zh: "把结清往下滑，点「过几天没转，加点利息」。", en: "Scroll down the settle-up page and tap “Late interest”." },
          { zh: "选过几天开始、每天加多少，有推荐的。随时能关。", en: "Choose after how many days and how much a day. There's a suggested rate, and you can turn it off any time." },
        ],
        note: { zh: "本来是关着的。打开以后，账本里的人都看得到。", en: "It's off at first. Once it's on, everyone in the ledger can see it." },
        shots: ["late"],
      },
    ],
  },
  {
    id: "ledger",
    name: { zh: "账本", en: "The ledger" },
    topics: [
      {
        id: "world",
        name: { zh: "换小世界", en: "Change the little world" },
        why: { zh: "每个账本都有自己的小世界，用手指能转着看，发出去的图也跟着它。", en: "Every ledger has a little world of its own. Turn it with a finger, and it goes on the pictures you send." },
        how: [
          { zh: "在账目里点一下那个小世界，或者点右上角 ⋯ 里的「换小世界」。", en: "Tap the world on the ledger's page, or “Change the little world” under ⋯ at the top right." },
          { zh: "挑一个喜欢的。", en: "Pick the one you like." },
        ],
        shots: ["world"],
      },
      {
        id: "recap",
        name: { zh: "账本回顾", en: "The recap" },
        why: { zh: "一共花了多少、谁付得最多、钱都花在哪，像翻相册一样看一遍。", en: "How much you spent, who paid the most and where it went, page by page like an album." },
        how: [
          { zh: "点右上角 ⋯ 里的「账本回顾」。", en: "Tap “Recap” under ⋯ at the top right." },
          { zh: "一页一页往后翻，喜欢的那页能发给朋友。", en: "Go through it page by page, and send the one you like." },
        ],
        shots: ["review"],
      },
      {
        id: "menu",
        name: { zh: "搬过来、导出、锁上", en: "Move in, export, lock" },
        why: { zh: "用过 Splitwise 的能整本搬过来；要存底的能导出；都清了能锁上，谁也改不了。", en: "Bring a whole Splitwise group over, export a copy to keep, or lock a settled ledger so nothing changes." },
        how: [
          { zh: "搬过来：开账本的时候，点「从 Splitwise 搬过来」。", en: "Moving in: while starting a ledger, tap “Move in from Splitwise”." },
          { zh: "导出：点右上角 ⋯ 里的「导出账目」，存成表格，Excel 能打开。", en: "Exporting: tap “Export” under ⋯ at the top right for a table that opens in Excel." },
          { zh: "锁上：开账本的人点 ⋯ 里的「锁上账本」，都两清以后章下面也有。之后还能打开。", en: "Locking: whoever started it taps “Lock the ledger” under ⋯, or under the seal once everyone is square, and can open it again." },
        ],
        note: { zh: "邀请链接发错了群，开账本的人点「换邀请链接」，旧的就作废了。", en: "Sent the invite to the wrong chat? Whoever started the ledger taps “Change the link”, and the old one stops working." },
        shots: ["menu"],
      },
    ],
  },
];

export const ASKS: { q: T; a: T }[] = [
  { q: { zh: "要钱吗？", en: "Does it cost anything?" }, a: { zh: "记账、分账、结清都免费，也不限一天记几笔。只有让 AI 读小票是会员功能。", en: "Recording, splitting and settling up are free, with no daily limit. Only having AI read a receipt is for members." } },
  { q: { zh: "要下载 App 吗？", en: "Is there an app to install?" }, a: { zh: "不用，在浏览器里打开 changle.ca/split 就是。想放在手机桌面上，用浏览器菜单里的添加到主屏幕。", en: "No. It's at changle.ca/split in your browser. To keep it on your home screen, use Add to Home Screen in the browser's menu." } },
  { q: { zh: "没有网能记吗？", en: "Does it work with no signal?" }, a: { zh: "能。先记在手机上，有信号了自己发出去。", en: "Yes. It's kept on your phone, and goes out by itself once there's a signal." } },
  { q: { zh: "钱是从两清转的吗？", en: "Does the money go through All Square?" }, a: { zh: "不是。两清只告诉你谁该给谁多少，钱你们自己转。", en: "No. It only tells you who owes whom. You pay each other however you like." } },
  { q: { zh: "谁能看到我的账本？", en: "Who can see my ledger?" }, a: { zh: "只有拿到链接的人。邀请链接能看也能改，查看链接只能看。不想让人再改，开账本的人点右上角 ⋯ 里的「锁上账本」。", en: "Only people with a link. The invite link can see and change it, the view link can only see it. To stop changes, whoever started it taps “Lock the ledger” under ⋯ at the top right." } },
  { q: { zh: "换了手机，账本还在吗？", en: "What if I change phones?" }, a: { zh: "登录过就都在。没登录的话，让朋友把邀请链接再发你一次。", en: "If you've signed in, they're all there. If not, ask a friend to send you the invite link again." } },
  { q: { zh: "一个账本最多几个人？", en: "How many people can be in one ledger?" }, a: { zh: "三十个。", en: "Thirty." } },
];
