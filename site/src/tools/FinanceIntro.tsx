import { CalendarClock, ChartPie, Coins, Download, FileSpreadsheet, HandCoins, KeyRound, LockKeyhole, Luggage, MessageCircleQuestion, Play, ShieldCheck, Tags, Target, type LucideIcon } from "lucide-react";
import { MONEY } from "./financeDoor";

type Point = { icon: LucideIcon; zhName: string; enName: string; zh: string; en: string };

/** What it does: only what MoneyLens does today (what is live: docs/status/moneylens.md). */
const DOES: readonly Point[] = [
  { icon: FileSpreadsheet, zhName: "导入账单", enName: "Import statements", zh: "银行网站的 PDF、CSV、Excel、OFX/QFX 都能读，没有下载的，在网页上选中、复制过来也行。纸质的拍张照，手机银行、支付宝、微信里的截个图。几张卡、几个月的一次选好，是哪个账户它自己认。每个月账单都出来了，手机日历提醒你。", en: "PDF, CSV, Excel and OFX/QFX files from your bank's website, or the page itself, copied and pasted. On paper: take a photo. In your bank's app, Alipay or WeChat Pay: take a screenshot. Pick several cards and months at once, and it works out which account each one is for. Once a month, when they are all out, your phone's calendar reminds you." },
  { icon: Coins, zhName: "现金和外币", enName: "Cash and other currencies", zh: "付了现金，说一句「昨天火锅 86.5，奶茶 6」就记好，或者拍张小票。人民币、美元按当天央行的汇率换成加元，合在一起算。", en: "Paid in cash? Say it: \"dinner yesterday 86.50, bubble tea 6\". Or snap the receipt. Yuan and US dollars are turned into Canadian dollars at the central bank's rate for that day, and counted together." },
  { icon: Tags, zhName: "自动分类", enName: "Filed by itself", zh: "认得的商家自动分好。分错了改一次，以后同样的都照着分。", en: "Merchants it knows are filed for you. Correct one once, and the same ones follow from then on." },
  { icon: ChartPie, zhName: "一眼看清", enName: "Clear at a glance", zh: "这个月花了多少、还能花多少、钱去了哪、哪些每个月都在扣、接下来哪天进账哪天扣钱。说过取消了的又扣了，马上告诉你。", en: "What this month came to, what is left to spend, where it went, what is charged every month, and which days pay comes in and bills go out. Something you cancelled takes money again? It says so." },
  { icon: HandCoins, zhName: "AA、退款、报销", enName: "Shared, refunded, expensed", zh: "替朋友付的饭钱、等着的退款、公司该报销的，还差多少一直记着。钱到了，就从那一笔里减掉，不算收入。", en: "Dinner you paid for friends, a return, a work expense: it keeps count of what is still to come back. When it comes, it comes off what you paid, and isn't income." },
  { icon: CalendarClock, zhName: "该还的、该报的", enName: "Due days and tax time", zh: "信用卡最晚哪天还、最少还多少，照账单上写的告诉你，还能加到手机日历。到了报税季，房租、学费、医药费、捐款都找好，存成一张表。", en: "When each card is due and the least to pay, straight from its statement, and into your phone's calendar. At tax time, your rent, tuition, medical bills and donations, found and saved as a table." },
  { icon: Luggage, zhName: "旅行", enName: "Trips", zh: "去过哪、几天、一共花了多少，自己从账单里找出来，画在地图上。不用定位。", en: "Where you went, for how long and what it came to, found in your own statements and drawn on a map. It never asks where you are." },
  { icon: MessageCircleQuestion, zhName: "直接问", enName: "Just ask", zh: "「上个月外食花了多少」「谁还没还我钱」，中文英文都行，在你自己的设备上算。", en: "\"How much did I spend on dining last month\", \"who still owes me\". In English or Chinese, worked out on your own device." },
  { icon: Target, zhName: "预算和目标", enName: "Budgets and goals", zh: "每类每月花多少、一个账户存到多少，走到哪一步一眼看到。", en: "How much for each category a month, how much for an account to reach, and how far along each one is." },
  { icon: Download, zhName: "账是你的", enName: "The records are yours", zh: "随时导出成表格，也随时能全部清空。", en: "Export them to a spreadsheet, or erase them all, at any time." },
];

