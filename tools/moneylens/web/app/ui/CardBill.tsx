// What a card's last statement asks for (src/app/dues.ts): how much, by which day, and the least. Under the card at the
// head of its transactions, and where its statement was just saved; there, several are one list. With it, the day for
// the phone's own calendar, and the person's word that it is paid, which the statements may only say weeks later.
import type { ComponentChildren } from "preact";
import { isPaid, settle, type CardDue } from "../../../src/app/dues";
import { daysFile } from "../../../src/app/ics";
import { daysBetween, type Day } from "../../../src/core/dates";
import { newId } from "../../../src/core/ids";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { DayTile } from "./Ahead";
import { downloadText } from "./aside";
import { amountText } from "./common";
import { heldName } from "./MerchantName";
import { dayText } from "./meters";

/** The calendar reminds this many days before: money from another bank can take as long to get there. */
const AHEAD = 3;

const byDay = (due: CardDue, today: Day): string => t("billBy", { day: dayText(due.by, today) });
/** The least that is still to be paid; none once as much has been. */
const leastOf = (due: CardDue): string | false => due.least !== undefined && due.paid < due.least && t("billLeast", { amount: amountText(due.least - due.paid, due.currency) });

/** Hands the days to the phone's calendar, each with how much is to be paid. */
function keep(dues: readonly CardDue[]): void {
  const events = dues.map((due) => ({ day: due.by, id: newId(), title: t("billCalendar", { name: heldName(due.name) }),
    words: [t("billStill", { amount: amountText(due.left, due.currency) }), leastOf(due)].filter(Boolean).join(getLang() === "zh" ? "，" : ", ") }));
  downloadText(daysFile(events, { before: AHEAD, made: new Date() }), `card-${dues[0]!.by}.ics`, "text/calendar;charset=utf-8");
}

function Row({ due, today, name, facts }: { due: CardDue; today: Day; name: ComponentChildren; facts: readonly (string | false | undefined)[] }) {
  const said = facts.filter((x): x is string => !!x);
  return <div class="ahead-row">
    <DayTile day={due.by} today={today} />
    <span class="ahead-name">{name}{said.length > 0 && <small class="facts">{said.map((x) => <span key={x}>{x}</span>)}</small>}</span>
    <span class="ahead-amount">{amountText(isPaid(due) ? due.owed : due.left, due.currency)}</span>
  </div>;
}

/** `named`: it stands by itself, and says whose it is and the day; under its card, which says both, how long there is. */
export function CardBill({ store, due, today, named, changed }: { store: Store; due: CardDue; today: Day; named?: boolean; changed: () => void }) {
  const paid = isPaid(due), days = daysBetween(today, due.by), id = `bill-${due.id}`;
  const says = paid ? t("billPaid") : named ? byDay(due, today) : days === 0 ? t("billToday") : t("billDays", { n: days });
  return <section class="panel card-bill" aria-labelledby={id}>
    <Row due={due} today={today} name={<><span id={id}>{named ? heldName(due.name) : says}</span>{!named && !paid && <span class="sr-only">{byDay(due, today)}</span>}</>}
      facts={[named && says, !paid && due.paid > 0 && t("billSoFar", { amount: amountText(due.paid, due.currency) }), !paid && leastOf(due), paid && t("billOf", { day: dayText(due.on, today) })]} />
    {(!paid || due.settled) && <div class="row">
      {!paid && <button type="button" class="btn btn-quiet btn-small" onClick={() => keep([due])}>{t("billToCalendar")}</button>}
      <button type="button" class="btn btn-quiet btn-small" onClick={() => { if (settle(store, due, !paid)) changed(); }}>{t(paid ? "billNotPaid" : "billIsPaid")}</button>
    </div>}
  </section>;
}

/** Those of several statements saved at once, soonest first, and all their days in one file. */
export function CardBills({ dues, today }: { dues: readonly CardDue[]; today: Day }) {
  const one = new Set(dues.map((due) => due.currency)).size === 1;
  return <section class="panel card-bill" aria-labelledby="bills-title">
    <div class="panel-head"><h2 class="sub" id="bills-title">{t("billsTitle", { n: dues.length })}</h2>{one && <span class="ahead-amount">{amountText(dues.reduce((sum, due) => sum + due.left, 0), dues[0]!.currency)}</span>}</div>
    <ul class="ahead-list">{dues.map((due) => <li key={due.id}><Row due={due} today={today} name={heldName(due.name)} facts={[byDay(due, today), leastOf(due)]} /></li>)}</ul>
    <div class="row"><button type="button" class="btn btn-quiet btn-small" onClick={() => keep(dues)}>{t("billsToCalendar")}</button></div>
  </section>;
}
