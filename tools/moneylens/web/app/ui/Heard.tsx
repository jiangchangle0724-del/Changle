// What the phone told of as it was paid (src/app/heard.ts; assessment 1.39), written down when the home is looked at: said
// over the bar at the bottom, so that nothing on the screen moves, with a way to see it. Where a card's name is new to the
// app, or a notice is not clear, a sheet asks; each is asked once.
import { useEffect, useRef, useState } from "preact/hooks";
import { accountFor, callIt, forgetNotes, listNotes, noticeIn, sayWhat, writeDown, type Asked, type Note, type Source, type Unclear, type WroteDown } from "../../../src/app/heard";
import { deafTo, inboxOf, openerOf, setDeaf } from "../../../src/app/inbox";
import type { Ask } from "../../../src/app/door";
import { accounts } from "../../../src/app/ledger";
import { moneyOf, toldOn } from "../../../src/app/onemoney";
import type { AccountKind, Txn } from "../../../src/core/model";
import type { Sum } from "../../../src/core/notice";
import { addDays } from "../../../src/core/dates";
import { total } from "../../../src/core/money";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { accountColour } from "./Accounts";
import { amountText, dayHere, IconCheck, todayHere, useLang } from "./common";
import { asWorded, heldName } from "./MerchantName";
import { dayText } from "./meters";
import { ratesFor } from "./rates";
import { parted } from "./sentence";
import { useSheet } from "./sheet";
import { Snack } from "./Snack";

/** Asked of the server again no sooner than this after the last time. */
const AGAIN = 20_000;
/** At most so many pages of notices at once (fifty each). */
const PAGES = 6;

/** What came, for the vault it is of. The home is left and come back to many times, and asks again only after a while. */
type Ear = {
  vault: string;
  /** When the server was last asked. */
  at: number;
  /** Not dealt with yet. */
  notes: Map<string, Note>;
  /**
   * Dealt with. Should the server still have one (it could not be told), it is told again, and what the person did with
   * its line since stays: one taken out by hand does not come back.
   */
  done: Set<string>;
  /** The server has more than it handed out. */
  more: boolean;
};
let ear: Ear | null = null;
/** What was said and put away: not said again until there is something new. */
let hushed = "";

const hereFor = (store: Store) => ({ dayOf: dayHere, rate: toldOn, deaf: new Set(deafTo(inboxOf(store))) });
const sumText = (sum: Sum, main: string): string => amountText(sum.amount, sum.currency ?? main);

/** A sum of what went out, where all of it is in one currency. */
function cameTo(store: Store, lines: readonly Txn[]): string | null {
  const of = new Map(accounts(store).map((a) => [a.id, a.currency])), currencies = new Set(lines.map((l) => of.get(l.account)));
  const [currency] = [...currencies];
  return currencies.size === 1 && currency && lines.every((l) => l.amount < 0) ? amountText(-total(lines.map((l) => l.amount)), currency) : null;
}