/** How the records are kept: the same words the app uses for them (D1′, docs/moneylens/account-key.md; no AI is called anywhere). */
const KEEPS: readonly Point[] = [
  { icon: LockKeyhole, zhName: "加密存着", enName: "Kept encrypted", zh: "账单在你自己的设备上读，存下来的账是加密的。钥匙由服务器另外保管，只在你登录以后用来打开你的账。我们不看你的账。", en: "Statements are read on your own device, and what is stored is encrypted. The key is kept by the server, apart from the records, and is used only to open them once you have signed in. We don't look at your records." },
  { icon: ShieldCheck, zhName: "不给 AI", enName: "Not for AI", zh: "不会把你的数据发给 AI。", en: "None of your data is sent to an AI." },
  { icon: KeyRound, zhName: "什么都不用记", enName: "Nothing to remember", zh: "登录 changle.ca 就能打开。所以请保护好你的邮箱。", en: "Signing in to changle.ca opens it. So keep your email account safe." },
];

function Points({ points, zh }: { points: readonly Point[]; zh: boolean }) {
  return (
    <ul className="finance-points">
      {points.map(({ icon: Icon, zhName, enName, zh: z, en }) => (
        <li key={en}>
          <Icon aria-hidden="true" />
          <span className="finance-point">
            <span className="finance-point-name">{zh ? zhName : enName}</span>
            <span>{zh ? z : en}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * changle.ca/tools/finance opened by itself (no nonce: Finance.tsx): what 心里有数 · MoneyLens is, the demo
 * (money.changle.ca/demo: invented money, no sign-in, nothing sent anywhere; `#tour`: whoever comes from here is shown round
 * it), and that it is not open yet.
 * Plain links only: this part reads nothing of the address and takes nobody anywhere by itself.
 */
export function FinanceIntro({ zh }: { zh: boolean }) {
  return (
    <div className="finance-intro">
      {/* (its pictures are drawn by the stylesheet: this page itself loads nothing) */}
      <div className="finance-flower" aria-hidden="true" />
      <h2 className="finance-title">{zh ? "花掉的钱，开成一朵花" : "Your spending, in bloom"}</h2>
      <p className="finance-lead">
        {zh
          ? "把银行账单变成一本看得懂的账，一个月开一朵花。一瓣是花掉的一小笔，颜色是花在哪；一籽是留下的一小笔。"
          : "Your bank statements, turned into a ledger you can read. Every month is a flower: a petal is so much spent, coloured by what it went on, and a seed is so much kept."}
      </p>
      <a className="ui-button ui-button-primary ui-button-lg ui-button-block" href={`${MONEY}/demo#tour`}>
        <span className="ui-button-content">
          <Play aria-hidden="true" />
          {zh ? "看演示" : "Try the demo"}
        </span>
      </a>
      <p className="finance-note">{zh ? "演示不用登录，里面的账都是编的，什么都不会送到服务器。" : "No sign-in. The money in it is invented, and nothing is sent to the server."}</p>
      {/* (whoever has an account there has come to open it: not at the foot of the page) */}
      <a className="finance-open" href={`${MONEY}/`}>
        {zh ? "已经受邀？打开心里有数" : "Invited? Open MoneyLens"}
      </a>
      {/* (the demo's home as it looks) */}
      <div className={zh ? "finance-look finance-look-zh" : "finance-look"} aria-hidden="true" />
      <section aria-labelledby="finance-year">
        <h2 id="finance-year">{zh ? "一年，合成一朵" : "A year, one flower"}</h2>
        <p>
          {zh
            ? "十二月起，看你的一年怎么开出来：花得最多的月份、去得最多的一家、留下了多少。最后那朵能存成图，发给朋友。图上没有金额，除非你想写；也不会有商家的名字。"
            : "From December, watch your year open: the biggest month, the place you went to most, what stayed. The flower at the end is a picture to keep or to send. No amounts on it unless you want them, and never a merchant's name."}
        </p>
        {/* (and the picture it ends with) */}
        <div className={zh ? "finance-year finance-year-zh" : "finance-year"} aria-hidden="true" />
      </section>
      <section aria-labelledby="finance-does">
        <h2 id="finance-does">{zh ? "能做什么" : "What it does"}</h2>
        <Points points={DOES} zh={zh} />
      </section>
      <section aria-labelledby="finance-keeps">
        <h2 id="finance-keeps">{zh ? "账怎么保管" : "How your records are kept"}</h2>
        <Points points={KEEPS} zh={zh} />
      </section>
      <section aria-labelledby="finance-when">
        <h2 id="finance-when">{zh ? "什么时候能用" : "When can I use it?"}</h2>
        <p>
          {zh
            ? "还没开放。现在只有站长自己在用自己的账单试。试得放心了，打算先请一小批人来用。"
            : "Not yet. For now only the site's owner uses it, with his own statements. Once that has gone well, the plan is to invite a small group first."}
        </p>
      </section>
    </div>
  );
}
