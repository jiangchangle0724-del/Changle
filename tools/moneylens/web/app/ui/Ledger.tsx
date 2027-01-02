// The transactions screen (流水), laid over the open vault: the vault's transactions, newest first, searched; each with
// its category and where that came from (CLS-2); a category chosen for one with one press (CLS-1), and given back to
// the rules; a rule made from one, shown first for what it would change, and taken back (UX-6); a note. What it does
// to the vault is src/app/transactions.ts, tested there; the words a file brought are written as text only.
import type { ComponentChildren } from "preact";
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { isUnsorted, queryIndex, queryLines, ledgerTotals, runningBalances, recentSearches } from "../../../src/app/query";
import { accounts, bookOf, imports, storedTxns, txns } from "../../../src/app/ledger";
import { duesOf } from "../../../src/app/dues";
import { accountNow } from "../../../src/app/home";
import { offeredFor, usualOf, type Usual } from "../../../src/app/usual";
import { monthly } from "../../../src/core/analytics";
import { ACCOUNT_NAME_MAX, addLine, choose, counted, chooseAndLearn, joinable, joinAccounts, makeRule, noteOn, NOTE_MAX, offerRule, PHRASE_MAX, nearTwice, notACopy, putBack, removeLine, removeNearTwice, removeTwice, renameAccount, ruleWords, sayPaid, setUnpaired, shownOf, splitLine, takeBack, twice, type Offer, type LinePick, type Shown } from "../../../src/app/transactions";
import { unconfirmed, type Account, type ImportRecord, type Txn } from "../../../src/core/model";
import { parseAmount, toDecimalString } from "../../../src/core/amounts";
import { CARD_BILL, CARD_PAYMENT, isCardPaid, type Alias, type CategoryKind, type Classified, type Rule } from "../../../src/core/classify";
import { cardPaid, unfoundPaid, type CardPaid, type Unfound } from "../../../src/app/cardpaid";
import { NAME_MAX, nameOf, offerName, removeName, saveName, undoName, type NameOffer } from "../../../src/app/merchants";
import { ownNames } from "../../../src/app/names";
import { hold, lift } from "./lift";
import { asWorded, heldName, MerchantName, merchantText, wording } from "./MerchantName";
import { Snack } from "./Snack";
import { lineMerchant, lineTitle, titleWords } from "../../../src/app/overview";
import { fold } from "../../../src/core/text";
import { repeatsName } from "../../../src/core/tidyname";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { amountText, moneyText, Note, sentences, Shell, SyncLine, todayHere, useLang, WaysTo, type Sync } from "./common";
import { Empty } from "./Empty";
import { CardBill } from "./CardBill";
import { CategoryPick } from "./CategoryPick";
import { Chevron, Sign, SIGN, Swatch } from "./glyphs";
import { accountColour, CardHead, standsUnder, type Lifted } from "./Accounts";
import { attachSheet } from "./sheet";
import { Info } from "./Info";
import { monthName, monthText } from "./charts";
import { dayText } from "./meters";
import { isDemo, openRoom, roomRemote, useRates, type Room } from "./room";
import { tellingOf } from "../../../src/app/onemoney";
import { AskEntry, EnterEntry, SortPrompt } from "./Dashboard";
import { payBack, waitFor } from "../../../src/app/paidback";
import { PaidBack, paidWords } from "./PaidBack";
import { Round } from "./Round";
import { answerLines, dayName, ledgerPositionIn, lineSheet, MORE, PAGE, type LedgerPosition, type LedgerPick } from "./ledger-shared";

// Sort and the demo still take these from here.
export { dayName, ledgerPositionIn, type LedgerPosition };

// Recents last only for this open vault on this device, across trips out of the ledger.
// They never become a record in the book, a URL or a browser storage key.
const searches = new WeakMap<OpenVault, string[]>();
/** Is this line only money between the person's own accounts, or to a card whose purchases are counted? It is in no sum of what was spent or came in. */
type Kinds = ReadonlyMap<string, CategoryKind>;
const isMoved = ({ txn, classified }: Shown, kinds: Kinds): boolean => txn.pair !== undefined || (!txn.splits?.length && kinds.get(classified.category ?? "") === "transfer");
const totalText = (sums: Map<string, number>) => [...sums].map(([currency, value]) => moneyText(value, currency)).join(" · ");

/** A page's last few lines come with it: never a button to show a handful more. */
const SPILL = 20;

const SOURCE: Record<Classified["source"], Key> = { user: "sourceUser", pair: "sourcePair", back: "sourceBack", rule: "sourceRule", alias: "sourceAlias", card: "sourceCard", funds: "sourceFunds", move: "sourceKind", kind: "sourceKind", dictionary: "sourceDictionary", list: "sourceList", ai: "sourceAi", none: "sourceNone" };

/** What the person can take back: the last category chosen, or the last rule made. */
type Undo = { kind: "unpaired"; id: string; other: string } | { kind: "choice"; id: string; was: string | null; now: string | null } | { kind: "rule"; rule: Rule; changed: number }
  /** a category chosen and learned for its merchant at once (`chooseAndLearn`): taken back whole, or the rule alone */
  | { kind: "learned"; id: string; was: string | null; now: string; rule: Rule; filed: number } | { kind: "entered"; id: string } | { kind: "removed"; lines: Txn[]; records: ImportRecord[] }
  | { kind: "named"; offer: NameOffer } | { kind: "unnamed"; was: Alias }
  /** what the person said of a payment that no card of theirs has: `spent` or not, and the rule it made */
  | { kind: "paid"; id: string; was: string | null; spent: boolean; rule?: Rule }
  /** money said to be for another line, or for none any more: `was`, what it was for and was filed under before */
  | { kind: "back"; id: string; now: string | null; was: { owed: string | null; category?: string | undefined } };


/** What was done, as one string: another thing done is another bar, which comes in again. */
const undoKey = (undo: Undo): string => undo.kind + ("id" in undo ? undo.id : "rule" in undo ? undo.rule.id : "offer" in undo ? undo.offer.alias.id : "was" in undo ? undo.was.id : undo.lines.length) + ("now" in undo ? undo.now : "spent" in undo ? undo.spent : "");

/**
 * The end of the lines drawn so far. More are there before it is reached, so that a finger scrolls on through years of
 * them; whoever gets here first (the keys, a very quick finger) presses it.
 */
function MoreLines({ left, total, more }: { left: number; total: number; more: () => void }) {
  const end = useRef<HTMLButtonElement>(null), now = useRef(more);
  now.current = more;
  useEffect(() => {
    if (typeof IntersectionObserver !== "function") return;
    const watch = new IntersectionObserver((seen) => { if (seen.some((e) => e.isIntersecting)) now.current(); }, { rootMargin: "0px 0px 1600px" });
    watch.observe(end.current!);
    return () => watch.disconnect();
  }, []);
  return <button type="button" class="btn btn-quiet btn-block" ref={end} onClick={more}>{t("ledgerMore", { n: Math.min(MORE, left), total })}</button>;
}

/**
 * `sort`: into the quick sort, offered while lines are unfiled (Sort.tsx). `share`: opened from a line of the overview's
 * income or spending lists (Overview.tsx): only the lines behind that figure at first, under its name, month and amount.
 */
