import { countUsage } from "./usage";
// Monthly amounts, edited under their category row. Vault lifetime follows Ledger.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { usualOf, usualSpan } from "../../../src/app/average";
import { budgetsOf, progressOf } from "../../../src/app/budgets";
import { billsOf } from "../../../src/app/left";
import { firstBudgets, removeBudget, setBudget } from "../../../src/app/budgetset";
import { budgetStep, rounded } from "../../../src/app/steps";
import { inOne } from "../../../src/app/onemoney";
import { overviewData } from "../../../src/app/overview";
import { summarize, type Totals } from "../../../src/core/analytics";
import { CATEGORIES } from "../../../src/core/classify";
import { addMonths, monthOf, type Day } from "../../../src/core/dates";
import { accounts, bookOf, txns } from "../../../src/app/ledger";
import { parseAmount, toDecimalString } from "../../../src/core/amounts";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { listed, type SharePick, type Changed } from "../../../src/app/transactions";
import { getLang, t } from "../i18n";
import { amountText, joined, Note, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { Empty } from "./Empty";
import { monthName, monthSaid } from "./charts";
import { Chevron, Swatch } from "./glyphs";
import { Info } from "./Info";
import { percent } from "./meters";
import { BudgetMeter, budgetSpent, budgetWords, Ring } from "./rings";
import { isDemo, openRoom, roomRemote, type Room } from "./room";
import { Snack } from "./Snack";
import { Stepper } from "./Stepper";

export type BudgetPosition = { currency: string; category: string | null; value: string; other: boolean };

export function Budgets({ vault, at, remember, spent, back, locked, gone, signedOut }: { vault: OpenVault; at?: BudgetPosition; remember?: (at: BudgetPosition) => void; spent?: (share: SharePick) => void; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [version, setVersion] = useState(0);
  const [sync, setSync] = useState<Sync>("working");
  const [selected, setSelected] = useState(at?.currency ?? "");
  // Until toggled, also open the group if a reclassification in the ledger moved the draft there.
  const [other, setOther] = useState<boolean | undefined>(at?.other || undefined);
  const [open, setOpen] = useState<string | null>(at?.category ?? null);
  const [value, setValue] = useState(at?.value ?? "");
  const [invalid, setInvalid] = useState(false);
  const [failed, setFailed] = useState(false);
  // a wrong amount moves the focus to its field each time (so it is read again), and a closed editor gives it back to its row
  const [tries, setTries] = useState(0);
  const [backTo, setBackTo] = useState<string | null>(null);
  /** the categories whose budgets were set in one press, while that can be taken back */
  const [together, setTogether] = useState<string[] | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const rowButtons = useRef(new Map<string, HTMLButtonElement>());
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


  useEffect(() => { if (tries) field.current?.focus(); }, [tries]);
  useEffect(() => {
    if (backTo === null) return;
    rowButtons.current.get(backTo)?.focus();
    setBackTo(null);
  }, [backTo]);

  const today = todayHere();
  const store = room && typeof room === "object" ? room.store : null;
  // (what is added up is told in one currency; what is changed is the book itself: onemoney.ts)
  const book = store && inOne(store);
  const currencies = book ? [...new Set(accounts(book).filter((a) => !a.closed).map((a) => a.currency))].sort() : [];
  // (with no account yet, somebody who wants to begin with a budget sets it in dollars: onemoney.ts)
  const currency = currencies.includes(selected) ? selected : currencies[0] ?? "CAD";
  const [usual, span] = useMemo(() => store ? [usualOf(store, today), usualSpan(store, today, currency)] as const : [[], null] as const, [store, version, today, currency]);
  const { totals, recent, bills } = useMemo(() => {
    if (!book) return { totals: {} as Record<string, Totals>, recent: {} as Record<string, Totals>, bills: undefined };
    const first = `${monthOf(today)}-01` as Day;
    const { entries, kindOf } = overviewData(book, { from: span ? `${span.from}-01` : addMonths(today, -3), to: today, asOf: today });
    return {
      totals: summarize(entries, kindOf, { from: first, to: today }),
      // A purchase counts even if refunded or too small for a rounded average. The average still uses complete months.
      recent: summarize(entries.filter((e) => e.amount < 0), kindOf),
      bills: billsOf(book, today),
    };
  }, [book, version, today, span]);
  // (one whole month is no average: it is said as that month's)
  const once = span && span.from === span.to ? monthSaid(span.from) : null, lately = span ? t("budgetsSpan", { from: monthName(span.from), to: monthName(span.to) }) : t("budgetsLately");
  if (!store || !book) return <Shell back={back} heading="budgetsTitle">
    {room === "taken" || room === "broken" ? <Note tone="error">{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note> : <p class="hint" role="status">{t("working")}</p>}
  </Shell>;
  const budgets = budgetsOf(book).filter((b) => b.currency === currency);
  const averages = new Map(usual.filter((u) => u.currency === currency).map((u) => [u.category, u.amount]));
  const amounts = new Map(budgets.map((b) => [b.category, b.amount]));
  const standing = progressOf(budgetsOf(book), totals, today, bills).filter((p) => p.currency === currency);
  const where = new Map(standing.map((p) => [p.category, p]));
  const [budgeted, spentAll, comingAll] = standing.reduce<[number, number, number]>(([a, s, c], p) => [a + p.amount, s + p.spent, c + p.coming], [0, 0, 0]);
  const overCount = standing.filter((p) => p.state === "over").length;
  const name = (c: { zh: string; en: string }): string => getLang() === "zh" ? c.zh : c.en;
  const wentOut = (id: string): number => recent[currency]?.byCategory[id] ?? 0;
  // (nothing is known of what somebody new spends: the categories are in the order they have everywhere else)
  const fresh = !txns(book).length;
  const rows = bookOf(store).categories.filter((c) => c.kind === "expense" && (!c.hidden || amounts.has(c.id) || averages.has(c.id) || wentOut(c.id) > 0)).sort((a, b) => {
    const group = (id: string): number => amounts.has(id) ? 0 : averages.has(id) ? 1 : 2;
    return group(a.id) - group(b.id) || (group(a.id) === 0 ? amounts.get(b.id)! - amounts.get(a.id)! : group(a.id) === 1 ? averages.get(b.id)! - averages.get(a.id)! : wentOut(b.id) - wentOut(a.id))
      || (fresh ? CATEGORIES.findIndex((c) => c.id === a.id) - CATEGORIES.findIndex((c) => c.id === b.id) : 0) || name(a).localeCompare(name(b), getLang() === "zh" ? "zh-CN" : "en") || a.id.localeCompare(b.id);
  });
  const first: typeof rows = [], rest: typeof rows = [];
  for (const c of rows) {
    if (amounts.has(c.id) || wentOut(c.id)) first.push(c);
    else rest.push(c);
  }
  const expanded = other ?? rest.some((c) => c.id === open);
  const offered = budgets.length ? [] : firstBudgets(book, usual, currency, today);
  const bare = fresh && !budgets.length && (isDemo() || sync !== "working");
  const changed = (id: string, result: Changed): void => {
    setTogether(null);
    setFailed(!result.ok);
    if (result.ok) { setOpen(null); setBackTo(id); keep(store); }
  };
  const list = (items: typeof rows, id?: string) =>
    <ul class="list budget-rows" id={id}>{items.map((c) => {
      const amount = amounts.get(c.id), average = averages.get(c.id);
      const editing = open === c.id, panel = "budget-" + c.id;
      // (being set, the row already stands as it would with the amount in the field)
      const tried = editing ? parseAmount(value, currency) : null;
      const p = tried !== null && tried > 0 ? progressOf([{ id: "", category: c.id, currency, amount: tried, made: "" }], totals, today, bills)[0] : where.get(c.id);
      const share = { month: monthOf(today), currency, category: c.id };
      // Budgets stop at today and floor negative spending at zero; the ledger retains the whole month's net.
      const net = editing && spent ? listed(store, { share, most: 0 }).spent ?? 0 : 0;
      return <li key={c.id}>
        <button type="button" class={`list-item pick budget-row ${p ? "budget-" + p.state : "is-unset"}`} ref={(el) => { if (el) rowButtons.current.set(c.id, el); else rowButtons.current.delete(c.id); }} aria-expanded={editing} aria-controls={editing ? panel : undefined} onClick={() => {
          setOpen(editing ? null : c.id); setInvalid(false); setFailed(false);
          // (none set: what is usually spent, in round figures, is there to start from)
          const from = amount ?? (average === undefined ? null : rounded(average, currency));
          setValue(from === null ? "" : toDecimalString(from, currency));
        }}>
          <Swatch category={c.id} />
          <span class="budget-name">{name(c)}</span>
          <span class="budget-words">{p ? budgetWords(p) : t("budgetsSetOne")}</span>
          {(p || average !== undefined) && <span class="budget-spent">{p ? budgetSpent(p) : once ? t("budgetsOnce", { month: once, amount: amountText(average!, currency) }) : t("budgetsUsual", { lately, amount: amountText(average!, currency) })}</span>}
          {p && <BudgetMeter p={p} />}
        </button>
        {editing && <form class="budget-editor" id={panel} noValidate onSubmit={(e) => {
          e.preventDefault();
          const amount = parseAmount(value, currency);
          if (amount === null || amount <= 0) { setInvalid(true); setTries((n) => n + 1); return; }
          setInvalid(false); const saved = setBudget(store, { category: c.id, currency, amount }); if (saved.ok) countUsage("budget-set"); changed(c.id, saved);
        }}>
          <div class="field">
            <label class="field-label" for={panel + "-amount"}>{t("budgetsLabel", { category: name(c) })}</label>
            <Stepper id={panel + "-amount"} field={field} value={value} currency={currency} step={budgetStep} invalid={invalid} describedBy={invalid ? panel + "-error" : undefined} change={(v) => { setValue(v); setInvalid(false); }} />
            {invalid && <p class="field-error" id={panel + "-error"} role="alert">{t("budgetsInvalid")}</p>}
          </div>
          {average !== undefined && <button type="button" class="budget-average" onClick={() => { setValue(toDecimalString(average, currency)); setInvalid(false); }}>{once ? t("budgetsAsIn", { month: once, amount: amountText(average, currency) }) : t("budgetsAverage", { amount: amountText(average, currency) })}</button>}
          {failed && <Note tone="error">{t("budgetsFailed")}</Note>}
          <div class="row">
            <button type="submit" class="btn btn-primary">{t("budgetsSave")}</button>
            <button type="button" class="btn btn-quiet" onClick={() => { setOpen(null); setBackTo(c.id); }}>{t("budgetsCancel")}</button>
            {amount !== undefined && <button type="button" class="budget-remove" onClick={() => {
              // (already removed on another device: gone either way)
              const removed = removeBudget(store, c.id, currency);
              if (!removed.ok && removed.why !== "unknown") return changed(c.id, removed);
              // Keep the row reachable when focus returns to it in the other group.
              if (!wentOut(c.id)) setOther(true);
              changed(c.id, { ok: true });
            }}>{t("budgetsRemove")}</button>}
          </div>
          {spent && !fresh && <div class="info-head">
            <button type="button" class="budget-lines" onClick={() => {
              remember?.({ currency, category: c.id, value, other: expanded });
              spent(share);
            }}><span>{t("budgetsLines")}<small>{t("budgetsLinesNet", { amount: amountText(net, currency) })}</small></span><Chevron /></button>
            {where.get(c.id) && where.get(c.id)!.spent !== net && <Info topic="budget-net" title={t("budgetsLines")}>{t("budgetsLinesDifference")}</Info>}
          </div>}
        </form>}
      </li>;
    })}</ul>;
  return <Shell back={back} heading="budgetsTitle" aside={standing.length > 0 && <Info topic="budget-bars" title={t("budgetsTitle")}>{t("budgetsTick")}</Info>}>
    {!isDemo() && <SyncLine sync={sync} />}
    {!isDemo() && typeof room === "object" && room?.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {currencies.length > 1 && <div class="row budget-currencies" role="group" aria-label={t("budgetsCurrency")}>{currencies.map((code) =>
      <button type="button" class="btn btn-quiet" key={code} aria-pressed={code === currency} onClick={() => { setSelected(code); setOpen(null); setOther(false); setTogether(null); }}>{code}</button>)}</div>}
    {standing.length > 0 && <section class="wallet-front budget-summary" aria-labelledby="budget-month">
      <span class="wallet-light" aria-hidden="true" />
      <Ring share={spentAll / budgeted * 100} tone={overCount > 0 || spentAll > budgeted ? "over" : standing.some((p) => p.state === "ahead") ? "warn" : "goal"} label={percent(spentAll, budgeted)} />
      <div class="budget-summary-words">
        <h2 class="hint" id="budget-month">{t("budgetsMonth")}</h2>
        <p class="budget-summary-left">{spentAll <= budgeted ? t("budgetsWithin", { left: amountText(budgeted - spentAll, currency) }) : t("budgetsOver", { amount: amountText(spentAll - budgeted, currency) })}</p>
        <p class="hint">{t("budgetsSpent", { spent: amountText(spentAll, currency), amount: amountText(budgeted, currency) })}</p>
        {comingAll > 0 && <p class="hint">{t("budgetsComing", { amount: amountText(comingAll, currency) })}</p>}
        {overCount > 0 && <p class="hint">{t("budgetsOverCount", { n: overCount })}</p>}
      </div>
    </section>}
    {/* (none set: what is usually spent makes a first set in one press, taken back in one) */}
    {offered.length > 1 && <section class="wallet-front budget-start" aria-labelledby="budget-start">
      <span class="wallet-light" aria-hidden="true" />
      <h2 class="sub" id="budget-start">{t("budgetsStart")}</h2>
      <p>{joined(t("budgetsStartWhy", { lately, n: offered.length, amount: amountText(offered.reduce((sum, u) => sum + u.amount, 0), currency) }))}</p>
      <button type="button" class="btn btn-primary" onClick={() => {
        const set = offered.filter(({ category, amount }) => setBudget(store, { category, currency, amount }).ok).map((u) => u.category);
        setFailed(set.length < offered.length);
        if (!set.length) return;
        countUsage("budget-set");
        setOpen(null);
        setTogether(set);
        setBackTo(set[0]!);
        keep(store);
      }}>{t("budgetsStartGo", { n: offered.length })}</button>
      {failed && !open && <Note tone="error">{t("budgetsFailed")}</Note>}
    </section>}
    {bare && <Empty like="groceries" title={t("budgetsNew")} why={t("budgetsNewWhy")} />}
    {first.length > 0 && list(first)}
    {rest.length > 0 && <>
      <button type="button" class="btn btn-quiet btn-block budget-other" aria-expanded={expanded} aria-controls={expanded ? "budget-others" : undefined} onClick={() => setOther(!expanded)}>
        {bare ? t("budgetsPick") : t(span ? "budgetsOtherOld" : "budgetsOther", { n: rest.length })}<span aria-hidden="true">{expanded ? "▴" : "▾"}</span>
      </button>
      {expanded && list(rest, "budget-others")}
    </>}
    {together && <Snack said={t("budgetsStarted", { n: together.length })} close={() => setTogether(null)}>
      <button type="button" onClick={() => {
        for (const category of together) removeBudget(store, category, currency);
        setTogether(null);
        keep(store);
      }}>{t("ledgerUndo")}</button>
    </Snack>}
  </Shell>;
}
