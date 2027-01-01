// 说一句: what was spent, said in one breath, in the place of 记一笔's fields (Enter.tsx). Typed, or spoken into the
// phone's own keyboard: each thing stands under the words as the line it will be while they are still being written
// (src/app/say.ts), and a tap on one puts right what was taken wrong. It is read on this device and goes nowhere.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { parseAmount } from "../../../src/core/amounts";
import type { Account } from "../../../src/core/model";
import { addDays, type Day } from "../../../src/core/dates";
import { cardLast, cashThen, enterAll, guessedFor, type PaidWith } from "../../../src/app/entry";
import { bookOf } from "../../../src/app/ledger";
import { toldOn } from "../../../src/app/onemoney";
import { linesSaid, SAY_MAX, type Said } from "../../../src/app/say";
import { offeredFor } from "../../../src/app/usual";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { CategoryPick } from "./CategoryPick";
import { amountText, moneyText, Note, todayHere } from "./common";
import { Swatch } from "./glyphs";
import { heldName } from "./MerchantName";
import { dayText } from "./meters";
import { currencyName, ratesFor } from "./rates";

export type Held = { a: Account; card: string };
/** What the person put right on a line. */
type Put = { category?: string | null; out?: boolean; by?: PaidWith; left?: boolean };
type Row = Said & { key: string; paid: PaidWith; currency: string; /** how much, in the smallest units of `currency`; null where it isn't known */ size: number | null; /** where it was said in another currency than the account's: that */ as?: string; posted: Day; category: string | null; /** goes into the line: it isn't sure by its words alone */ said: string | null; left: boolean };

/** How each was paid, as its chip says it. */
export function ByChips({ by, cash, held, pick }: { by: PaidWith; cash: string; held: readonly Held[]; pick: (by: PaidWith) => void }) {
  return <div class="enter-row">
    <button type="button" class="btn chip" aria-pressed={"cash" in by} onClick={() => pick({ cash })}>{t("cash")}</button>
    {held.map(({ a, card }) => <button type="button" class="btn chip" key={a.id} aria-pressed={"account" in by && by.account === a.id} onClick={() => pick({ account: a.id })}>
      <span class={`enter-dot ${card}`} aria-hidden="true" />{heldName(a.name)}
    </button>)}
  </div>;
}

