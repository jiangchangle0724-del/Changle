// Which statements are missing or ready to bring in, and when each account's next one will be (src/app/statements.ts;
// Steve, 2026-12-20), under the place a file is chosen: each account's last months in a row, so that the one that is not
// here is seen before a word is read. The home says only how many there are, and each card its next day.
import { accounts } from "../../../src/app/ledger";
import { rowOf, type InRow } from "../../../src/app/statementrow";
import { statementsDue, type StatementDue } from "../../../src/app/statements";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { accountColour } from "./Accounts";
import { shortMonth } from "./charts";
import { IconCheck, spaced, todayHere } from "./common";
import { Info } from "./Info";
import { heldName } from "./MerchantName";
import { dayText } from "./meters";

/** The last half year of them, and the next. */
const SHOWN = 6;

const shortDay = (day: string): string => spaced(new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`)));

/** An account's statements by their months: here, missing, or the next. (The words under them say the same.) */
function Row({ row }: { row: InRow[] }) {
  return <ol class="statement-row" aria-hidden="true">{row.map(({ end, is }) => <li key={end} class={`is-${is}`}>
    <span>{shortMonth(end.slice(0, 7))}</span>
    {is === "here" ? <IconCheck /> : <small>{t(is === "missing" ? "statementNone" : "statementNext")}</small>}
  </li>)}</ol>;
}

export function Statements({ store }: { store: Store }) {
  const today = todayHere(), held = accounts(store).filter((a) => !a.closed), list = statementsDue(store, today);
  if (list.length === 0) return null;
  const day = (d: string): string => dayText(d, today);
  /** What there is to say of what is missing: the ones in between by the days they cover, then what has ended since the last. */
  const words = (s: StatementDue): string[] => {
    const since = s.missing.filter((d) => d > s.last);
    return [
      ...(s.holes ?? []).map((h) => t(h.ends.length > 1 ? "dashStatementHoles" : "dashStatementHole", { n: h.ends.length, from: day(h.from), to: day(h.to) })),
      s.behind ? t("dashStatementBehind", { date: day(s.last) })
        : since.length === 1 ? t("dashStatementReady", { dates: day(since[0]!) })
        : since.length > 3 ? t("dashStatementsMany", { n: since.length, date: day(since[0]!) })
        : since.length > 1 ? t("dashStatementsReady", { n: since.length, dates: since.map(day).join(getLang() === "zh" ? "、" : ", ") }) : "",
    ].filter(Boolean);
  };
  return <section class="panel statements" aria-labelledby="statements">
    <div class="info-head">
      <h2 class="sub" id="statements">{t("dashStatements")}</h2>
      <Info topic="statements" title={t("dashStatements")}>{t("dashStatementsHint")}</Info>
    </div>
    <ul class="statement-list">{list.map((s) => {
      const at = held.findIndex((a) => a.id === s.account), row = rowOf(store, s, SHOWN);
      return <li key={s.account} class={accountColour(at)}>
        <p class="statement-name"><span class="statement-card" aria-hidden="true" /><strong>{heldName(held[at]?.name ?? "")}</strong>
          {s.missing.length > 0 || s.behind ? <span class="wallet-card-due">{t("cardDue")}</span> : s.next && <small>{t("dashStatementNext", { day: shortDay(s.next.ready) })}</small>}</p>
        {row.length > 1 && <Row row={row} />}
        {words(s).map((said) => <p class="hint" key={said}>{said}</p>)}
      </li>;
    })}</ul>
  </section>;
}
