// What friends pay back (src/app/paidback.ts; ACC-10): the line that money which came is for, pressed among the likeliest
// (the quick sort offers them where one is likely; a line's own panel, always); and, from a line that was paid for
// others too, the money that came for it.
import { lineTitle } from "../../../src/app/overview";
import { cameFor, owedFor, paidFor, shareOf, type Owed } from "../../../src/app/paidback";
import type { Shown } from "../../../src/app/transactions";
import type { Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { DayTile } from "./Ahead";
import { amountText } from "./common";
import { MerchantName, merchantText } from "./MerchantName";
import { dayText } from "./meters";

/** So many are shown: the likeliest come first, and who does not see it among them finds it by its own line. */
const SHOWN = 5;
const nameOf = ({ txn, classified }: Shown): string => classified.merchant ?? lineTitle(txn);

/** A line as it is pressed: its day, whose it is, what there is to say of it, and how much. */
function Row({ row, today, own, said, press }: { row: Shown; today: Day; own: ReadonlySet<string>; said?: string | undefined; press: () => void }) {
  return <li><button type="button" class="ahead-row income-pick" onClick={press}>
    <DayTile day={row.txn.posted} today={today} /><span class="sr-only">{dayText(row.txn.posted, today)}</span>
    <span class="ahead-name"><MerchantName name={nameOf(row)} own={own} />{said && <span class="list-sub">{said}</span>}</span>
    <span class="ahead-amount">{amountText(Math.abs(row.txn.amount), row.account.currency)}</span>
  </button></li>;
}

/** The lines this money can be for. `pick`: the one it is for. */
export function OwedRows({ owed, came, today, own, pick }: { owed: readonly Owed[]; came: Shown; today: Day; own: ReadonlySet<string>; pick: (row: Shown) => void }) {
  const each = amountText(came.txn.amount, came.account.currency);
  return <ul class="ahead-list">{owed.map(({ row, ways, left }) => <Row key={row.txn.id} row={row} today={today} own={own} press={() => pick(row)}
    said={left < -row.txn.amount && !row.told ? t("backSoFar", { amount: amountText(-row.txn.amount - left, row.account.currency) }) : ways === 1 ? t("backWhole") : ways ? t("backWays", { n: ways, amount: each }) : undefined} />)}</ul>;
}

/** What a line says of it under its name: what it was for, or what came back of it and what was the person's own. */
export function paidWords(store: Store, row: Shown, today: Day, own: ReadonlySet<string>): string | null {
  const owed = paidFor(store, row);
  if (owed) return t("backFor", { day: dayText(owed.txn.posted, today), name: merchantText(nameOf(owed), own) });
  const share = row.txn.amount < 0 ? shareOf(store, row) : null, currency = row.told?.currency ?? row.account.currency;
  return share && t(share.own > 0 ? "backShare" : "backAll", { back: amountText(share.back, currency), own: amountText(share.own, currency) });
}

/** In a line's panel: of money that came, which line it is for; of a line that was paid, what came for it. `say`: what this money is for; null, for none. */
export function PaidBack({ store, row, today, own, say }: { store: Store; row: Shown; today: Day; own: ReadonlySet<string>; say: (came: string, owed: string | null) => void }) {
  if (row.txn.amount > 0) {
    const owed = owedFor(store, row).slice(0, SHOWN);
    return <div>
      <p class="hint">{t(owed.length ? "backAskHint" : "backNone")}</p>
      {owed.length > 0 && <OwedRows owed={owed} came={row} today={today} own={own} pick={(one) => say(row.txn.id, one.txn.id)} />}
    </div>;
  }
  const share = shareOf(store, row), came = cameFor(store, row).slice(0, SHOWN);
  return <div>
    {share && <ul class="ahead-list">{share.lines.map((line) => <Row key={line.txn.id} row={line} today={today} own={own} said={t("backTakeOff")} press={() => say(line.txn.id, null)} />)}</ul>}
    <p class="hint">{t(came.length ? "backCameHint" : "backNoneCame")}</p>
    {came.length > 0 && <ul class="ahead-list">{came.map((line) => <Row key={line.txn.id} row={line} today={today} own={own} press={() => say(line.txn.id, row.txn.id)} />)}</ul>}
  </div>;
}