export function Ledger({ vault, account, card = null, share = null, at, remember, spent, all, back, locked, gone, signedOut, sort }: { vault: OpenVault; account: string | null; card?: Lifted | null; share?: LedgerPick | null; at?: LedgerPosition; remember?: (position: LedgerPosition) => void; spent?: (pick: LedgerPick) => void; all?: (position: LedgerPosition) => void; back: () => void; locked: () => void; gone: () => void; signedOut: () => void; sort?: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [, setVersion] = useState(0);
  const [filter, setFilter] = useState<string>(at?.filter ?? account ?? "");
  /** A category-month or a merchant, until the person asks for all transactions. */
  const [only, setOnly] = useState<LinePick | null>(share && !("ask" in share) ? share : null);
  const answer = share && "ask" in share ? answerLines.get(vault)?.get(share.ask) : undefined;
  /** the lines filed elsewhere while only those were shown: they stay in the list (`listed`, `keep`) */
  const [moved, setMoved] = useState<ReadonlySet<string>>(() => new Set(at?.moved));
  /** the name of the account the last one was put into (`AccountTools`), said until the person does something else */
  const [joined, setJoined] = useState<string | null>(null);
  const [search, setSearch] = useState(at?.search ?? "");
  const [recent, setRecent] = useState(() => searches.get(vault) ?? []);
  const [running, setRunning] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const picks = useRef<HTMLDivElement>(null);
  const saveSearch = (text: string) => {
    const updated = recentSearches(recent, text);
    searches.set(vault, updated);
    setRecent(updated);
  };
  const find = (text: string) => {
    // Matching rows retain their editor and any unfinished note as the query narrows.
    setSearch(text);
    setMost(PAGE);
  };
  const [most, setMost] = useState(at?.most ?? PAGE);
  const [open, setOpen] = useState<string | null>(at?.open ?? null);
  const [entered, setEntered] = useState<string | null>(at?.entered ?? null);
  const [sync, setSync] = useState<Sync>("working");
  const [undo, setUndo] = useState<Undo | null>(null);
  /** (asked about payments no card has: not again on this visit) */
  const [paidLater, setPaidLater] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [seeTwice, setSeeTwice] = useState(false);
  const [seeNear, setSeeNear] = useState(false);
  const alive = useRef(true);
  const round = useRef(0);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };

  /** Keeps what changed on this device and sends it; and redraws, since a sync may bring lines from another device. */
  const keep = (store: Store): void => {
    setVersion((v) => v + 1);
    setSync("working");
    const n = ++round.current;
    void (async () => {
      const remote = roomRemote();
      let synced: Synced | null;
      try {
        await store.flush();
        synced = await store.sync(remote);
      } catch {
        synced = null;
      }
      if (!alive.current) return;
      if (remote.signedOut !== null) return ends.current.signedOut();
      if (remote.locked) return ends.current.locked();
      if (synced && !synced.ok && synced.why === "wrong-vault") return ends.current.gone();
      setVersion((v) => v + 1);
      if (n !== round.current) return;
      const pending = store.status().pending;
      setSync(synced === null ? { why: "device" } : pending === 0 ? "done" : synced.ok ? { pending } : synced.why === "offline" ? "offline" : { why: synced.why });
    })();
  };

  useLayoutEffect(() => {
    remember?.({ filter, search, most, open, entered, moved: [...moved] });
  }, [filter, search, most, open, entered, moved]);

  // This device's copy of the vault, in step with the server first (another device may have brought lines in).
  useEffect(() => {
    alive.current = true;
    let held: Room | null = null;
    void (async () => {
      try {
        const opened = await openRoom(vault);
        if (!alive.current) return void (opened !== "taken" && opened.release());
        if (opened === "taken") return setRoom("taken");
        held = opened;
        setRoom(opened);
        keep(opened.store);
      } catch {
        if (alive.current) setRoom("broken");
      }
    })();
    return () => {
      alive.current = false;
      held?.release();
    };
  }, [vault]);

  // (all of it worked out again only when the vault has changed, not each time a sync says it has nothing new)
  const ready = room && typeof room === "object" ? room.store : null, changes = ready?.changes;
  // Hook stays before loading/error returns; a search changes neither the account nor the vault.
  const duplicates = useMemo(() => ready ? twice(ready, filter || undefined) : [], [ready, filter, changes]);
  // (the same charge from two kinds of statement, worded a little differently: C61)
  const nearly = useMemo(() => ready ? nearTwice(ready, filter || undefined) : [], [ready, filter, changes]);

  const today = todayHere();
  useRates(ready);
  const telling = ready && tellingOf(ready);
  const index = useMemo(() => ready ? queryIndex(ready) : undefined, [ready, changes, telling]);
  const unfiled = useMemo(() => sort && index ? index.rows.filter((r) => !r.account.closed && isUnsorted(r)).length : 0, [sort, index]);
  const result = useMemo(() => {
    if (!ready || !index) return null;
    const scope = answer ? { ...index, rows: index.rows.filter((r) => answer.ids.has(r.txn.id)) } : index;
    const found = queryLines(ready, { index: scope, today, search, account: filter || undefined,
      share: only ?? undefined, keep: moved, copies: duplicates, near: nearly });
    const count = found.rows.length;
    // A split opens the real editable line. Sum just the part behind the answer.
    const parts = answer?.parts;
    const counted = parts ? found.rows.map(row => parts.has(row.txn.id)
      ? { ...row, txn: { ...row.txn, amount: parts.get(row.txn.id)! } } : row) : found.rows;
    return { ...found, found: found.rows, total: count, sums: ledgerTotals(counted, (r) => isMoved(r, index.kinds)),
      rows: count - most <= SPILL ? found.rows : found.rows.slice(0, most) };
  }, [ready, index, answer, today, search, filter, only, moved, duplicates, nearly, most]);
  const balances = useMemo(() => {
    if (!ready || !running || !result?.account) return null;
    const account = accounts(ready).find((a) => a.id === result.account);
    return account && runningBalances(account, imports(ready).filter((r) => r.account === account.id),
      storedTxns(ready, account.id), result.rows.map((r) => r.txn));
  }, [ready, running, result]);

  // The account chosen, as its card: opened from the home, the very card that was pressed, from the first moment, while
  // the lines are read.
  const pressed = card && filter === card.id ? card : null;
  const face = useMemo((): Lifted | null => {
    const held = ready ? accounts(ready) : [], a = held.find((a) => a.id === filter);
    if (!ready || !a) return pressed;
    const now = accountNow(ready, today, a.id);
    return { id: a.id, name: heldName(a.name), kind: a.kind, wallet: a.wallet, currency: a.currency, index: Math.max(0, held.filter((x) => !x.closed).indexOf(a)),
      ...(now.balance === null ? { figure: pressed?.figure, said: pressed?.said } : { figure: amountText(now.balance, a.currency), said: standsUnder({ kind: a.kind, wallet: a.wallet, ...now }, today) }) };
  }, [ready, changes, filter, today]);
  const head = (face ?? pressed) && <CardHead card={(face ?? pressed)!} />;
  const bill = ready && filter && !only ? duesOf(ready, today).find((d) => d.card === filter) : undefined;
  // (the account chosen is brought into sight among the others, sideways only: the page stays where it is)
  const loaded = !!result;
  useLayoutEffect(() => {
    const row = picks.current, one = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && one) row.scrollLeft = one.offsetLeft - (row.clientWidth - one.offsetWidth) / 2;
  }, [filter, loaded]);
  // (worked out once, as the screen opens: a category keeps its place while lines are filed)
  const usual = useRef<Usual | null>(null);
  if (!usual.current && ready && index) usual.current = usualOf(index.rows, bookOf(ready).categories);
  // What went out in each month of the lines shown, as the home counts it: not between the person's own accounts, and
  // over all of them, not in an account no longer kept.
  const spentIn = useMemo(() => {
    if (!result || only || answer) return null;
    const entries = result.found.filter((r) => filter || !r.account.closed)
      .map((r) => ({ ...counted(r), posted: r.txn.posted, category: r.classified.category, pair: r.txn.pair }));
    return monthly(entries, (id) => index!.kinds.get(id));
  }, [result, only, answer]);
  if (room === "taken" || room === "broken")
    return (
      <Shell back={back}>
        {head}
        <Note tone={room === "taken" ? "warn" : "error"}>{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note>
      </Shell>
    );
  if (room === null || !result)
    return (
      <Shell back={back}>
        {head}
        <p class="hint" role="status">
          {t("working")}
        </p>
      </Shell>
    );
  const store = room.store;
  const book = bookOf(store);
  // (the names the person gave are shown as written; the dictionary's in the page's language)
  const own = new Set(book.aliases.map((a) => a.name));
  const held = accounts(store);
  const shown = result;
  // (somebody new, and not somebody whose records are still on their way to a new device)
  const bare = shown.total === 0 && !search && !only && !filter && (isDemo() || sync !== "working");
  const copies = duplicates.filter(shown.matches);
  const near = nearly.filter(shown.matches);
  const dropNear = (ids: string[]) => {
    const result = removeNearTwice(store, ids);
    if (did(result) && result.ok) setUndo({ kind: "removed", lines: result.removed, records: result.records });
  };
  const enteredRow = entered && !shown.rows.some((r) => r.txn.id === entered) ? shownOf(store, entered) : null;
  const extra = enteredRow && shown.matches(enteredRow) ? enteredRow : null;
  const categoryText = (id: string | null): string => {
    const found = id ? book.categories.find((c) => c.id === id) : undefined;
    return found ? (getLang() === "zh" ? found.zh : found.en) : t("uncategorized");
  };
  // (a line filed elsewhere while one category is shown stays where the person is looking)
  const made = (next: Undo): void => {
    if (only && (next.kind === "choice" || next.kind === "learned" || next.kind === "paid" || next.kind === "unpaired")) setMoved((was) => new Set(was).add(next.id));
    if (only && (next.kind === "named" || next.kind === "unnamed")) setMoved((was) => new Set([...was, ...shown.rows.map((r) => r.txn.id)]));
    setUndo(next);
  };
  const did = (outcome: { ok: true } | { ok: false; why: string }): boolean => {
    setFailed(outcome.ok ? null : outcome.why);
    setJoined(null);
    if (outcome.ok) keep(store);
    return outcome.ok;
  };

  // (payments to a card that none of the cards here got: asked about over the lines, one way of wording them at a time)
  const unfound = paidLater ? [] : unfoundPaid(store, today);

  // the lines, by month, and in each month by day
  const months: { month: string; days: { day: string; rows: Shown[] }[] }[] = [];
  for (const row of shown.rows) {
    const month = row.txn.posted.slice(0, 7);
    if (months.at(-1)?.month !== month) months.push({ month, days: [] });
    const at = months.at(-1)!;
    if (at.days.at(-1)?.day !== row.txn.posted) at.days.push({ day: row.txn.posted, rows: [] });
    at.days.at(-1)!.rows.push(row);
  }
  const kindOf = new Map(book.categories.map((c) => [c.id, c.kind]));
  const merchantLines = (row: Shown): (() => void) | undefined => {
    const merchant = lineMerchant(row.txn, row.classified);
    return spent && row.txn.pair === undefined && kindOf.get(row.classified.category ?? "") !== "transfer" &&
      !(only && "merchant" in only && only.month === undefined && fold(only.merchant) === fold(merchant) && only.currency === counted(row).currency)
      ? () => spent({ merchant, currency: counted(row).currency }) : undefined;
  };


  const chosen = held.find((a) => a.id === filter);
  const see = (id: string): void => { setFilter(id); setMost(PAGE); setOpen(null); setJoined(null); };
  // (the accounts in the home's order and colours, those no longer kept last)
  const kept = held.filter((a) => !a.closed);
  const pickable = [...kept.map((a, i) => ({ a, card: accountColour(i) })), ...held.filter((a) => a.closed).map((a) => ({ a, card: "" }))];

  return (
    <Shell back={back} aside={<EnterEntry store={store} initial={filter} changed={() => keep(store)} saved={({ id, account }) => {
      // (every account in view: it stays so, the line is there too)
      if (filter && filter !== account) setFilter(account);
      setSearch(""); setEntered(id); setOpen(id); setUndo({ kind: "entered", id });
    }} />}>
      {!isDemo() && <SyncLine sync={sync} />}
      {!isDemo() && room.cache === "none" && <Note>{t("cacheNone")}</Note>}
      {answer && <section class="panel ledger-only" aria-labelledby="ask-lines">
        <h2 class="sub" id="ask-lines">{answer.title ?? t("askTitle")}</h2>
        <p class="list-main">{answer.question}</p>
        <button type="button" class="btn btn-quiet" onClick={() => all?.({ filter, search, most: PAGE, open: null, entered, moved: [] })}>{t("ledgerShareAll")}</button>
      </section>}
      {only && <section class="panel ledger-only" aria-labelledby="ledger-only">
        <div class="info-head">
          <h2 class="sub ledger-only-head" id="ledger-only">{"merchant" in only ? <><span><MerchantName name={only.merchant} own={own} /></span>{only.month && <span class="ledger-only-month">{monthText(only.month)}</span>}</> : <><span class="chart-category"><Swatch category={only.category} />{categoryText(only.category)}</span><span class="ledger-only-month">{monthText(only.month)}</span></>}</h2>
          <Info topic="transactions" title={t("ledgerTitle")}>{t("ledgerShareHint")}</Info>
        </div>
        <p class="ledger-only-figures"><span class="ledger-only-amount">{amountText(shown.spent ?? 0, only.currency)}</span> <span class="hint">{t("ledgerCount", { n: shown.total })}</span></p>
        {"merchant" in only && <Round store={store} merchant={only.merchant} currency={only.currency} today={todayHere()} saved={(ok) => did(ok ? { ok } : { ok, why: "invalid" })} />}
        <button type="button" class="btn btn-quiet btn-small" onClick={() => (setOnly(null), setMoved(new Set()), setMost(PAGE), setOpen(null), all?.({ filter, search, most: PAGE, open: null, entered, moved: [] }))}>{t("ledgerShareAll")}</button>
      </section>}
      <div class="field ledger-find">
        <label class="sr-only" for="ledger-search">{t("ledgerSearch")}</label>
        <span class="search-box">
          <svg class="search-sign" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13ZM15.5 15.5 20 20" /></svg>
          <input ref={field} id="ledger-search" type="search" value={search} maxLength={100} autoComplete="off" enterKeyHint="search" placeholder={t("ledgerFindHint")}
            onInput={(e) => {
              const text = e.currentTarget.value;
              if (!text && shown.total && search.trim().length > 1) saveSearch(search);
              find(text);
            }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.isComposing) e.currentTarget.blur(); }}
            onBlur={() => { if (shown.total && search.trim()) saveSearch(search); }} aria-describedby="ledger-count" />
        </span>
        {spent && <AskEntry store={store} vault={vault} spent={spent} changed={() => keep(store)} />}
      </div>
      {/* (which account: one press, each with its card's colour) */}
      {held.length > 1 && <div class="account-pick" role="group" aria-label={t("ledgerAccount")} ref={picks}>
        <button type="button" aria-pressed={!filter} onClick={() => see("")}>{t("ledgerAll")}</button>
        {pickable.map(({ a, card }) => <button type="button" key={a.id} aria-pressed={a.id === filter} onClick={() => see(a.id)}>
          <span class={`account-dot ${card}`} aria-hidden="true" /><span>{heldName(a.name)}</span>{a.closed && <small>{t("ledgerClosed")}</small>}
        </button>)}
      </div>}
      {shown.chips.length > 0 && <div class="chips ledger-chips">
        {shown.chips.map(({ text, without }, i) =>
          <button type="button" key={i} class="btn chip btn-small list-main" aria-label={t("ledgerRemoveFilter", { text })}
            onClick={() => { find(without); field.current?.focus(); }}>{text}<span aria-hidden="true">×</span></button>)}
      </div>}
      {!search && recent.length > 0 && <div class="chips ledger-recent" role="group" aria-label={t("ledgerRecent")}>
        {recent.map((text) => <button type="button" key={text} class="btn btn-small chip" onClick={() => { saveSearch(text); find(text); }}>{text}</button>)}
        <button type="button" class="btn btn-small" onClick={() => { searches.delete(vault); setRecent([]); field.current?.focus(); }}>{t("ledgerClearRecent")}</button>
      </div>}
      {head}
      {bill && !search && <CardBill store={store} due={bill} today={today} changed={() => keep(store)} />}
      {chosen && <AccountTools key={chosen.id} store={store} account={chosen} lines={txns(store, chosen.id).length} did={did} joined={(keep, name) => {
        setFilter(keep); setMost(PAGE); setOpen(null); setUndo(null); setJoined(name);
      }}>
        {shown.account && shown.total > 0 && !chosen.wallet && <button type="button" id="ledger-running" class="btn btn-small chip"
          aria-pressed={running} onClick={() => setRunning(!running)}>{t("ledgerRunning")}</button>}
      </AccountTools>}
      {joined && <Note tone="done">{t("accountJoined", { to: joined })}</Note>}
      {/* (said for a search; otherwise only read out, and where nothing is shown) */}
      <p class={(search.trim() || shown.total === 0) && !bare ? "hint" : "sr-only"} id="ledger-count" role="status" aria-atomic="true">
        {shown.total === 0 ? t(search ? "ledgerNoMatch" : only ? "merchant" in only ? "ledgerMerchantNone" : "ledgerShareNone" : "ledgerNone") :
          <><span>{t("ledgerCount", { n: shown.total })}</span>{search && <> · <strong>{t("ledgerTotal", { amount: totalText(shown.sums.all) })}</strong></>}</>}
      </p>
      {bare && <Empty like="shopping" title={t("nothingYet")} why={t("ledgerEmpty")} />}
      {!answer && !only && !filter && !search.trim() && unfiled > 0 && sort && <SortPrompt n={unfiled} sort={sort} />}
      {!answer && !only && !filter && !search.trim() && unfound[0] && <PaidUnfound one={unfound[0]} today={today} later={() => setPaidLater(true)} say={(spent) => sayPaidOf(store, did, made)(unfound[0]!.row, spent)} />}
      {failed && <Note tone="error">{t("ledgerFailed", { why: failed })}</Note>}
      {!answer && !only && copies.length > 0 && <div class="panel copies">
        <Note tone="warn">{t("ledgerTwice", { n: copies.length })}</Note>
        <div class="row">
          <button type="button" class="btn btn-quiet btn-small" aria-expanded={seeTwice} onClick={() => setSeeTwice(!seeTwice)}>{t("ledgerSeeTwice")}</button>
          <button type="button" class="btn btn-quiet btn-small" onClick={() => {
            const result = removeTwice(store, copies.map((r) => r.txn.id));
            if (did(result) && result.ok) setUndo({ kind: "removed", lines: result.removed, records: result.records });
          }}>{t("ledgerRemoveTwice")}</button>
        </div>
        {seeTwice && <ul class="copy-list">{copies.map(({ txn, account }) => <li key={txn.id}>
          <span class="copy-name">{merchantText(lineTitle(txn))}</span><span class="amount">{moneyText(txn.amount, account.currency)}</span>
          <span class="list-sub">{dayText(txn.posted, today)}</span>
        </li>)}</ul>}
      </div>}
      {!answer && !only && near.length > 0 && <div class="panel copies near-copies">
        <Note tone="warn">{t("ledgerNear", { n: near.length })}</Note>
        <div class="row">
          <button type="button" class="btn btn-quiet btn-small" aria-expanded={seeNear} onClick={() => setSeeNear(!seeNear)}>{t("ledgerSeeNear")}</button>
          <button type="button" class="btn btn-quiet btn-small" onClick={() => dropNear(near.map((r) => r.txn.id))}>{t("ledgerRemoveNear")}</button>
        </div>
        {seeNear && <ul class="list">{near.map(({ txn, account, keeps }) => <li class="list-sub near-pair" key={txn.id}>
          <p>{dayText(txn.posted, today)} · {moneyText(txn.amount, account.currency)}</p>
          <p>{t("ledgerNearKeeps")}: {wording(keeps)}</p>
          <p>{t("ledgerNearCopy")}: {wording(txn)}</p>
          <div class="row">
            <button type="button" class="btn btn-quiet btn-small" onClick={() => dropNear([txn.id])}>{t("ledgerNearRemoveOne")}</button>
            <button type="button" class="btn btn-quiet btn-small" onClick={() => did(notACopy(store, txn.id, keeps.id))}>{t("ledgerNearNot")}</button>
          </div>
        </li>)}</ul>}
      </div>}
      {extra && <div class="month-lines"><ul class="list lines"><Line row={extra} balance={balances ? balances.get(extra.txn.id) ?? null : undefined} merchantLines={merchantLines(extra)} all={!filter} open toggle={() => (setEntered(null), setOpen(null))} categoryText={categoryText} usual={usual.current!} store={store} own={own} did={did} made={made} /></ul></div>}
      {months.map(({ month, days }) => {
        const out = spentIn ? Object.entries(spentIn[month] ?? {}).filter(([, sum]) => sum.spending > 0) : [];
        return <section class="month" key={month} aria-labelledby={`month-${month}`}>
          <h2 class="sub month-head" id={`month-${month}`}>
            <span>{month.slice(0, 4) === today.slice(0, 4) ? monthName(month) : monthText(month)}</span>
            {out.length > 0 && <span class="month-out">{t("ledgerMonthOut", { amount: out.map(([currency, sum]) => amountText(sum.spending, currency)).join(" · ") })}</span>}
          </h2>
          <div class="month-lines">{days.map(({ day, rows }) => (
            <div class="day" key={day}>
              <h3 class="day-head">
                <span>{dayName(day)}</span>
                {/* (one line's amount says itself; include matches on the next page when a day straddles the page break) */}
                {rows.length > 1 && shown.sums.days.has(day) && <span class="day-out">{totalText(shown.sums.days.get(day)!)}</span>}
              </h3>
              <ul class="list lines">
                {rows.map((row) => (
                  <Line
                    key={row.txn.id}
                    row={row}
                    part={answer?.parts?.get(row.txn.id)}
                    balance={balances ? balances.get(row.txn.id) ?? null : undefined}
                    merchantLines={merchantLines(row)}
                    all={!filter}
                    open={open === row.txn.id}
                    toggle={() => setOpen(open === row.txn.id ? null : row.txn.id)}
                    categoryText={categoryText}
                    usual={usual.current!}
                    store={store}
                    own={own}
                    did={did}
                    made={made}
                  />
                ))}
              </ul>
            </div>
          ))}</div>
        </section>;
      })}
      {undo && <Snack key={undoKey(undo)} close={() => setUndo(null)} said={undo.kind === "unpaired" ? t("ledgerUnpaired")
            : undo.kind === "paid" ? undo.rule ? t(undo.spent ? "paidCountedToo" : "paidKeptToo", { words: undo.rule.text ?? "" }) : t(undo.spent ? "paidCounted" : "paidKept") : undo.kind === "back" ? t(undo.now === null ? "backUndone" : shownOf(store, undo.id)?.classified.category ? "backDone" : "backNoted", { category: categoryText(shownOf(store, undo.id)?.classified.category ?? null), amount: amountText(shownOf(store, undo.id)?.txn.amount ?? 0, shownOf(store, undo.id)?.account.currency ?? "CAD") }) : undo.kind === "choice" ? t("ledgerChosen", { category: categoryText(undo.now) }) : undo.kind === "rule" ? t("ledgerRuleMade", { n: undo.changed })
            : undo.kind === "learned" ? t(undo.filed > 0 ? "ledgerLearnedMore" : "ledgerLearned", { category: categoryText(undo.now), words: undo.rule.text ?? "", n: undo.filed })
            : undo.kind === "named" ? t("ledgerNamed", { n: undo.offer.lines, name: undo.offer.alias.name }) : undo.kind === "unnamed" ? t("ledgerUnnamed", { name: undo.was.name })
            : t(undo.kind === "entered" ? "ledgerEntered" : "ledgerRemoved")}>
        {/* (the line keeps its category, and its merchant's other lines go back to what they were) */}
        {undo.kind === "learned" && <button type="button" onClick={() => { if (did(takeBack(store, undo.rule.id))) setUndo({ kind: "choice", id: undo.id, was: undo.was, now: undo.now }); }}>{t("ledgerJustThis")}</button>}
        <button type="button" onClick={() => {
          // (what was learned goes with the choice it was learned from)
          if ((undo.kind === "learned" || undo.kind === "paid") && undo.rule && !did(takeBack(store, undo.rule.id))) return;
          if (did(undo.kind === "choice" || undo.kind === "learned" || undo.kind === "paid" ? choose(store, undo.id, undo.was) : undo.kind === "rule" ? takeBack(store, undo.rule.id) : undo.kind === "entered" ? removeLine(store, undo.id)
            : undo.kind === "named" ? undoName(store, undo.offer) : undo.kind === "unnamed" ? saveName(store, undo.was)
            : undo.kind === "unpaired" ? setUnpaired(store, undo.id, undo.other, false)
            : undo.kind === "back" ? payBack(store, undo.id, undo.was.owed, undo.was.category)
            : putBack(store, undo.lines, undo.records))) setUndo(null);
        }}>{t("ledgerUndo")}</button>
      </Snack>}
      {shown.total > shown.rows.length && <MoreLines key={shown.rows.length} left={shown.total - shown.rows.length} total={shown.total} more={() => setMost(most + MORE)} />}
    </Shell>
  );
}

