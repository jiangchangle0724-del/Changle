// Which statements are missing or ready to bring in, and when each account's next one will be (src/app/statements.ts;
// Steve, 2026-12-20), under the place a file is chosen: each account's last months in a row, so that the one that is not
// here is seen before a word is read. The home says only how many there are, and each card its next day. Where one has just
// been saved, those still to come; and once they are all in, the day of the month on which the next ones are, for the
// person's own calendar to say (src/app/sitting.ts): whoever has to remember to come, sooner or later does not.
import { daysFile } from "../../../src/app/ics";
import { accounts } from "../../../src/app/ledger";
import { remind, remindedOf, sittingOf } from "../../../src/app/sitting";
import { rowOf, type InRow } from "../../../src/app/statementrow";
import { statementsDue, type StatementDue } from "../../../src/app/statements";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { accountColour } from "./Accounts";
import { shortMonth } from "./charts";
import { downloadText } from "./aside";
import { IconCheck, spaced, todayHere } from "./common";
import { Info } from "./Info";
import { standalone } from "./install";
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

/** The calendar says so in the evening: a bank's website and a few minutes are needed for it. */
const EVENING = 19;
const isLate = (s: StatementDue): boolean => s.missing.length > 0 || !!s.behind;

/** The day of each month on which the new ones are all there, and a press that puts it in the person's calendar. */
function Sitting({ store, list, changed }: { store: Store; list: readonly StatementDue[]; changed: () => void }) {
  const today = todayHere(), sitting = sittingOf(list, today, remindedOf(store)?.at);
  if (!sitting) return null;
  const { at, first, kept } = sitting;
  const press = (): void => {
    const id = remind(store, at);
    if (!id) return;
    const names = accounts(store).filter((a) => list.some((s) => s.account === a.id)).map((a) => heldName(a.name)).join(getLang() === "zh" ? "、" : ", ");
    // (an app on the home screen is opened there: a link would open the browser, where nobody is signed in)
    const event = { id, day: first, monthly: true as const, link: !standalone(), title: t("statementsCalendar"), words: t("statementsCalendarFor", { names }) };
    downloadText(daysFile([event], { before: 0, hour: EVENING, made: new Date() }), `statements-${first}.ics`, "text/calendar;charset=utf-8");
    changed();
  };
  return <div class="statement-sitting">
    <p class="hint">{t(kept ? "statementsReminded" : "statementsDay", { day: dayText(first, today) })}</p>
    <button type="button" class="btn btn-quiet btn-small" onClick={press}>{t(kept ? "statementsRemindAgain" : "statementsRemind")}</button>
  </div>;
}

/** Each account's own: its name, its months, and what there is to say of it. */
function Rows({ store, list }: { store: Store; list: readonly StatementDue[] }) {
  const today = todayHere(), held = accounts(store).filter((a) => !a.closed);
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
  return <ul class="statement-list">{list.map((s) => {
    const at = held.findIndex((a) => a.id === s.account), row = rowOf(store, s, SHOWN);
    return <li key={s.account} class={accountColour(at)}>
      <p class="statement-name"><span class="statement-card" aria-hidden="true" /><strong>{heldName(held[at]?.name ?? "")}</strong>
        {isLate(s) ? <span class="wallet-card-due">{t("cardDue")}</span> : s.next && <small>{t("dashStatementNext", { day: shortDay(s.next.ready) })}</small>}</p>
      {row.length > 1 && <Row row={row} />}
      {words(s).map((said) => <p class="hint" key={said}>{said}</p>)}
    </li>;
  })}</ul>;
}

/** Under the place a file is chosen: all of them. */
export function Statements({ store, changed }: { store: Store; changed: () => void }) {
  const list = statementsDue(store, todayHere());
  if (list.length === 0) return null;
  return <section class="panel statements" aria-labelledby="statements">
    <div class="info-head">
      <h2 class="sub" id="statements">{t("dashStatements")}</h2>
      <Info topic="statements" title={t("dashStatements")}>{t("dashStatementsHint")}</Info>
    </div>
    <Rows store={store} list={list} />
    <Sitting store={store} list={list} changed={changed} />
  </section>;
}

/** Where one has just been saved: those still to come, and on to the next of them (`next`); or that they are all in, and when to come back. */
export function StatementsLeft({ store, next, changed }: { store: Store; next: () => void; changed: () => void }) {
  const list = statementsDue(store, todayHere()), late = list.filter(isLate);
  if (list.length === 0) return null;
  return <section class="panel statements" aria-labelledby="statements-left">
    <h2 class="sub" id="statements-left">{t(late.length ? "statementsLeft" : "statementsAll")}</h2>
    {late.length > 0 ? <>
      <Rows store={store} list={late} />
      <button type="button" class="btn btn-quiet btn-block" onClick={next}>{t("statementsGoOn")}</button>
    </> : <Sitting store={store} list={list} changed={changed} />}
  </section>;
}