export function Heard({ ask, store, vault, changed, look }: { ask: Ask; store: Store; vault: string; changed: () => Promise<void>; look: () => void }) {
  useLang();
  const [found, setFound] = useState<WroteDown | null>(null), [asking, setAsking] = useState(false), [, redraw] = useState(0);
  const added = useRef<Txn[]>([]), busy = useRef(false), live = useRef(true);

  /** Writes down what can be, keeps it and sends it, and only then lets the server forget it: true when it did. */
  async function settle(): Promise<boolean> {
    const notes = [...ear!.notes.values()];
    let wrote = writeDown(store, notes, hereFor(store));
    if (wrote.waits) {
      // (what was paid in another currency: the rates of its days are fetched, and it is tried once more)
      await ratesFor(store, dayHere(Math.min(...notes.map((note) => note.at)))).catch(() => undefined);
      const more = writeDown(store, notes.filter((note) => !wrote.done.includes(note.id)), hereFor(store));
      wrote = { ...more, added: [...wrote.added, ...more.added], done: [...wrote.done, ...more.done] };
    }
    added.current = [...added.current, ...wrote.added];
    for (const id of wrote.done) { ear!.notes.delete(id); ear!.done.add(id); }
    if (live.current) setFound(wrote);
    if (wrote.added.length || store.status().pending) await changed();
    // (what this device could not send yet stays on the server, and is found written down the next time)
    return wrote.done.length > 0 && !store.status().pending && forgetNotes(ask, wrote.done);
  }

  /** The next page of what waits, opened; false when the server cannot be asked. */
  async function fetchPage(): Promise<boolean> {
    const inbox = inboxOf(store), open = inbox && (await openerOf(inbox)), page = open && (await listNotes(ask));
    if (!open || !page) return false;
    const lost: string[] = [];
    for (const { id, sealed } of page.notes) {
      if (ear!.notes.has(id)) continue;
      if (ear!.done.has(id)) { if (!store.status().pending) lost.push(id); continue; }
      const opened = await open(id, sealed), notice = opened && noticeIn(opened.file);
      if (notice) ear!.notes.set(id, { id, at: opened.head.at, notice });
      else lost.push(id);
    }
    // (one that does not open was sealed to a key that is gone: nobody ever will)
    if (lost.length) await forgetNotes(ask, lost);
    ear!.more = page.more;
    return true;
  }

  async function hear(now = false): Promise<void> {
    if (busy.current) return;
    busy.current = true;
    if (ear?.vault !== vault) ear = null;
    const fresh = now || !ear || Date.now() - ear.at > AGAIN;
    ear ??= { vault, at: 0, notes: new Map(), done: new Set(), more: false };
    try {
      for (let page = 0; page < (fresh ? PAGES : 1); page++) {
        if (fresh && !(await fetchPage())) break;
        ear.at = Date.now();
        if (!live.current || !(await settle()) || !ear.more) break;
      }
    } catch { /* (offline, or the vault locked meanwhile: the home says so) */ } finally { busy.current = false; }
  }

  useEffect(() => {
    live.current = true;
    void hear();
    const back = (): void => { if (document.visibilityState === "visible") void hear(); };
    document.addEventListener("visibilitychange", back);
    return () => { live.current = false; document.removeEventListener("visibilitychange", back); };
  }, [store]);

  const asks = found?.asks ?? [], unclear = found?.unclear ?? [], waiting = asks.reduce((n, one) => n + one.n, 0) + unclear.length, lines = added.current;
  const said = `${lines.map((l) => l.id).join()} ${waiting}`;
  if (asking) return <Sheet store={store} asks={asks} unclear={unclear} back={() => { setAsking(false); hushed = `${lines.map((l) => l.id).join()} ${waiting}`; }}
    settle={async () => { if ((await settle()) && ear?.more) await hear(true); redraw((n) => n + 1); }} />;
  if ((!lines.length && !waiting) || hushed === said) return null;
  const close = (): void => { hushed = said; added.current = []; redraw((n) => n + 1); };
  const sum = cameTo(store, lines), [one] = lines, currency = one && accounts(store).find((a) => a.id === one.account)?.currency;
  const wrote = !one ? "" : lines.length === 1 ? t("heardOne", { who: asWorded(one.description), amount: amountText(Math.abs(one.amount), currency!) }) : sum ? t("heardManySum", { n: lines.length, amount: sum }) : t("heardMany", { n: lines.length });
  return <Snack said={waiting > 0 ? wrote ? t("heardBoth", { n: lines.length, more: waiting }) : t("heardAsk", { n: waiting }) : wrote} close={close}>
    {waiting > 0 ? <button type="button" onClick={() => setAsking(true)}>{t("heardSay")}</button> : <button type="button" onClick={() => { close(); look(); }}>{t("heardLook")}</button>}
  </Snack>;
}