/** A day as the heading over its lines, with its day of the week: "11 月 28 日 周六", "Saturday, November 28". */

const actionLabel = {
  sort: "ledgerSort", rename: "ledgerRename", split: "ledgerSplit", note: "ledgerNote",
  merchant: "ledgerSame", copy: "ledgerCopy",
} as const;
type Action = keyof typeof actionLabel;
type Side = "left" | "right";

/** Only the finger in play listens outside its row. Safari owns vertical pans and pinch zoom.
 * Scrub a paused animation rather than writing inline styles or redrawing the list per move. */
function useLinePress(menu: () => void, toggle: () => void) {
  const [side, setSide] = useState<Side | null>(null);
  const reset = useRef<(() => void) | null>(null);
  const suppress = useRef(false);
  useLayoutEffect(() => () => reset.current?.(), []);
  const close = () => reset.current?.();
  function start(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0) return;
    const head = event.currentTarget as HTMLButtonElement;
    const { pointerId, clientX, clientY } = event;
    suppress.current = false;
    // Leave the screen edge to the phone's back gesture.
    if (event.pointerType === "touch" && clientX < 24) return;
    suppress.current = !!reset.current;
    if (reset.current) return close();
    const wrap = head.parentElement!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = parseFloat(getComputedStyle(head).getPropertyValue("--dur-exit"));
    let slide: Animation | undefined;
    let direction: Side | null = null;
    let progress = 0, width = 0;
    const timer = window.setTimeout(() => {
      suppress.current = true;
      close();
      menu();
    }, 500);
    const outside = (e: PointerEvent) => {
      if (!e.isPrimary || !wrap.contains(e.target as Node)) close();
    };
    const stop = () => {
      clearTimeout(timer);
      head.removeEventListener("pointermove", move);
      head.removeEventListener("pointerup", finish);
      head.removeEventListener("pointercancel", close);
      head.removeEventListener("lostpointercapture", close);
    };
    const dismiss = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    reset.current = () => {
      reset.current = null;
      stop();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", close, true);
      document.removeEventListener("keydown", dismiss);
      window.removeEventListener("blur", close);
      slide?.cancel();
      setSide(null);
    };
    function move(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - clientX;
      const dy = e.clientY - clientY;
      if (!direction) {
        if (Math.hypot(dx, dy) < 9) return;
        suppress.current = true;
        clearTimeout(timer);
        if (Math.abs(dx) < Math.abs(dy) * 1.3) return close();
        direction = dx < 0 ? "left" : "right";
        const rail = wrap.querySelector<HTMLElement>(`.line-rail.${direction}`);
        if (!rail) return close();
        width = rail.offsetWidth;
        setSide(direction);
        slide = head.animate([{ transform: "none" }, { transform: `translateX(${Math.sign(dx) * width}px)` }], { duration, fill: "both" });
        slide.pause();
      }
      progress = Math.max(0, Math.min(1, (direction === "left" ? -dx : dx) / width));
      slide!.currentTime = progress * duration;
    }
    function finish(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      stop();
      if (!slide) return close();
      if (progress <= 1 / 3) {
        if (reduce) return close();
        slide.onfinish = close;
        slide.reverse();
      } else if (reduce) slide.finish();
      else slide.play();
    }
    head.setPointerCapture(pointerId);
    head.addEventListener("pointermove", move);
    head.addEventListener("pointerup", finish);
    head.addEventListener("pointercancel", close);
    head.addEventListener("lostpointercapture", close);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("scroll", close, true);
    document.addEventListener("keydown", dismiss);
    window.addEventListener("blur", close);
  }
  return { side, close, events: {
    onPointerDown: start,
    onClick: (e: MouseEvent) => { if (!e.detail || !suppress.current) toggle(); },
    onContextMenu: (e: MouseEvent) => { e.preventDefault(); if (e.button === 2) { close(); menu(); } },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) { e.preventDefault(); close(); menu(); }
    },
  } };
}

