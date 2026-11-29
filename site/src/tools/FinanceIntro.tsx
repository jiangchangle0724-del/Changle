import { ChartPie, Download, FileSpreadsheet, KeyRound, LockKeyhole, Play, ShieldCheck, Tags, type LucideIcon } from "lucide-react";
import { MONEY } from "./financeDoor";

type Point = { icon: LucideIcon; zh: string; en: string };

/** What it does: only what MoneyLens does today (docs/moneylens/security-assessment.md, 1.12 to 1.15). */
const DOES: readonly Point[] = [
  { icon: FileSpreadsheet, zh: "导入从银行网站下载的账单：CSV、OFX/QFX，部分 PDF 电子账单。", en: "Import the statements your bank's website gives you: CSV and OFX/QFX files, and some PDF e-statements." },
  { icon: Tags, zh: "给每笔分类；改一次就能变成规则，以后同样的自动分好。还能拆分、写备注、手记一笔。", en: "File each line under a category; turn a correction into a rule and the same lines file themselves from then on. Split a line, add a note, enter one by hand." },
  { icon: ChartPie, zh: "看板：一个月的收支、钱花在哪，还有定期扣的订阅和账单，按通常的金额一年大约多少。", en: "An overview: a month's money in and out, where it went, and the subscriptions and bills that come back, with about what they cost a year at their usual amounts." },
  { icon: Download, zh: "随时导出成表格。", en: "Export to a spreadsheet at any time." },
];

/** Yours alone: the same words the app uses for them (VAULT-1, VAULT-5; no AI is called anywhere). */
const KEEPS: readonly Point[] = [
  { icon: LockKeyhole, zh: "账单在你自己的设备上读；存下来的账在你的设备上加密，钥匙只在你的设备上，网站的经营者读不了。", en: "Statements are read on your own device. What is stored is encrypted there, with a key that stays on your devices: the site's operator cannot read it." },
  { icon: ShieldCheck, zh: "不会把你的数据发给 AI。", en: "None of your data is sent to an AI." },
  { icon: KeyRound, zh: "口令和恢复码都丢了，谁也打不开，我们也不行，所以要常导出。", en: "Lose both your passphrase and your recovery code and nobody can open it, us included: export now and then." },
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
        <h2 id="finance-keeps">{zh ? "账是你自己的" : "Yours alone"}</h2>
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
