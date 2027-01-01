// What friends pay back (src/app/paidback.ts; ACC-10): the line that money which came is for, pressed among the likeliest
// (the quick sort offers them where one is likely; a line's own panel, always); and, from a line that was paid for
// others too, the money that came for it. What is still to come back of a payment (ACC-11) is said there as well: shared
// by how many, all of it, or a sum; with a sentence that tells the others what each of them owes.
import { useState } from "preact/hooks";
import { lineTitle } from "../../../src/app/overview";
import { cameFor, othersOwe, owedFor, paidFor, PEOPLE, sharedBy, shareOf, waiting, type Owed } from "../../../src/app/paidback";
import { counted, type Shown } from "../../../src/app/transactions";
import { parseAmount, toDecimalString } from "../../../src/core/amounts";
import type { Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { DayTile } from "./Ahead";
import { amountText, Note, sentences } from "./common";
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
  return <ul class="ahead-list">{owed.map(({ row, ways, left, waited }) => <Row key={row.txn.id} row={row} today={today} own={own} press={() => pick(row)}
    said={waited ? t("waitThis", { left: amountText(waited, counted(row).currency) }) : left < -row.txn.amount && !row.told ? t("backSoFar", { amount: amountText(-row.txn.amount - left, row.account.currency) }) : ways === 1 ? t("backWhole") : ways ? t("backWays", { n: ways, amount: each }) : undefined} />)}</ul>;
}

/** What a line says of it under its name: what it was for, or what came back of it and what was the person's own. */
export function paidWords(store: Store, row: Shown, today: Day, own: ReadonlySet<string>): string | null {
  const owed = paidFor(store, row);
  if (owed) return t("backFor", { day: dayText(owed.txn.posted, today), name: merchantText(nameOf(owed), own) });
  const share = row.txn.amount < 0 ? shareOf(store, row) : null, { currency } = counted(row), money = (amount: number): string => amountText(amount, currency), wait = waiting(store).get(row.txn.id);
  if (wait?.left) return t(wait.came ? "waitRest" : "waitAll", { back: money(wait.came), left: money(wait.left) });
  if (wait?.shop) return t("waitShop", { back: money(wait.came), day: dayText(wait.shop.txn.posted, today) });
  return share && t(share.own > 0 ? "backShare" : "backAll", { back: amountText(share.back, currency), own: amountText(share.own, currency) });
}

/** So many are a press away; for more there is "more". */
const FEW = 6;