/** A modal action sheet takes one Back step. Keep the ledger state on both sides
 * so the app's own popstate handler can restore the same account and search. */
function LineMenu({ name, actions, done }: { name: string; actions: Action[]; done: (action?: Action) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pushed = useRef(false);
  // Lifting the finger that opened the sheet can click whatever is now underneath it.
  // Only accept a pointer click that also started inside this dialog. Keyboard clicks have no detail.
  const pressed = useRef(false);
  useLayoutEffect(() => {
    const sheet = dialog.current!;
    lineSheet.open = true;
    lineSheet.backs = 0;
    sheet.showModal();
    const detach = attachSheet(sheet, () => choose());
    const back = () => { pushed.current = false; sheet.close(); done(); };
    try {
      history.pushState({ ...history.state, lineActions: true }, "");
      pushed.current = true;
      window.addEventListener("popstate", back);
    } catch { /* Safari may rate-limit history while typing. Escape and Cancel still work. */ }
    return () => { lineSheet.open = false; detach(); window.removeEventListener("popstate", back); sheet.close(); };
  }, []);
  function choose(action?: Action) {
    dialog.current?.close();
    // Wait for Back before opening a merchant's history on its own step.
    if (pushed.current && history.state?.lineActions) {
      if (action === "merchant") window.addEventListener("popstate", () => done(action), { once: true });
      lineSheet.backs += 1;
      history.back();
      if (action === "merchant") return;
    }
    done(action);
  }
  return <dialog class="line-menu panel" ref={dialog} aria-label={name}
    onPointerDown={() => { pressed.current = true; }}
    onClickCapture={(e) => {
      if (e.detail && !pressed.current) { e.preventDefault(); e.stopPropagation(); }
      pressed.current = false;
    }}
    onCancel={(e) => { e.preventDefault(); choose(); }}
    onClick={(e) => { if (e.target === e.currentTarget) choose(); }}>
    <div>
      <strong class="list-main">{name}</strong>
      <div class="list">
        {actions.map((action) => <button type="button" key={action} class="pick list-item" onClick={() => choose(action)}>{t(actionLabel[action])}</button>)}
      </div>
      <button type="button" class="btn btn-block btn-quiet" onClick={() => choose()}>{t("ledgerRuleCancel")}</button>
    </div>
  </dialog>;
}

/** One transaction: a line that opens to what can be done with it. */
function Line({ row, part, balance, merchantLines, all, open, toggle, categoryText, usual, store, own, did, made }: {
  row: Shown;
  part?: number;
  balance?: number | null;
  merchantLines?: () => void;
  all: boolean;
  open: boolean;
  toggle: () => void;
  categoryText: (id: string | null) => string;
  /** the categories shown first, for money in and out */
  usual: Usual;
  store: Store;
  own: ReadonlySet<string>;
  did: (outcome: { ok: true } | { ok: false; why: string }) => boolean;
  made: (undo: Undo) => void;
}) {
  const { txn, account, classified } = row;
  const said = classified.merchant ?? lineTitle(txn), name = merchantText(said, own), worded = wording(txn);
  const [note, setNote] = useState(txn.note ?? "");
  const [words, setWords] = useState<string | null>(null);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [noWords, setNoWords] = useState(false);
  const panel = `line-${txn.id}`;
  const current = classified.category;
  const [menu, setMenu] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  /** the one way of changing the line that is open under it */
  const [way, setWay] = useState<"rename" | "split" | "back" | null>(null);
  const [copied, setCopied] = useState<Key | null>(null);
  const head = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  // (pressed: it stays under the finger while another line closes, and its categories come into sight)
  const pressed = useRef<(() => void) | null>(null);
  const press = useLinePress(() => setMenu(true), () => { pressed.current = head.current && hold(head.current); toggle(); });
  useLayoutEffect(() => {
    pressed.current?.();
    if (open && pressed.current && head.current) lift(head.current, editor.current?.querySelector(".tiles") ?? editor.current ?? head.current);
    pressed.current = null;
  }, [open]);
  const actions = (Object.keys(actionLabel) as Action[]).filter((a) =>
    a === "sort" ? !txn.splits?.length : a === "split" ? !txn.pair : a === "merchant" ? !!merchantLines : true);
  const run = (next?: Action) => {
    press.close();
    setMenu(false);
    head.current?.focus({ preventScroll: true });
    if (!next) return;
    if (next === "merchant") return merchantLines?.();
    if (next === "copy") {
      void (async () => {
        try {
          await navigator.clipboard.writeText(toDecimalString(txn.amount, account.currency));
          setCopied("ledgerCopied");
        } catch { setCopied("ledgerCopyFailed"); }
      })();
      return;
    }
    setAction(next);
    if (!open) toggle();
  };
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 3000);
    return () => clearTimeout(timer);
  }, [copied]);
  useLayoutEffect(() => {
    if (!action || !open) return;
    if (action === "split" || action === "rename") setWay(action);
    const target = action === "sort" ? ".tile" : action === "rename" ? ".name-line input" :
      action === "note" ? ".line-note" : ".split-part input";
    requestAnimationFrame(() => {
      const control = editor.current?.querySelector<HTMLElement>(target);
      control?.focus({ preventScroll: true });
      control?.scrollIntoView({ block: "center" });
    });
    setAction(null);
  }, [action, open]);
  function rail(side: Side, items: Action[]) {
    const buttons = items.filter((a) => actions.includes(a));
    if (!buttons.length) return null;
    return <div class={`line-rail row ${side}`} aria-hidden={press.side !== side}>
      {buttons.map((a) => <button type="button" key={a} class={a === "split" ? "btn btn-quiet" : "btn btn-primary"} tabIndex={press.side === side ? 0 : -1} onClick={() => run(a)}>{t(actionLabel[a])}</button>)}
    </div>;
  }
  const pick = (category: string | null): void => {
    const was = txn.category ?? null;
    // (filed, and learned for its merchant where that moves nothing: the lines like it, and a later statement's, follow)
    const result = chooseAndLearn(store, txn.id, category);
    if (!did(result) || !result.ok) return;
    made(result.learned && category !== null ? { kind: "learned", id: txn.id, was, now: category, rule: result.learned.rule, filed: result.learned.filed } : { kind: "choice", id: txn.id, was, now: category ?? null });
    // a category chosen by hand that nothing was learned from: offered as a rule for the lines like it, shown first
    setWords(category !== null && !result.learned && !isCardPaid(category) ? ruleWords(txn) : null);
    setOffer(null);
  };
  const today = todayHere(), paid = paidWords(store, row, today, own), toCard = open ? cardPaid(store, row, today) : null, kind = current === null ? undefined : bookOf(store).categories.find((c) => c.id === current)?.kind;
  /** only between the person's own accounts, or to a card whose purchases count: said, and quieter, for it is in no sum */
  const moved = txn.pair !== undefined || (!txn.splits?.length && kind === "transfer");
  // (pay, interest and the person's own moves are nobody's part of anything)
  const shared = txn.pair === undefined && (txn.amount < 0 ? kind !== "transfer" : !txn.splits?.length && (kind === undefined || kind === "expense" || current === "other-income"));
  /** What money that came is for, as the person says; and that it can be taken back. */
  const say = (came: string, owed: string | null): void => {
    const line = shownOf(store, came);
    if (!line || !did(payBack(store, came, owed))) return;
    made({ kind: "back", id: came, now: owed, was: { owed: line.txn.back ?? null, category: line.txn.category } });
    if (row.txn.amount > 0) setWay(null);
  };
  return (
    <li class="list-item line">
      <div class="line-track">
      {rail("right", ["merchant"])}
      {rail("left", ["sort", "split"])}
      <button type="button" class="pick line-head" ref={head} aria-expanded={open} aria-controls={panel} {...press.events}>
        {/* (its category's sign, beside what it is; the amount at the end of the first line, money in in green) */}
        {txn.splits?.length ? <Sign d={SIGN.split} class="line-key" /> : <Swatch category={current} class="line-key" />}
        <span class="list-main">
          <span><MerchantName name={said} own={own} /></span>
        </span>
        {(classified.merchant !== undefined || name !== worded) && (open || ![name, said].some((n) => repeatsName(asWorded(titleWords(txn)), n))) && (
          <span class="list-sub line-words">{worded}</span>
        )}
        {/* (closed, what it is filed under and whose it is; who filed it is said once it is open) */}
        <span class="list-sub facts">
          {txn.splits?.length ? txn.splits.map((p, i) => <span key={i}>{categoryText(p.category)} · {moneyText(p.amount, account.currency)}</span>) : <span class={isUnsorted(row) ? "line-unsorted" : undefined}>{categoryText(current)}</span>}
          {moved && <span>{t(txn.amount < 0 ? "notSpent" : "notIncome")}</span>}
          {all && <span>{heldName(account.name)}</span>}
          {row.told && <span>{t("fxAbout", { amount: amountText(Math.abs(row.told.amount), row.told.currency) })}</span>}
          {open && (txn.splits?.length ? <span class="line-source">{t("sourceSplit")}</span> : classified.source !== "none" && <span class="line-source">{t(txn.importId === undefined && SOURCE[classified.source] === "sourceKind" ? "sourceWords" : SOURCE[classified.source])}</span>)}
          {open && txn.importId === undefined && <span class="line-source">{t(unconfirmed(txn) ? "sourceHeard" : "sourceEntered")}</span>}
        </span>
        {part !== undefined && <span class="list-sub">{t("askPart", { amount: moneyText(part, counted(row).currency) })}</span>}
        {paid && <span class="list-sub">{paid}</span>}
        {txn.note && <span class="list-sub">{heldName(txn.note)}</span>}
        {balance !== undefined && <span class="list-sub line-balance">{balance === null ? t("worthUnknown") : t("ledgerBalance", { amount: amountText(balance, account.currency) })}</span>}
        <span class={`amount line-amount${moved ? " is-moved" : txn.amount > 0 ? " is-in" : ""}`}>{moneyText(txn.amount, account.currency)}</span>
      </button>
      </div>
      {menu && <LineMenu name={name} actions={actions} done={run} />}
      {copied && <Note tone={copied === "ledgerCopied" ? "done" : "error"}>{t(copied)}</Note>}
      {open && (
        <div class="editor" ref={editor} id={panel}>
          {/* what it is filed under comes first: that is what a line is mostly opened for */}
          {!txn.splits?.length && classified.source !== "back" && <CategoryPick legend={t("ledgerCategory")} usual={txn.amount < 0 ? usual.out : usual.in} groups={offeredFor(store, txn.amount)} current={current === CARD_BILL ? CARD_PAYMENT : current} pick={pick} />}
          {toCard ? <PaidToCard paid={toCard} row={row} today={today} say={sayPaidOf(store, did, made)} rules={classified.source === "user" ? () => pick(null) : undefined} /> : <div class="line-why">
            <p class="hint">{sentences(txn.splits?.length ? t("whySplit") : txn.pair !== undefined && classified.source === "user" ? t("whyUserPair") : why(classified, store, today, txn.importId !== undefined), ...(unconfirmed(txn) ? [t("whyHeard"), ...(txn.heard!.about ? [t("whyHeardAbout")] : [])] : txn.importId === undefined ? [t("whyEntered")] : []))}</p>
            {!txn.splits?.length && classified.source === "user" && <button type="button" class="more-link" onClick={() => pick(null)}>{t("ledgerBackToRules")}</button>}
          </div>}
          {!txn.splits?.length && words !== null && current !== null && !offer && (
            <div class="field">
              <label class="field-label" for={`${panel}-words`}>
                {t("ledgerRuleWords")}
              </label>
              <input id={`${panel}-words`} value={words} maxLength={PHRASE_MAX} autoComplete="off" onInput={(e) => (setWords((e.currentTarget as HTMLInputElement).value), setNoWords(false))} aria-invalid={noWords} />
              {noWords && <Note tone="error">{t("ledgerRuleNoWords")}</Note>}
              <button
                type="button"
                class="btn btn-quiet btn-small"
                onClick={() => {
                  const offered = offerRule(store, words, current);
                  setNoWords(offered === null);
                  setOffer(offered);
                }}
              >
                {t("ledgerRuleOffer", { words, category: categoryText(current) })}
              </button>
            </div>
          )}
          {!txn.splits?.length && offer && (
            <div class="panel">
              <p>{offer.changes.length ? t("ledgerRuleChanges", { n: offer.changes.length }) : t("ledgerRuleNone")}</p>
              {offer.changes.length > 0 && (
                <ul class="list">
                  {offer.changes.slice(0, 5).map((c) => (
                    <li class="list-sub" key={c.txn.id}>
                      {t("ledgerRuleChange", { day: dayText(c.txn.posted, todayHere()), words: wording(c.txn), from: categoryText(c.from.category), to: categoryText(c.to.category) })}
                    </li>
                  ))}
                </ul>
              )}
              <div class="row">
                <button
                  type="button"
                  class="btn btn-primary btn-small"
                  onClick={() => {
                    if (!did(makeRule(store, offer.rule))) return;
                    made({ kind: "rule", rule: offer.rule, changed: offer.changes.length });
                    setOffer(null);
                    setWords(null);
                  }}
                >
                  {t("ledgerRuleMake")}
                </button>
                <button type="button" class="btn btn-quiet btn-small" onClick={() => setOffer(null)}>
                  {t("ledgerRuleCancel")}
                </button>
              </div>
            </div>
          )}
          <form class="field" onSubmit={(e) => { e.preventDefault(); did(noteOn(store, txn.id, note)); }}>
            <label class="field-label" for={`${panel}-note`}>
              {t("ledgerNote")}
            </label>
            <div class="line-note-row">
              <input class="line-note" id={`${panel}-note`} value={note} maxLength={NOTE_MAX} autoComplete="off" enterKeyHint="done" onInput={(e) => setNote((e.currentTarget as HTMLInputElement).value)} />
              {note !== (txn.note ?? "") && <button type="submit" class="btn btn-primary btn-small">{t("ledgerNoteSave")}</button>}
            </div>
          </form>
          <div class="line-ways">
            {merchantLines && <button type="button" class="way" onClick={merchantLines}><span>{t("ledgerMerchantLines", { merchant: merchantText(lineMerchant(txn, classified), own) })}</span><Chevron /></button>}
            {/* (somebody's part of what was paid for them too: from the money that came, or from what it was for) */}
            {classified.source === "back" ? <button type="button" class="way" onClick={() => say(txn.id, null)}><span>{t("backWayNot")}</span></button>
              : shared && <button type="button" class="way" aria-expanded={way === "back"} onClick={() => setWay(way === "back" ? null : "back")}><span>{t(txn.amount > 0 ? "backWay" : "backWayFrom")}</span><Chevron /></button>}
            {way === "back" && <PaidBack store={store} row={row} today={today} own={own} say={say} wait={(owed) => did(waitFor(store, txn.id, owed))} />}
            <button type="button" class="way" aria-expanded={way === "rename"} onClick={() => setWay(way === "rename" ? null : "rename")}><span>{t("ledgerRename")}</span><Chevron /></button>
            {way === "rename" && <NameLine txn={txn} store={store} did={did} made={made} />}
            {txn.pair === undefined && <button type="button" class="way" aria-expanded={way === "split"} onClick={() => setWay(way === "split" ? null : "split")}><span>{t("ledgerSplit")}</span><Chevron /></button>}
            {txn.pair === undefined && way === "split" && <SplitLine row={row} store={store} categoryText={categoryText} changed={did} close={() => setWay(null)} />}
            {!!txn.splits?.length && <button type="button" class="way" onClick={() => { if (did(splitLine(store, txn.id, null))) setWay(null); }}><span>{t("ledgerUnsplit")}</span></button>}
            {txn.pair !== undefined && <button type="button" class="way" onClick={() => {
              const other = txn.pair;
              if (other !== undefined && did(setUnpaired(store, txn.id, other, true))) made({ kind: "unpaired", id: txn.id, other });
            }}><span>{t("ledgerUnpair")}</span></button>}
            {txn.importId === undefined && <button type="button" class="way is-danger" onClick={() => {
              const result = removeLine(store, txn.id);
              if (did(result) && result.ok) made({ kind: "removed", lines: [result.removed], records: [] });
            }}><span>{t("ledgerRemoveLine")}</span></button>}
          </div>
        </div>
      )}
    </li>
  );
}