/** `text`: what has been said so far. `by`: what was paid with where it doesn't say, `cash`: cash in which currency. */
export function Say({ store, text, write, by, choose, cash, main, held, usual, done }: {
  store: Store; text: string; write: (text: string) => void; by: PaidWith; choose: (by: PaidWith) => void; cash: string; main: string;
  held: readonly Held[]; usual: { out: readonly string[]; in: readonly string[] };
  done: (saved: { id: string; account: string; made?: string }[], said: string) => void;
}) {
  const today = todayHere(), zh = getLang() === "zh", book = bookOf(store);
  const named = (id: string | null): string => { const c = book.categories.find((one) => one.id === id); return c ? (zh ? c.zh : c.en) : t("overviewUnsorted"); };
  const cashName = (currency: string): string => (currency === main ? t("cash") : t("cashIn", { currency: zh ? currencyName(currency) : currency }));
  const [put, setPut] = useState<Record<string, Put>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [failed, setFailed] = useState<"amount" | "rest" | null>(null);
  const [rates, redraw] = useState(0);
  const field = useRef<HTMLTextAreaElement>(null);
  // (at once, while the tap that asked for it still counts as one: only then does an iPhone bring its keyboard up)
  useLayoutEffect(() => { const box = field.current!; box.focus({ preventScroll: true }); box.setSelectionRange(box.value.length, box.value.length); }, []);
  // (it grows with what is said, from whatever it is at the least: Say.css)
  useLayoutEffect(() => { const { style } = field.current!; style.minHeight = "0"; style.height = "auto"; style.height = `${field.current!.scrollHeight}px`; style.minHeight = ""; }, [text]);

  const said = useMemo(() => linesSaid(text, today, held.map(({ a }) => ({ id: a.id, name: a.name }))), [text, today, held]);
  const guesses = useRef(new Map<string, ReturnType<typeof guessedFor>>());
  const rows = useMemo(() => {
    const seen = new Map<string, number>();
    return said.map((one): Row => {
      const n = (seen.get(one.what) ?? 0) + 1, key = `${one.what}#${n}`, mine = put[key] ?? {}, out = mine.out ?? one.out, posted = one.day && one.day < today ? one.day : today;
      seen.set(one.what, n);
      const theirs = one.account ?? (one.last4 && held.find(({ a }) => a.last4 === one.last4)?.a.id) ?? (one.how === "card" ? cardLast(store)?.id : one.how === "alipay" || one.how === "wechat" ? held.find(({ a }) => a.wallet === one.how)?.a.id : undefined);
      const money = one.currency ?? (one.dollars ? cashThen(store, posted, cash, true) : cash);
      // (「拉面 1200 日元」, where nothing says how: cash in that money, whatever is usual here)
      const paid: PaidWith = mine.by ? ("cash" in mine.by ? { cash: money } : mine.by) : theirs ? { account: theirs } : one.how === "cash" || "cash" in by || (one.currency !== undefined && one.currency !== held.find(({ a }) => a.id === by.account)?.a.currency) ? { cash: money } : by;
      const account = "account" in paid ? held.find(({ a }) => a.id === paid.account)?.a : undefined, currency = account?.currency ?? money, as = account && one.currency && one.currency !== currency ? one.currency : undefined;
      const amount = one.amount === undefined ? null : parseAmount(one.amount, as ?? currency), size = amount === null || amount === 0 ? null : as ? toldOn(amount, as, currency, posted) : amount;
      const asked = `${out} ${one.what}`;
      if (!guesses.current.has(asked)) guesses.current.set(asked, guessedFor(store, one.what, out ? -1 : 1, posted));
      const guess = guesses.current.get(asked)!;
      return { ...one, key, out, posted, paid, currency, size, ...(as ? { as } : {}), category: mine.category !== undefined ? mine.category : guess?.category ?? null, said: mine.category !== undefined ? mine.category : guess && !guess.sure ? guess.category : null, left: !!mine.left };
    });
  }, [said, put, by, cash, held, rates]);
  const ready = rows.filter((row) => row.size && !row.left), waits = rows.filter((row) => !row.size && !row.left).length, one = rows.find((row) => row.key === open);
  const sums = new Map<string, number>();
  for (const row of ready) sums.set(row.currency, (sums.get(row.currency) ?? 0) + (row.out ? -row.size! : row.size!));
  const sum = sums.size === 1 && ready.length > 1 ? [...sums][0]! : null;

  // (another country's money: what that is in an account's own, once its day's rate is here)
  const abroad = rows.filter((row) => row.as).map((row) => row.posted).sort().join();
  useEffect(() => {
    if (!abroad) return;
    const again = (): void => redraw((n) => n + 1);
    addEventListener("rates", again);
    for (const day of new Set(abroad.split(","))) void ratesFor(store, day);
    return () => removeEventListener("rates", again);
  }, [abroad]);

  const right = (key: string, to: Put): void => { setPut((now) => ({ ...now, [key]: { ...now[key], ...to } })); setFailed(null); };
  function keep(): void {
    if (!ready.length) { setFailed("amount"); field.current?.focus(); return; }
    const result = enterAll(store, ready.map((row) => ({
      line: { by: row.paid, posted: row.posted, amount: row.out ? -row.size! : row.size!, description: row.what || (row.category ? named(row.category) : t("cash")), category: row.said, note: "" }, cash: cashName(row.currency),
    })), today);
    if (!result.ok) { setFailed("rest"); return; }
    const [first] = ready;
    done(result.saved, ready.length === 1 ? t("enterSaved", { what: first!.what || named(first!.category), amount: amountText(first!.size!, first!.currency) })
      : sum ? t("saySaved", { n: ready.length, amount: amountText(Math.abs(sum[1]), sum[0]) }) : t("saySavedMixed", { n: ready.length }));
  }
  const dayOf = (day: Day): string => (day === today ? t("enterToday") : day === addDays(today, -1) ? t("enterYesterday") : dayText(day, today));
  const unsaid = rows.some((row) => !row.how && !row.account && !put[row.key]?.by);

  return <>
    <div class="say">
      <label class="sr-only" for="say-text">{t("sayLabel")}</label>
      <textarea id="say-text" ref={field} rows={1} maxLength={SAY_MAX} value={text} placeholder={t("sayExample")} autoComplete="off" autoCapitalize="off" aria-describedby={rows.length ? undefined : "say-hint"} aria-invalid={failed === "amount"}
        onInput={(e) => { write(e.currentTarget.value); setFailed(null); }} />
      {/* (gone once there is something under it: a phone's keyboard leaves room for two lines or three) */}
      {!rows.length && <p class="hint" id="say-hint">{t("sayHint")}</p>}
      {failed === "amount" && <p class="enter-wrong" role="alert">{t("enterNoAmount")}</p>}
    </div>
    {!rows.length && <div class="say-ideas" role="group" aria-label={t("sayTry")}>
      <p class="field-label">{t("sayTry")}</p>
      {(["sayIdea", "sayIdeaCash", "sayIdeaBack"] as const).map((key) => <button type="button" class="say-idea" key={key} onClick={() => { write(t(key)); field.current?.focus({ preventScroll: true }); }}>{t(key)}</button>)}
    </div>}
    {rows.length > 0 && <ul class="say-lines">
      {rows.map((row) => <li class={`say-line${row.left ? " is-left" : ""}`} key={row.key}>
        <button type="button" class="say-head" aria-expanded={open === row.key} onClick={() => { field.current?.blur(); setOpen(open === row.key ? null : row.key); }}>
          <Swatch category={row.category} />
          <span class="say-what">{row.what || named(row.category)}</span>
          <span class={`amount${row.out ? "" : " is-in"}`}>{row.size ? moneyText(row.out ? -row.size : row.size, row.currency) : row.as && row.amount ? t("sayNoRate") : t("sayNoAmount")}</span>
          <span class="facts">
            <span>{dayOf(row.posted)}</span>
            <span>{"cash" in row.paid ? cashName(row.currency) : heldName(held.find(({ a }) => "account" in row.paid && a.id === row.paid.account)?.a.name ?? "")}</span>
            <span>{row.left ? t("shotLeft") : named(row.category)}</span>
          </span>
        </button>
        {one === row && <div class="say-right">
          <div class={`enter-way${row.out ? "" : " is-in"}`} role="group" aria-label={t("ledgerDirection")}>
            <button type="button" aria-pressed={row.out} onClick={() => right(row.key, { out: true, category: undefined })}>{t("enterOut")}</button>
            <button type="button" aria-pressed={!row.out} onClick={() => right(row.key, { out: false, category: undefined })}>{t("enterIn")}</button>
          </div>
          <CategoryPick legend={t("ledgerCategory")} usual={row.out ? usual.out : usual.in} groups={offeredFor(store, row.out ? -1 : 1)} current={row.category} pick={(id) => right(row.key, { category: id === row.category ? null : id })} />
          <fieldset class="enter-by"><legend class="field-label">{t(row.out ? "enterPaid" : "enterInto")}</legend><ByChips by={row.paid} cash={cash} held={held} pick={(to) => right(row.key, { by: to })} /></fieldset>
          <button type="button" class="link-btn" onClick={() => { right(row.key, { left: !row.left }); setOpen(null); }}>{t(row.left ? "shotTake" : "shotLeave")}</button>
        </div>}
      </li>)}
    </ul>}
    {unsaid && held.length > 0 && <fieldset class="enter-by"><legend class="field-label">{t("sayBy")}</legend><ByChips by={by} cash={cash} held={held} pick={choose} /></fieldset>}
    {failed === "rest" && <Note tone="error">{t("ledgerEntryInvalid")}</Note>}
    <div class="enter-save">
      <p class="say-sum" role="status">{ready.length > 0 && waits > 0 && <span>{t("sayWaits", { n: waits })}</span>}{sum && <span>{t("saySum", { amount: amountText(Math.abs(sum[1]), sum[0]) })}</span>}</p>
      <button type="button" class="btn btn-primary btn-lg btn-block" onClick={keep}>{ready.length > 1 ? t("saySave", { n: ready.length }) : t("ledgerEnterSave")}</button>
    </div>
  </>;
}
