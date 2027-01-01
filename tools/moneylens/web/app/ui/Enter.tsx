// 记一笔: a line the person writes down themselves, in a sheet over whatever screen they are on: how much, how it was
// paid (cash first, in any currency), what for, filed under. The rest has an answer already: out, today, and what it
// was last time. What was written down before can be entered again with a tap (src/app/entry.ts).
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { classify } from "../../../src/core/classify";
import { addDays } from "../../../src/core/dates";
import { parseAmount, toDecimalString } from "../../../src/core/amounts";
import { RATED } from "../../../src/core/rates";
import { cashThen, enter, enteredBefore, guessedFor, heldAlready, takeOut, type Before, type PaidWith } from "../../../src/app/entry";
import { accounts, bookOf, txns } from "../../../src/app/ledger";
import { moneyOf, toldOn } from "../../../src/app/onemoney";
import { NOTE_MAX } from "../../../src/app/transactions";
import { offeredFor, usualOf } from "../../../src/app/usual";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { accountColour } from "./Accounts";
import { CategoryPick } from "./CategoryPick";
import { amountText, Note, todayHere, useLang } from "./common";
import { Receipt } from "./Dashboard";
import { SIGN } from "./glyphs";
import { MARK } from "./marks";
import { asWorded, heldName } from "./MerchantName";
import { currencyName, ratesFor } from "./rates";
import type { Read } from "./Receipt";
import { Say } from "./Say";
import { parted } from "./sentence";
import { useKeys } from "./keys";
import { useSheet } from "./sheet";
import { Snack } from "./Snack";

/** A currency's sign as the app writes it ("$", "¥", "JP¥"). */
const signOf = (currency: string): string => amountText(0, currency).replace(/[\d.,\s\u00a0]/g, "");
/** `rest`: the others that were saved with it, in one breath (Say.tsx). */
type Saved = { id: string; account: string; made?: string; said: string; rest?: { id: string; made?: string }[] };
/** Words, as they come out of a mouth. */
const SPOKEN = "M20 11.5a7.5 7.5 0 0 1-11 6.6L4.5 19.5l1.2-3.9A7.5 7.5 0 1 1 20 11.5M9 9.8h7M9 13.2h4.5";

/** `initial`: the account whose transactions it was opened from. `told`: what the person has said already, where a question is asked (Ask.tsx). `saved`: who takes it from there; else what was saved is said here, with the way back. */
export function Enter({ store, initial, told, back, saved, changed }: { store: Store; initial?: string; told?: string; back: () => void; saved?: (line: Saved) => void; changed: () => void }) {
  useLang();
  const [done, setDone] = useState<Saved | null>(null);
  const [round, setRound] = useState(0);
  // (a sheet put away takes this with it, unless a line was saved: that is said first)
  const keeping = useRef(false);
  if (!done) return <Sheet key={round} store={store} initial={initial} told={round ? undefined : told} keeping={() => { keeping.current = true; }} back={() => { if (!keeping.current) back(); }}
    saved={(line) => { keeping.current = false; changed(); if (saved && !line.rest) (back(), saved(line)); else setDone(line); }} />;
  return <Snack said={done.said} close={back}>
    <button type="button" onClick={() => { const all = [...[...(done.rest ?? [])].reverse(), done].map((one) => takeOut(store, one)); if (all.some(Boolean)) changed(); back(); }}>{t("ledgerUndo")}</button>
    <button type="button" onClick={() => { setDone(null); setRound(round + 1); }}>{t("enterAgain")}</button>
  </Snack>;
}