/** The person's word on such a payment, kept (`sayPaid`), and how it is taken back. */
const sayPaidOf = (store: Store, did: (outcome: { ok: true } | { ok: false; why: string }) => boolean, made: (undo: Undo) => void) => ({ txn }: Shown, spent: boolean): void => {
  const result = sayPaid(store, txn.id, spent);
  if (did(result) && result.ok) made({ kind: "paid", id: txn.id, was: txn.category ?? null, spent, ...(result.learned ? { rule: result.learned.rule } : {}) });
};

/** What is known of a payment to a card (src/app/cardpaid.ts), under the categories of its line, and what the person can say of it. */
function PaidToCard({ paid, row, today, say, rules }: { paid: CardPaid; row: Shown; today: string; say: (row: Shown, spent: boolean) => void; rules?: () => void }) {
  const go = useContext(WaysTo);
  const said = paid.is === "found" ? t("paidFound", { card: heldName(paid.card), day: dayText(paid.day, today) })
    : paid.is === "wait" ? t("paidWait", { card: heldName(paid.card), day: dayText(paid.to, today) })
    : paid.is === "none" ? t("paidNone", { day: dayText(row.txn.posted, today) })
    : paid.is === "before" ? t("paidBefore", { day: dayText(paid.from, today) }) : t(paid.is === "spent" ? "paidSpent" : "paidNoCard");
  return <div class="line-paid">
    {paid.is === "found" || paid.is === "none" ? <Note tone={paid.is === "found" ? "done" : "warn"}>{said}</Note> : <p class="hint">{said}</p>}
    {(paid.is !== "found" || rules) && <div class="row">
      {(paid.is === "none" || paid.is === "wait") && <button type="button" class={paid.is === "none" ? "btn btn-primary btn-small" : "btn btn-quiet btn-small"} onClick={() => say(row, true)}>{t("paidCount")}</button>}
      {paid.is === "spent" && <button type="button" class="btn btn-quiet btn-small" onClick={() => say(row, false)}>{t("paidKeep")}</button>}
      {(paid.is === "none" || paid.is === "before" || paid.is === "no-card") && <button type="button" class="btn btn-quiet btn-small" onClick={() => go?.("import")}>{t("paidImport")}</button>}
      {rules && paid.is !== "spent" && <button type="button" class="more-link" onClick={rules}>{t("ledgerBackToRules")}</button>}
    </div>}
  </div>;
}

