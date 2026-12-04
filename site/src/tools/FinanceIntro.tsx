import { ChartPie, Download, FileSpreadsheet, KeyRound, LockKeyhole, Play, ShieldCheck, Tags, Target, type LucideIcon } from "lucide-react";
import { MONEY } from "./financeDoor";

type Point = { icon: LucideIcon; zh: string; en: string };

/** What it does: only what MoneyLens does today (what is live: docs/status/moneylens.md). */
const DOES: readonly Point[] = [
  { icon: FileSpreadsheet, zh: "导入从银行网站下载的账单：CSV、OFX/QFX，部分 PDF 电子账单；是哪个账户，从文件里认。", en: "Import the statements your bank's website gives you: CSV and OFX/QFX files, and some PDF e-statements. It tells from the file which account it is for." },
  { icon: Tags, zh: "给每笔分类；改一次就能变成规则，以后同样的自动分好，没分的可以一笔一笔快快分完。还能拆分、写备注、手记一笔、给商家起名字。", en: "File each line under a category; turn a correction into a rule and the same lines file themselves from then on, and go through the unfiled ones one at a time. Split a line, add a note, enter one by hand, name a merchant." },
  { icon: ChartPie, zh: "看板：一个月的收支、钱花在哪，还有定期扣的订阅和账单；每个月一份小结，每年一张表。", en: "An overview: a month's money in and out, where it went, and the subscriptions and bills that come back; a review of each month, and a table for each year." },
  { icon: Target, zh: "预算和目标：每类每月一个额度，用了多少一眼看到；一个账户要存到多少，可以定日子。", en: "Budgets and goals: an amount for each category a month, and how much of it is used; an amount for an account to reach, by a day if you like." },
  { icon: Download, zh: "随时导出成表格，分类、规则、预算和目标也能导出。", en: "Export to a spreadsheet at any time, and your categories, rules, budgets and goals too." },
];

/** How the records are kept: the same words the app uses for them (D1′, docs/moneylens/account-key.md; no AI is called anywhere). */
const KEEPS: readonly Point[] = [
  { icon: LockKeyhole, zh: "账单在你自己的设备上读。存下来的账是加密的；钥匙由服务器另外保管，只在你登录以后用来打开你的账。我们不看你的账。", en: "Statements are read on your own device. What is stored is encrypted; the key is kept by the server, apart from the records, and is used only to open them once you have signed in. We don't look at your records." },
  { icon: ShieldCheck, zh: "不会把你的数据发给 AI。", en: "None of your data is sent to an AI." },
  { icon: KeyRound, zh: "什么都不用记：登录 changle.ca 就能打开。所以请保护好你的邮箱。", en: "Nothing to remember: signing in to changle.ca opens it. So keep your email account safe." },
];

function Points({ points, zh }: { points: readonly Point[]; zh: boolean }) {
  return (
    <ul className="finance-points">
      {points.map(({ icon: Icon, zh: z, en }) => (
        <li key={en}>
          <Icon aria-hidden="true" />
          <span>{zh ? z : en}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * changle.ca/tools/finance opened by itself (no nonce: Finance.tsx): what 心里有数 · MoneyLens is, the demo
 * (money.changle.ca/demo: invented money, no sign-in, nothing sent anywhere), and that it is not open yet.
 * Plain links only: this part reads nothing of the address and takes nobody anywhere by itself.
 */
export function FinanceIntro({ zh }: { zh: boolean }) {
  return (
    <div className="finance-intro">
      <p className="finance-lead">
        {zh
          ? "把银行账单变成一本看得懂的账：钱花在哪、每个月进出多少、哪些是定期扣的。"
          : "Your bank statements, turned into a ledger you can read: where the money went, what came in and went out each month, and what gets charged again and again."}
      </p>
      <a className="ui-button ui-button-primary ui-button-lg ui-button-block" href={`${MONEY}/demo`}>
        <span className="ui-button-content">
          <Play aria-hidden="true" />
          {zh ? "看演示" : "Try the demo"}
        </span>
      </a>
      <p className="finance-note">{zh ? "演示不用登录，里面的账都是编的，什么都不会送到服务器。" : "No sign-in. The money in it is invented, and nothing is sent to the server."}</p>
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
            ? "还没开放。现在只有站长自己在用自己的账单试。等律师看过隐私政策和条款、安全审查也做完，打算先请一小批人试用。"
            : "Not yet. For now only the site's owner uses it, with his own statements. Once a lawyer has reviewed the privacy policy and terms and a security review is done, the plan is to invite a small group first."}
        </p>
        <a className="finance-open" href={`${MONEY}/`}>
          {zh ? "已经受邀？打开心里有数" : "Invited? Open MoneyLens"}
        </a>
      </section>
    </div>
  );
}