function Sheet({ store, initial, told: first, back, keeping, saved }: { store: Store; initial?: string; told?: string; back: () => void; keeping: () => void; saved: (line: Saved) => void }) {
  const today = todayHere(), zh = getLang() === "zh", { main } = moneyOf(store);
  // (worked out once as it opens, so that nothing changes places under the thumb)
  const start = useMemo(() => {
    const all = accounts(store), cash = all.find((a) => a.id === initial && a.wallet === "cash");
    const book = bookOf(store), before = enteredBefore(store, 4);
    // (from an account's own transactions, that account; anywhere else cash, in the currency it was in these last days: who was away is back)
    const by: PaidWith = cash ? { cash: cash.currency } : initial ? { account: initial } : { cash: cashThen(store, today, main) };
    return {
      by, before, held: all.filter((a) => !a.closed).map((a, i) => ({ a, card: accountColour(i) })).filter(({ a }) => a.wallet !== "cash"),
      usual: usualOf(txns(store).map((txn) => ({ txn, classified: classify(txn, book) })), book.categories),
      currencies: [...new Set([main, ...all.map((a) => a.currency), ...RATED])],
    };
  }, []);
  const [by, setBy] = useState(start.by);
  // (the currency cash is in, kept while an account is tried instead)
  const [cash, setCash] = useState("cash" in start.by ? start.by.cash : main);
  const [out, setOut] = useState(true);
  const [amount, setAmount] = useState("");
  const [what, setWhat] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [posted, setPosted] = useState(today);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState<"amount" | "rest" | null>(null);
  /** A receipt that was photographed; and what it says, once it is read. */
  const [slip, setSlip] = useState<{ file: File; read: Read | null } | null>(null);
  /** Said in one breath, in the place of the fields; what was said stays while they are looked at. */
  const [saying, setSaying] = useState(first !== undefined);
  const [words, setWords] = useState(first ?? "");
  const dialog = useRef<HTMLDialogElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const close = useSheet(dialog, back, () => (field.current ?? dialog.current?.querySelector("textarea"))?.focus({ preventScroll: true }));
  useKeys(dialog);

  const currency = "cash" in by ? by.cash : start.held.find(({ a }) => a.id === by.account)?.a.currency ?? main;
  const book = bookOf(store), named = (id: string): string => { const c = book.categories.find((c) => c.id === id); return c ? zh ? c.zh : c.en : id; };
  const parsed = parseAmount(amount, currency), size = parsed === null ? 0 : Math.abs(parsed), signed = out ? -size : size;
  // (what it would be filed under by its name alone, until the person says)
  const guess = useMemo(() => guessedFor(store, what, out ? -1 : 1, today), [what, out, store.changes]);
  const category = picked ?? guess?.category ?? null;
  // (another currency: about what that is in the one everything is told in, once there are rates)
  const [, redraw] = useState(0);
  useEffect(() => {
    if (currency === main) return;
    const again = (): void => redraw((n) => n + 1);
    addEventListener("rates", again);
    void ratesFor(store, posted || today);
    return () => removeEventListener("rates", again);
  }, [currency, posted]);
  const told = currency !== main && size ? toldOn(size, currency, main, posted || today) : null;

  function again(b: Before): void {
    setBy(b.by);
    if ("cash" in b.by) setCash(b.by.cash);
    setOut(b.amount < 0);
    setAmount(toDecimalString(Math.abs(b.amount), b.currency));
    setWhat(b.description);
    setPicked(b.category);
    setFailed(null);
    field.current?.focus({ preventScroll: true });
    field.current?.select();
  }
  /** What a receipt says goes where the person would have written it. What it doesn't say stays as it was. */
  function fill(read: Read): void {
    setSlip((now) => now && { ...now, read });
    if ("why" in read) return;
    const { total, who, day, paid, last4, currency: said, dollars } = read.receipt, cards = start.held.filter(({ a }) => a.kind === "credit");
    const own = start.held.find(({ a }) => (last4 !== undefined && a.last4 === last4) || (paid !== undefined && a.wallet === paid)) ?? (paid !== "card" ? undefined : cards.length === 1 ? cards[0] : start.held.find(({ a }) => "account" in by && a.id === by.account));
    // (paid in another country's money with a card of ours: what that was on its day, once there are rates; the statement has the last word)
    const other = own && said && said !== own.a.currency ? own.a.currency : null, on = day && day < today ? day : today, money = said ?? cashThen(store, on, main, dollars);
    if (own) setBy({ account: own.a.id });
    else { setCash(money); setBy({ cash: money }); }
    if (total !== undefined) setAmount(other ? "" : toDecimalString(total, own?.a.currency ?? money));
    if (other && total !== undefined) void ratesFor(store, on).then(() => { const told = toldOn(total, said!, other, on); if (told !== null) setAmount((now) => now || toDecimalString(told, other)); });
    if (who) setWhat(who);
    if (day) setPosted(day > today ? today : day);
    setOut(true);
    setPicked(null);
    setFailed(null);
  }
  const found = slip?.read && !("why" in slip.read) ? slip.read.receipt : null;
  const held = found?.total === undefined || (found.currency ?? currency) !== currency ? undefined : heldAlready(store, { amount: found.total, currency, day: posted || today });
  function keep(e: Event): void {
    e.preventDefault();
    if (!size) { setFailed("amount"); field.current?.focus(); return; }
    // (with no name it goes by what it was filed under, or else by how it was paid)
    const description = what.trim() || (category ? named(category) : t("cash"));
    const result = enter(store, { by, posted, amount: signed, description, category: picked ?? (guess && !guess.sure ? guess.category : null), note: note ?? "" },
      currency === main ? t("cash") : t("cashIn", { currency: zh ? currencyName(currency) : currency }), today);
    if (!result.ok) { setFailed("rest"); return; }
    const line: Saved = { ...result, said: t("enterSaved", { what: description, amount: amountText(size, currency) }) };
    keeping();
    close(() => saved(line));
  }

  return <dialog class="ask-sheet enter-sheet" aria-labelledby="enter-title" ref={dialog}
    onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
    <form class="ask-content" autoComplete="off" noValidate onSubmit={keep}>
      <div class="sheet-handle" aria-hidden="true" />
      <div class="hero-head">
        <div>
          <h2 id="enter-title" tabIndex={-1}>{t("ledgerEnter")}</h2>
          <p class="hint">{t("enterHint")}</p>
        </div>
        <button type="button" class="btn btn-quiet" aria-label={t("snackClose")} onClick={() => close()}>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <input ref={camera} id="entry-receipt" type="file" accept="image/*" hidden onChange={(e) => {
        const file = e.currentTarget.files?.[0];
        e.currentTarget.value = "";
        if (file) (setSaying(false), setSlip({ file, read: null }));
      }} />
      {slip && !slip.read ? <Receipt file={slip.file} usual={main} read={null} currency={currency} done={fill} stop={() => setSlip(null)} /> : <>
      <div class="enter-row">
        <button type="button" class="btn chip btn-small" onPointerDown={() => void Receipt.preload().catch(() => {})} onClick={() => camera.current?.click()}>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={MARK.camera} /></svg><span>{t("receiptWay")}</span>
        </button>
        <button type="button" class="btn chip btn-small" aria-pressed={saying} onClick={() => setSaying(!saying)}>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={SPOKEN} /></svg><span>{t("sayWay")}</span>
        </button>
        {!saying && start.before.length > 0 && <div class="enter-again" role="group" aria-label={t("enterBefore")}>
          {start.before.map((b) => <button type="button" class="btn chip btn-small" key={b.description} onClick={() => again(b)}>
            <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={SIGN.recurring} /></svg>
            <span>{asWorded(b.description)}</span><strong>{amountText(Math.abs(b.amount), b.currency)}</strong>
          </button>)}
        </div>}
      </div>
      {saying ? <Say store={store} text={words} write={setWords} by={by} choose={setBy} cash={cash} main={main} held={start.held} usual={start.usual} done={(lines, said) => {
        const [line, ...rest] = lines;
        keeping();
        close(() => saved({ ...line!, said, ...(rest.length ? { rest } : {}) }));
      }} /> : <>
      <section class={`enter-amount${out ? "" : " is-in"}`}>
        <div class="enter-way" role="group" aria-label={t("ledgerDirection")}>
          <button type="button" id="entry-out" aria-pressed={out} onClick={() => setOut(true)}>{t("enterOut")}</button>
          <button type="button" id="entry-in" aria-pressed={!out} onClick={() => setOut(false)}>{t("enterIn")}</button>
        </div>
        <div class="enter-figure">
          <label for="entry-amount"><span class="sr-only">{t("ledgerAmount", { currency: currencyName(currency) })}</span><span aria-hidden="true">{signOf(currency)}</span></label>
          <input ref={field} id="entry-amount" inputMode="decimal" enterKeyHint="next" placeholder="0.00" value={amount} maxLength={40} autoComplete="off"
            aria-invalid={failed === "amount"} aria-describedby={failed === "amount" ? "entry-wrong" : undefined} onInput={(e) => { setAmount(e.currentTarget.value); setFailed(null); }} />
          {/* (cash can be in any currency; an account has its own. The list says their names, what stands here only the code) */}
          <span class="enter-currency"><span aria-hidden={"cash" in by}>{currency}</span>{"cash" in by && <select id="entry-currency" aria-label={t("enterCurrency")} value={by.cash}
            onChange={(e) => { setCash(e.currentTarget.value); setBy({ cash: e.currentTarget.value }); }}>
            {start.currencies.map((code) => <option key={code} value={code}>{currencyName(code)} {code}</option>)}
          </select>}</span>
        </div>
        {told !== null && <p class="hint">{t("fxAbout", { amount: amountText(told, main) })}</p>}
        {failed === "amount" && <p class="enter-wrong" id="entry-wrong" role="alert">{t("enterNoAmount")}</p>}
      </section>
      {slip && <Receipt file={slip.file} usual={main} read={slip.read} held={held} currency={currency} filled={size > 0} done={fill} stop={() => setSlip(null)} />}
      <fieldset class="enter-by">
        <legend class="field-label">{t(out ? "enterPaid" : "enterInto")}</legend>
        <div class="enter-row">
          <button type="button" class="btn chip" id="entry-cash" aria-pressed={"cash" in by} onClick={() => setBy({ cash })}>{t("cash")}</button>
          {start.held.map(({ a, card }) => <button type="button" class="btn chip" key={a.id} aria-pressed={"account" in by && by.account === a.id} onClick={() => setBy({ account: a.id })}>
            <span class={`enter-dot ${card}`} aria-hidden="true" />{heldName(a.name)}
          </button>)}
        </div>
      </fieldset>
      <div class="field">
        <label class="field-label" for="entry-description">{t(out ? "enterWhat" : "enterFrom")}</label>
        <input id="entry-description" value={what} maxLength={200} enterKeyHint="done" autoComplete="off" placeholder={t(out ? "enterWhatHint" : "enterFromHint")} onInput={(e) => setWhat(e.currentTarget.value)} />
      </div>
      <CategoryPick legend={t("ledgerCategory")} usual={out ? start.usual.out : start.usual.in} groups={offeredFor(store, out ? -1 : 1)} current={category} pick={(id) => setPicked(id === picked ? null : id)} />
      {!picked && guess && <p class="hint enter-guess" role="status">{parted(t("enterGuess", { category: named(guess.category) }))}</p>}
      <div class="enter-day">
        <div class="field">
          <label class="field-label" for="entry-day">{t("columnDate")}</label>
          <input id="entry-day" type="date" min="1900-01-01" max={today} value={posted} required onInput={(e) => setPosted(e.currentTarget.value)} />
        </div>
        <div class="enter-row" role="group" aria-label={t("columnDate")}>
          {([["enterToday", today], ["enterYesterday", addDays(today, -1)]] as const).map(([key, day]) =>
            <button type="button" class="btn chip" key={key} aria-pressed={posted === day} onClick={() => setPosted(day)}>{t(key)}</button>)}
        </div>
      </div>
      {note === null ? <button type="button" class="link-btn" onClick={() => setNote("")}>{t("enterNote")}</button>
        : <div class="field"><label class="field-label" for="entry-note">{t("ledgerNote")}</label><input id="entry-note" value={note} maxLength={NOTE_MAX} onInput={(e) => setNote(e.currentTarget.value)} /></div>}
      {failed === "rest" && <Note tone="error">{t("ledgerEntryInvalid")}</Note>}
      <div class="enter-save"><button type="submit" class="btn btn-primary btn-lg btn-block">{t("ledgerEnterSave")}</button></div>
      </>}
      </>}
    </form>
  </dialog>;
}