/** Asked over the lines: payments to a card, by the bank's words, that no card here got. One way of wording them at a time. */
function PaidUnfound({ one: { row, more }, today, say, later }: { one: Unfound; today: string; say: (spent: boolean) => void; later: () => void }) {
  return <section class="panel unfound-paid" aria-labelledby="unfound-paid">
    <h2 class="sub" id="unfound-paid">{t("paidAskTitle")}</h2>
    <ul class="list"><li class="list-item">
      <span class="list-main">{amountText(row.txn.amount, row.account.currency)} · {heldName(row.account.name)}</span>
      <span class="list-sub">{dayText(row.txn.posted, today)} · {wording(row.txn)}</span>
    </li></ul>
    <p class="hint">{sentences(t("paidAskWhy"), ...(more ? [t("paidAskMore", { n: more })] : []))}</p>
    <div class="row">
      <button type="button" class="btn btn-primary btn-small" onClick={() => say(true)}>{t("paidCount")}</button>
      <button type="button" class="btn btn-quiet btn-small" onClick={() => say(false)}>{t("paidKeep")}</button>
      <button type="button" class="btn btn-quiet btn-small" onClick={later}>{t("moveLater")}</button>
    </div>
  </section>;
}

/**
 * The name this line's merchant goes by (aliases): the person's words for it, and the words that find its lines;
 * shown first for how many lines it will name, then saved, changed, or taken back.
 */