/** What to ask: whose each card is, and what was not clear. Each answer is taken at once, and what hung on it is written down. */
function Sheet({ store, asks, unclear, settle, back }: { store: Store; asks: readonly Asked[]; unclear: readonly Unclear[]; settle: () => Promise<void>; back: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const close = useSheet(dialog, back, () => heading.current?.focus({ preventScroll: true }));
  const [done, setDone] = useState<string[]>([]), [busy, setBusy] = useState(false);
  const { main } = moneyOf(store), today = todayHere();
  const held = accounts(store).filter((a) => !a.closed).map((a, i) => ({ a, colour: accountColour(i) }));
  const when = (at: number): string => { const day = dayHere(at); return day === today ? t("enterToday") : day === addDays(today, -1) ? t("enterYesterday") : dayText(day, today); };
  const left = asks.length + unclear.length;
  const answer = async (words: string, act: () => boolean): Promise<void> => {
    if (busy || !act()) return;
    setBusy(true);
    setDone((was) => [...was, words]);
    await settle();
    setBusy(false);
  };
  /** The accounts to choose from, those it is likely to be first; `make`: and a new one. */
  const pick = (source: Source, among: readonly string[], choose: (account: string, name: string) => void, make: boolean) => {
    const order = [...among.flatMap((id) => held.filter(({ a }) => a.id === id)), ...held.filter(({ a }) => !among.includes(a.id) && a.wallet !== "cash" && !source.wallet)];
    const fresh = (kind: AccountKind, currency: string): void => {
      const name = source.says || t("heardNewName"), id = accountFor(store, source, freeName(store, source.wallet ? (source.wallet === "alipay" ? "Alipay" : "WeChat Pay") : source.last4 && !name.includes(source.last4) ? `${name} ·${source.last4}` : name), kind, currency);
      if (id) choose(id, name);
    };
    return <div class="heard-pick" role="group" aria-label={t("heardWhich")}>
      {order.map(({ a, colour }) => <button type="button" class="btn chip" key={a.id} disabled={busy} onClick={() => choose(a.id, a.name)}><span class={`heard-dot ${colour}`} aria-hidden="true" />{heldName(a.name)}</button>)}
      {make && (source.wallet ? <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => fresh("chequing", "CNY")}>{t("heardNewWallet", { name: t(source.wallet) })}</button> : <>
        <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => fresh("credit", main)}>{t("heardNewCard")}</button>
        <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => fresh("chequing", main)}>{t("heardNewBank")}</button>
      </>)}
    </div>;
  };
  const called = (source: Source): string => source.card || source.wallet ? source.says : source.last4 ? t("heardEnding", { app: source.says, last4: source.last4 }).trim() : source.says ? t(source.bank ? "heardAppBank" : "heardApp", { app: source.says }) : t("heardNoCard");
  return <dialog class="ask-sheet" aria-labelledby="heard-title" ref={dialog}
    onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
    <div class="ask-content">
      <div class="sheet-handle" aria-hidden="true" />
      <div class="hero-head">
        <div>
          <h2 id="heard-title" tabIndex={-1} ref={heading}>{t("heardTitle")}</h2>
          <p class="hint">{parted(t("heardHint"))}</p>
        </div>
        <button type="button" class="btn btn-quiet" aria-label={t("snackClose")} onClick={() => close()}>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>
      {done.length > 0 && <div role="status"><ul class="heard-done">{done.map((words, i) => <li key={i}><IconCheck /><span>{parted(words)}</span></li>)}</ul></div>}
      {asks.map(({ source, n, last, among }) => <section class="panel heard-ask" key={source.key} aria-label={called(source)}>
        <div class="heard-card"><span class="heard-chip" aria-hidden="true">?</span><div>
          <h3>{called(source)}</h3>
          <p class="facts"><span>{t("heardTimes", { n })}</span><span>{asWorded(last.who)}</span><span>{sumText(last.sum, main)}</span><span>{when(last.at)}</span></p>
        </div></div>
        <p class="field-label">{t("heardWhich")}</p>
        {pick(source, among, (id, name) => void answer(t("heardInto", { n, name }), () => callIt(store, id, source)), true)}
        <button type="button" class="link-btn" disabled={busy} onClick={() => void answer(t("heardDeaf", { name: called(source) }), () => setDeaf(store, source.key))}>{t("heardLeave")}</button>
      </section>)}
      {unclear.map((one) => <Unsure key={one.id} one={one} when={when(one.at)} amount={sumText(one.sum, main)} busy={busy}
        pick={(choose) => pick(one.source, one.account ? [one.account] : [], choose, false)}
        name={(id) => held.find(({ a }) => a.id === id)?.a.name ?? ""}
        say={(way, account) => void answer(t("heardSaid", { amount: sumText(one.sum, main) }), () => sayWhat(store, one, way, account, one.who, hereFor(store)) !== null)}
        drop={() => void answer(t("heardDropped", { amount: sumText(one.sum, main) }), () => { ear?.notes.set(one.id, { id: one.id, at: one.at, notice: {} }); return true; })} />)}
      {left === 0 && <button type="button" class="btn btn-primary btn-lg btn-block" onClick={() => close()}>{t("heardDone")}</button>}
    </div>
  </dialog>;
}

/** A name no account has yet. */
function freeName(store: Store, base: string): string {
  const taken = new Set(accounts(store).map((a) => a.name.toLowerCase()));
  let name = base;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`;
  return name.slice(0, 60);
}

/** A notice as it came, and what it was: money out, or in, or nothing to write down. */
function Unsure({ one, when, amount, busy, pick, name, say, drop }: { one: Unclear; when: string; amount: string; busy: boolean; pick: (choose: (account: string) => void) => preact.ComponentChildren; name: (id: string) => string; say: (way: "out" | "in", account: string) => void; drop: () => void }) {
  const [account, setAccount] = useState(one.account);
  return <section class="panel heard-ask" aria-label={amount}>
    <blockquote class="heard-words">{one.words}</blockquote>
    <p class="facts"><span>{amount}</span><span>{when}</span>{account && <span>{heldName(name(account))}</span>}</p>
    {!account && <><p class="field-label">{t("heardWhich")}</p>{pick(setAccount)}</>}
    <div class="heard-pick">
      <button type="button" class="btn btn-primary" disabled={busy || !account} onClick={() => say("out", account!)}>{t("heardWasOut")}</button>
      <button type="button" class="btn btn-quiet" disabled={busy || !account} onClick={() => say("in", account!)}>{t("heardWasIn")}</button>
      <button type="button" class="btn btn-quiet" disabled={busy} onClick={drop}>{t("heardWasNone")}</button>
    </div>
  </section>;
}