/** What is to come back of a payment: by how many it was shared, all of it, or a sum of its own. `wait`: what the person says; null, nothing. */
function ToCome({ store, row, today, own, wait }: { store: Store; row: Shown; today: Day; own: ReadonlySet<string>; wait: (owed: number | null) => boolean }) {
  const { txn, account: { currency } } = row, cost = -txn.amount, people = sharedBy(row), whole = txn.owed === cost, open = waiting(store).get(txn.id);
  const [more, setMore] = useState(people > FEW), [sum, setSum] = useState<string | null>(txn.owed !== undefined && !people && !whole ? toDecimalString(txn.owed, currency) : null);
  const [wrong, setWrong] = useState(false), [told, setTold] = useState(false);
  const money = (amount: number): string => amountText(amount, currency), id = `wait-${txn.id}`;
  const say = (owed: number | null): void => { setSum(null); setWrong(false); setTold(false); wait(owed); };
  const chip = (on: boolean, label: string, owed: number) => <button type="button" class="btn chip btn-small" aria-pressed={on} onClick={() => say(on ? null : owed)}>{label}</button>;
  const each = Math.round(cost / (people || 1)), words = people ? t("waitSay", { day: dayText(txn.date ?? txn.posted, today), name: merchantText(nameOf(row), own), cost: money(cost), n: people, each: money(each) }) : "";
  // (on a phone it goes straight to whoever it is for; on a computer it is copied, to be pasted)
  const sends = typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
  const tell = async (): Promise<void> => {
    try {
      if (sends) return await navigator.share({ text: words });
      await navigator.clipboard.writeText(words);
      setTold(true);
    } catch { /* (put away without sending, or not allowed: the words are there to be read) */ }
  };
  return <div class="to-come">
    <p class="field-label" id={id}>{t("waitHowMuch")}</p>
    <div class="chips" role="group" aria-labelledby={id}>
      {Array.from({ length: (more ? PEOPLE : FEW) - 1 }, (_, i) => i + 2).map((n) => <span key={n}>{chip(people === n, t("waitN", { n }), othersOwe(cost, n))}</span>)}
      {!more && <button type="button" class="btn chip btn-small" onClick={() => setMore(true)}>{t("waitMore")}</button>}
      {chip(whole, t("waitWhole"), cost)}
      <button type="button" class="btn chip btn-small" aria-pressed={sum !== null} onClick={() => { setSum(sum === null ? "" : null); setWrong(false); }}>{t("waitSome")}</button>
    </div>
    {sum !== null && <form class="field" onSubmit={(e) => {
      e.preventDefault();
      const owed = parseAmount(sum, currency);
      if (owed === null || owed <= 0 || owed > cost || !wait(owed)) setWrong(true);
    }}>
      <label class="field-label" for={`${id}-sum`}>{t("waitSum")}</label>
      <div class="line-note-row">
        <input id={`${id}-sum`} inputMode="decimal" autoComplete="off" value={sum} maxLength={40} aria-invalid={wrong} aria-describedby={wrong ? `${id}-wrong` : undefined} onInput={(e) => { setSum(e.currentTarget.value); setWrong(false); }} />
        <button type="submit" class="btn btn-primary btn-small">{t("waitSave")}</button>
      </div>
      {wrong && <p class="hint" role="alert" id={`${id}-wrong`}>{t("waitWrong", { cost: money(cost) })}</p>}
    </form>}
    {open && <p class="hint" role="status">{sentences((people ? t("waitEach", { each: money(each) }) : "") + (open.left ? t("waitLeft", { left: amountText(open.left, counted(row).currency) }) : t("waitDone")), ...(open.left ? [t("waitHow")] : []))}</p>}
    {words && !!open?.left && <div class="to-come-say"><p>{words}</p><button type="button" class="btn btn-quiet btn-small" onClick={() => void tell()}>{t(sends ? "waitSend" : "waitCopy")}</button></div>}
    {told && <Note tone="done">{t("waitCopied")}</Note>}
    {!!open?.left && <button type="button" class="link-btn" onClick={() => say(null)}>{t("waitStop")}</button>}
  </div>;
}

/** In a line's panel: of money that came, which line it is for; of a line that was paid, what is to come back of it, and what has. `say`: what this money is for; null, for none. */
export function PaidBack({ store, row, today, own, say, wait }: { store: Store; row: Shown; today: Day; own: ReadonlySet<string>; say: (came: string, owed: string | null) => void; wait: (owed: number | null) => boolean }) {
  if (row.txn.amount > 0) {
    const owed = owedFor(store, row).slice(0, SHOWN);
    return <div>
      <p class="hint">{t(owed.length ? "backAskHint" : "backNone")}</p>
      {owed.length > 0 && <OwedRows owed={owed} came={row} today={today} own={own} pick={(one) => say(row.txn.id, one.txn.id)} />}
    </div>;
  }
  const share = shareOf(store, row), came = cameFor(store, row).slice(0, SHOWN);
  return <div>
    <ToCome store={store} row={row} today={today} own={own} wait={wait} />
    {share && <ul class="ahead-list">{share.lines.map((line) => <Row key={line.txn.id} row={line} today={today} own={own} said={t("backTakeOff")} press={() => say(line.txn.id, null)} />)}</ul>}
    {came.length > 0 ? <p class="hint">{t("backCameHint")}</p> : !share && row.txn.owed === undefined && <p class="hint">{t("backNoneCame")}</p>}
    {came.length > 0 && <ul class="ahead-list">{came.map((line) => <Row key={line.txn.id} row={line} today={today} own={own} press={() => say(line.txn.id, row.txn.id)} />)}</ul>}
  </div>;
}