function NameLine({ txn, store, did, made }: { txn: Txn; store: Store; did: (outcome: { ok: true } | { ok: false; why: string }) => boolean; made: (undo: Undo) => void }) {
  const current = nameOf(store, txn);
  const [name, setName] = useState(current.alias?.name ?? (current.name !== undefined ? merchantText(current.name) : ""));
  const [phrase, setPhrase] = useState(current.alias?.phrase ?? ruleWords(txn));
  const [offer, setOffer] = useState<NameOffer | null>(null);
  const [wrong, setWrong] = useState(false);
  const panel = `name-${txn.id}`;
  // the offer takes the place of its button: the focus goes to the button that saves it (the count is read out)
  const save = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (offer) save.current?.focus(); }, [offer]);
  return (
    <div class="name-line">
      <div class="field">
        <label class="field-label" for={`${panel}-name`}>{t("ledgerName")}</label>
        <input id={`${panel}-name`} value={name} maxLength={NAME_MAX} autoComplete="off" aria-invalid={wrong} onInput={(e) => (setName((e.currentTarget as HTMLInputElement).value), setOffer(null), setWrong(false))} />
      </div>
      <div class="field">
        <label class="field-label" for={`${panel}-phrase`}>{t("ledgerNamePhrase")}</label>
        <input id={`${panel}-phrase`} value={phrase} maxLength={PHRASE_MAX} autoComplete="off" aria-invalid={wrong} onInput={(e) => (setPhrase((e.currentTarget as HTMLInputElement).value), setOffer(null), setWrong(false))} />
      </div>
      {wrong && <Note tone="error">{t("ledgerNameWrong")}</Note>}
      {offer ? (
        <div class="panel">
          <p role="status">{t("ledgerNameLines", { n: offer.lines, name: offer.alias.name })}</p>
          <div class="row">
            <button type="button" class="btn btn-primary btn-small" ref={save} onClick={() => {
              if (!did(saveName(store, offer.alias))) return;
              made({ kind: "named", offer });
              setOffer(null);
            }}>{t("ledgerNameSave")}</button>
            <button type="button" class="btn btn-quiet btn-small" onClick={() => setOffer(null)}>{t("ledgerRuleCancel")}</button>
          </div>
        </div>
      ) : (
        <button type="button" class="btn btn-quiet btn-small" onClick={() => {
          const offered = offerName(store, { phrase, name });
          setWrong(offered === null);
          setOffer(offered);
        }}>{t("ledgerNameOffer")}</button>
      )}
      {current.alias && <button type="button" class="link-btn" onClick={() => {
        const was = current.alias!;
        if (did(removeName(store, was.id))) made({ kind: "unnamed", was });
      }}>{t("ledgerNameRemove", { name: current.alias.name })}</button>}
    </div>
  );
}

