// Which statements are ready to bring in, and when each account's next one will be (src/app/statements.ts; Steve,
// 2026-12-20), under the place a file is chosen. The home says only how many are ready, and each card its next day.
import { accounts } from "../../../src/app/ledger";
import { statementsDue } from "../../../src/app/statements";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { accountColour } from "./Accounts";
import { todayHere } from "./common";
import { Info } from "./Info";
import { heldName } from "./MerchantName";
import { dayText } from "./meters";

export function Statements({ store }: { store: Store }) {
  const today = todayHere(), held = accounts(store).filter((a) => !a.closed), list = statementsDue(store, today);
  if (list.length === 0) return null;
  const day = (d: string): string => dayText(d, today);
  return <section class="panel statements" aria-labelledby="statements">
    <div class="info-head">
      <h2 class="sub" id="statements">{t("dashStatements")}</h2>
      <Info topic="statements" title={t("dashStatements")}>{t("dashStatementsHint")}</Info>
    </div>
    <ul class="statement-list">{list.map((s) => {
      const at = held.findIndex((a) => a.id === s.account), ready = s.missing.length > 0 || s.behind;
      return <li key={s.account}>
        <span class={`statement-card ${accountColour(at)}`} aria-hidden="true" />
        <span class="statement-words">
          <span>{heldName(held[at]?.name ?? "")}</span>
          <span class="hint">{s.behind ? t("dashStatementBehind", { date: day(s.last) })
            : s.missing.length === 1 ? t("dashStatementReady", { dates: day(s.missing[0]!) })
            : s.missing.length > 3 ? t("dashStatementsMany", { n: s.missing.length, date: day(s.missing[0]!) })
            : s.missing.length > 1 ? t("dashStatementsReady", { n: s.missing.length, dates: s.missing.map(day).join(getLang() === "zh" ? "、" : ", ") })
            : t("dashStatementNext", { date: day(s.next!.end), ready: day(s.next!.ready) })}</span>
        </span>
        {ready && <span class="wallet-card-due">{t("cardDue")}</span>}
      </li>;
    })}</ul>
  </section>;
}