function SplitLine({ row, store, categoryText, changed, close }: {
  row: Shown; store: Store; categoryText: (id: string | null) => string; close: () => void;
  changed: (result: { ok: true } | { ok: false; why: string }) => boolean;
}) {
  const { txn, account } = row;
  const categories = bookOf(store).categories.filter((c) => !c.hidden);
  const [parts, setParts] = useState<{ amount: string; category: string; note?: string }[]>(() =>
    txn.splits?.map((p) => ({ amount: toDecimalString(Math.abs(p.amount), account.currency), category: p.category ?? "", note: p.note })) ?? [{ amount: toDecimalString(Math.abs(txn.amount), account.currency), category: "" }, { amount: "", category: "" }]);
  const [error, setError] = useState(false);
  const [refused, setRefused] = useState(false);
  const amounts = parts.map((p) => parseAmount(p.amount, account.currency));
  // At most twelve MAX_MINOR amounts: this stays within safe integer arithmetic.
  const left = Math.abs(txn.amount) - amounts.reduce<number>((sum, n) => sum + Math.abs(n ?? 0), 0);
  const update = (i: number, field: "amount" | "category", value: string): void => {
    setParts(parts.map((p, n) => n === i ? { ...p, [field]: value } : p)); setError(false); setRefused(false);
  };
  return <div class="split-editor">
    <form onSubmit={(e) => {
      e.preventDefault();
      if (amounts.some((n) => n === null || n === 0) || left !== 0) return setError(true);
      const result = splitLine(store, txn.id, parts.map((p, i) => ({ category: p.category || null, amount: Math.abs(amounts[i]!) * Math.sign(txn.amount), ...(p.note ? { note: p.note } : {}) })));
      if (changed(result)) close(); else setRefused(true);
    }}>
      {parts.map((p, i) => {
        const bad = error && (amounts[i] === null || amounts[i] === 0);
        const id = `split-${txn.id}-${i}`;
        return <fieldset class="choices split-part" key={i}>
          <legend class="field-label">{t("ledgerPart", { n: i + 1 })}</legend>
          <div class="field"><label class="field-label" for={`${id}-amount`}>{t("columnAmount")}</label>
            <input id={`${id}-amount`} inputMode="decimal" value={p.amount} maxLength={40} aria-invalid={bad} aria-describedby={bad ? `${id}-error` : undefined} onInput={(e) => update(i, "amount", e.currentTarget.value)} />
            {bad && <p class="hint" role="alert" id={`${id}-error`}>{t("ledgerBadAmount")}</p>}
          </div>
          <div class="field"><label class="field-label" for={`${id}-category`}>{t("ledgerCategory")}</label>
            <select id={`${id}-category`} value={p.category} onChange={(e) => update(i, "category", e.currentTarget.value)}>
              <option value="">{t("uncategorized")}</option>
              {p.category && !categories.some((c) => c.id === p.category) && <option value={p.category}>{categoryText(p.category)}</option>}
              {categories.map((c) => <option key={c.id} value={c.id}>{categoryText(c.id)}</option>)}
            </select>
          </div>
          {parts.length > 2 && <button type="button" class="link-btn" onClick={() => { setParts(parts.filter((_, n) => n !== i)); setError(false); }}>{t("ledgerRemovePart")}</button>}
        </fieldset>;
      })}
      <p class="hint" role="status">{t("ledgerLeft", { amount: moneyText(left, account.currency) })}</p>
      {error && left !== 0 && <Note tone="error">{t("ledgerSplitTotal")}</Note>}
      {refused && <Note tone="error">{t("ledgerEditRefused")}</Note>}
      <div class="row">
        <button type="button" class="btn btn-quiet btn-small" disabled={parts.length >= 12} onClick={() => setParts([...parts, { amount: "", category: "" }])}>{t("ledgerAddPart")}</button>
        <button type="submit" class="btn btn-primary btn-small">{t("ledgerSplitSave")}</button>
        <button type="button" class="btn btn-quiet btn-small" onClick={close}>{t("ledgerRuleCancel")}</button>
      </div>
    </form>
  </div>;
}

/** Where a category came from, in a sentence (CLS-2). */
function why(classified: Classified, store: Store, today: string, onStatement: boolean): string {
  // (what a person wrote, or a phone's notice did, is on no statement)
  const says = t(onStatement ? "saysStatement" : "saysLine");
  switch (classified.source) {
    case "back": {
      const owed = shownOf(store, classified.by ?? "");
      return owed ? t("whyBack", { day: dayText(owed.txn.posted, today), name: merchantText(owed.classified.merchant ?? lineTitle(owed.txn), ownNames(store)) }) : t("whyNone");
    }
    case "user":
      return t("whyUser");
    case "pair":
      return t("whyPair");
    case "rule": {
      const rule = store.list("rule").find((r) => r.id === classified.by) as Rule | undefined;
      return t("whyRule", { words: rule?.text ?? "" });
    }
    case "card":
      return t("whyCard");
    case "funds":
      return t("whyFunds", { app: t(classified.by === "wechat" ? "wechat" : "alipay") });
    case "move":
      return t("whyMove", { says, words: classified.by ?? "" });
    case "kind":
      return t("whyKind", { says, words: classified.by ?? "" });
    case "alias":
    case "dictionary":
      return t("whyMerchant", { name: merchantText(classified.merchant ?? "", ownNames(store)) });
    case "list":
      return t("whyList");
    case "ai":
      return t("whyAi", { pct: Math.round((classified.confidence ?? 0) * 100) });
    default:
      return t("whyNone");
  }
}

/**
 * The account chosen in the list, renamed or put into another of its kind and currency (`renameAccount`, `joinAccounts`):
 * the same card under a new number, which the four digits alone can't tell. Putting one into another asks once more,
 * with how many lines move, since it is not taken back here.
 */
function AccountTools({ store, account, lines, did, joined, children }: { children?: ComponentChildren; store: Store; account: Account; lines: number; did: (outcome: { ok: true } | { ok: false; why: string }) => boolean; joined: (keep: string, name: string) => void }) {
  useLang();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(heldName(account.name));
  const [into, setInto] = useState("");
  const [sure, setSure] = useState(false);
  const [said, setSaid] = useState<{ tone: "done" | "error"; text: string } | null>(null);
  const others = joinable(store, account.id);
  const target = others.find((a) => a.id === into);
  if (!open) {
    return (
      <div class="row account-tools-open">
        {children}
        {!account.closed && <button type="button" class="btn btn-quiet btn-small" aria-expanded={false} onClick={() => setOpen(true)}>{t("accountTools")}</button>}
      </div>
    );
  }
  const rename = (e: Event): void => {
    e.preventDefault();
    const done = renameAccount(store, account.id, name);
    if (done.ok) {
      did(done);
      const now = accounts(store).find((a) => a.id === account.id)?.name ?? name;
      setName(now);
      setSaid({ tone: "done", text: t("accountRenamed", { name: now }) });
    } else setSaid({ tone: "error", text: t(done.why === "taken" ? "accountNameTaken" : "accountNameBad") });
  };
  const join = (): void => {
    if (!target) return;
    if (did(joinAccounts(store, target.id, account.id))) joined(target.id, target.name);
    else setSure(false);
  };
  return (
    <section class="panel account-tools" aria-labelledby="account-tools-title">
      <h2 class="sub" id="account-tools-title">{heldName(account.name)}</h2>
      <form class="field" onSubmit={rename}>
        <label class="field-label" for="account-name">{t("accountName")}</label>
        <div class="row account-tools-row">
          <input id="account-name" value={name} maxLength={ACCOUNT_NAME_MAX} autoComplete="off" onInput={(e) => (setName((e.currentTarget as HTMLInputElement).value), setSaid(null))} />
          <button type="submit" class="btn btn-primary btn-small">{t("accountNameSave")}</button>
        </div>
      </form>
      <div class="field">
        <p class="field-label">{t("accountJoin")}</p>
        <p class="hint">{t("accountJoinHint")}</p>
        {others.length === 0 ? (
          <p class="hint">{t("accountJoinNone")}</p>
        ) : (
          <>
            <label class="field-label sr-only" for="account-into">{t("accountJoinInto")}</label>
            <div class="row account-tools-row">
              <select id="account-into" value={into} onChange={(e) => (setInto((e.currentTarget as HTMLSelectElement).value), setSure(false), setSaid(null))}>
                <option value="">{t("accountJoinPick")}</option>
                {others.map((a) => <option value={a.id} key={a.id}>{heldName(a.name)}</option>)}
              </select>
              {target && !sure && <button type="button" class="btn btn-quiet btn-small" onClick={() => setSure(true)}>{t("accountJoinButton")}</button>}
            </div>
            {target && sure && (
              <>
                <p>{t("accountJoinSure", { from: heldName(account.name), to: heldName(target.name), n: lines })}</p>
                <div class="row">
                  <button type="button" class="btn btn-primary btn-small" onClick={join}>{t("accountJoinYes")}</button>
                  <button type="button" class="btn btn-quiet btn-small" onClick={() => setSure(false)}>{t("accountJoinNo")}</button>
                </div>
              </>
            )}
          </>
        )}
      </div>
      {said && <Note tone={said.tone}>{said.text}</Note>}
      <div class="row">
        <button type="button" class="btn btn-quiet btn-small" aria-expanded={true} onClick={() => setOpen(false)}>{t("accountToolsClose")}</button>
      </div>
    </section>
  );
}
