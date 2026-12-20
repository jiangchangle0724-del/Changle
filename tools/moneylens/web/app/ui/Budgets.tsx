import { countUsage } from "./usage";
// Monthly amounts, edited under their category row. Vault lifetime follows Ledger.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { budgetsOf, progressOf, removeBudget, setBudget, usualOf } from "../../../src/app/budgets";
import { overviewData } from "../../../src/app/overview";
import { summarize } from "../../../src/core/analytics";
import { addMonths, monthOf, type Day } from "../../../src/core/dates";
import { accounts, bookOf } from "../../../src/app/ledger";
import { parseAmount, toDecimalString } from "../../../src/core/money";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import { listed, type SharePick, type Changed } from "../../../src/app/transactions";
import { getLang, t } from "../i18n";
import { amountText, Note, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { Swatch } from "./glyphs";
import { Info } from "./Info";
import { BudgetMeter, budgetWords, percent, Ring } from "./meters";
import { isDemo, openRoom, roomRemote, type Room } from "./room";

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
  const usual = useMemo(() => store ? usualOf(store, today) : [], [store, version, today]);
  const { totals, recent } = useMemo(() => {
    if (!store) return { totals: {}, recent: {} };
    const first = `${monthOf(today)}-01` as Day;
    const { entries, kindOf } = overviewData(store, { from: addMonths(today, -3), to: today, asOf: today });
    return {
      totals: summarize(entries, kindOf, { from: first, to: today }),
      // A purchase counts even if refunded or too small for a rounded average. The average still uses complete months.
      recent: summarize(entries.filter((e) => e.amount < 0), kindOf),
    };
  }, [store, version, today]);
  if (!store) return <Shell back={back} heading="budgetsTitle">
    {room === "taken" || room === "broken" ? <Note tone="error">{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note> : <p class="hint" role="status">{t("working")}</p>}
  </Shell>;
  const currencies = [...new Set(accounts(store).filter((a) => !a.closed).map((a) => a.currency))].sort();
  const currency = currencies.includes(selected) ? selected : currencies[0] ?? "";
  const budgets = budgetsOf(store).filter((b) => b.currency === currency);
  const averages = new Map(usual.filter((u) => u.currency === currency).map((u) => [u.category, u.amount]));
  const amounts = new Map(budgets.map((b) => [b.category, b.amount]));
  const standing = progressOf(budgetsOf(store), totals, today).filter((p) => p.currency === currency);
  const where = new Map(standing.map((p) => [p.category, p]));
  const [budgeted, spentAll] = standing.reduce(([a, s], p) => [a + p.amount, s + p.spent], [0, 0]);
  const overCount = standing.filter((p) => p.state === "over").length;
  const name = (c: { zh: string; en: string }): string => getLang() === "zh" ? c.zh : c.en;
  const rows = bookOf(store).categories.filter((c) => c.kind === "expense").sort((a, b) => {
    const group = (id: string): number => amounts.has(id) ? 0 : averages.has(id) ? 1 : 2;
    return group(a.id) - group(b.id) || (group(a.id) === 0 ? amounts.get(b.id)! - amounts.get(a.id)! : group(a.id) === 1 ? averages.get(b.id)! - averages.get(a.id)! : 0)
      || name(a).localeCompare(name(b), getLang() === "zh" ? "zh-CN" : "en") || a.id.localeCompare(b.id);
  });
  const first: typeof rows = [], rest: typeof rows = [];
  for (const c of rows) {
    if (amounts.has(c.id) || recent[currency]?.byCategory[c.id]) first.push(c);
    else rest.push(c);
  }
  const expanded = other ?? rest.some((c) => c.id === open);
  const changed = (id: string, result: Changed): void => {
    setFailed(!result.ok);
    if (result.ok) { setOpen(null); setBackTo(id); keep(store); }
  };
  const list = (items: typeof rows, id?: string) =>
    <ul class="list budget-rows" id={id}>{items.map((c) => {
      const amount = amounts.get(c.id), average = averages.get(c.id), p = where.get(c.id);
      const editing = open === c.id, panel = "budget-" + c.id;
      const share = { month: monthOf(today), currency, category: c.id };
      // Budgets stop at today and floor negative spending at zero; the ledger retains the whole month's net.
      const net = editing && spent ? listed(store, { share, most: 0 }).spent ?? 0 : 0;
      return <li key={c.id}>
        <button type="button" class={p ? `list-item pick budget-row budget-${p.state}` : "list-item pick budget-row"} ref={(el) => { if (el) rowButtons.current.set(c.id, el); else rowButtons.current.delete(c.id); }} aria-expanded={editing} aria-controls={editing ? panel : undefined} onClick={() => {
          setOpen(editing ? null : c.id); setValue(amount === undefined ? "" : toDecimalString(amount, currency)); setInvalid(false); setFailed(false);
        }}>
          <span class="list-main chart-category"><Swatch category={c.id} />{name(c)}</span>
          <span class={amount === undefined ? "budget-row-amount is-unset" : "budget-row-amount"}>{amount === undefined ? t("budgetsSetOne") : t("budgetsMonthly", { amount: amountText(amount, currency) })}</span>
          {average !== undefined && <span class="list-sub budget-row-usual">{t("budgetsUsual", { amount: amountText(average, currency) })}</span>}
          {p && <BudgetMeter p={p} />}
          {p && <span class="list-sub budget-row-words">{budgetWords(p)}</span>}
        </button>
        {editing && <form class="panel budget-editor" id={panel} onSubmit={(e) => {
          e.preventDefault();
          const amount = parseAmount(value, currency);
          if (amount === null || amount <= 0) { setInvalid(true); setTries((n) => n + 1); return; }
          setInvalid(false); const saved = setBudget(store, { category: c.id, currency, amount }); if (saved.ok) countUsage("budget-set"); changed(c.id, saved);
        }}>
          <div class="field">
            <label class="field-label" for={panel + "-amount"}>{t("budgetsLabel", { category: name(c) })}</label>
            <input id={panel + "-amount"} ref={field} inputMode="decimal" autoComplete="off" value={value} maxLength={40} aria-invalid={invalid} aria-describedby={invalid ? panel + "-error" : undefined} onInput={(e) => { setValue(e.currentTarget.value); setInvalid(false); }} />
            {invalid && <p class="field-error" id={panel + "-error"} role="alert">{t("budgetsInvalid")}</p>}
          </div>
          {spent && <div class="info-head">
            <button type="button" class="btn btn-quiet budget-lines" onClick={() => {
              remember?.({ currency, category: c.id, value, other: expanded });
              spent(share);
            }}>{t("budgetsLines")}<span>{t("budgetsLinesNet", { amount: amountText(net, currency) })}</span></button>
            {p && p.spent !== net && <Info topic="budget-net" title={t("budgetsLines")}>{t("budgetsLinesDifference")}</Info>}
          </div>}
          {average !== undefined && <button type="button" class="btn btn-quiet" onClick={() => { setValue(toDecimalString(average, currency)); setInvalid(false); }}>{t("budgetsAverage", { amount: amountText(average, currency) })}</button>}
          {failed && <Note tone="error">{t("budgetsFailed")}</Note>}
          <div class="row"><button type="submit" class="btn btn-primary">{t("budgetsSave")}</button>
            <button type="button" class="btn btn-quiet" onClick={() => { setOpen(null); setBackTo(c.id); }}>{t("budgetsCancel")}</button></div>
          {amount !== undefined && <button type="button" class="btn btn-quiet" onClick={() => {
            // (already removed on another device: gone either way)
            const removed = removeBudget(store, c.id, currency);
            if (!removed.ok && removed.why !== "unknown") return changed(c.id, removed);
            // Keep the row reachable when focus returns to it in the other group.
            if (!recent[currency]?.byCategory[c.id]) setOther(true);
            changed(c.id, { ok: true });
          }}>{t("budgetsRemove")}</button>}
        </form>}
      </li>;
    })}</ul>;
  return <Shell back={back} heading="budgetsTitle" aside={standing.length > 0 && <Info topic="budget-bars" title={t("budgetsTitle")}>{t("budgetsTick")}</Info>}>
    {!isDemo() && <SyncLine sync={sync} />}
    {!isDemo() && typeof room === "object" && room?.cache === "none" && <Note>{t("cacheNone")}</Note>}
    <p>{t("budgetsIntro")}</p>
    {currencies.length > 1 && <div class="row budget-currencies" role="group" aria-label={t("budgetsCurrency")}>{currencies.map((code) =>
      <button type="button" class="btn btn-quiet" key={code} aria-pressed={code === currency} onClick={() => { setSelected(code); setOpen(null); setOther(false); }}>{code}</button>)}</div>}
    {standing.length > 0 && <section class="panel budget-summary" aria-labelledby="budget-month">
      <Ring share={spentAll / budgeted * 100} tone={overCount > 0 || spentAll > budgeted ? "over" : standing.some((p) => p.state === "ahead") ? "warn" : "goal"} label={percent(spentAll, budgeted)} />
      <div class="budget-summary-words">
        <h2 class="sub" id="budget-month">{t("budgetsMonth")}</h2>
        <p>{t("budgetsSpent", { spent: amountText(spentAll, currency), amount: amountText(budgeted, currency) })}</p>
        <p class="hint">{overCount > 0 ? t("budgetsOverCount", { n: overCount }) : spentAll <= budgeted ? t("budgetsWithin", { left: amountText(budgeted - spentAll, currency) }) : t("budgetsOver", { amount: amountText(spentAll - budgeted, currency) })}</p>
      </div>
    </section>}
    {first.length > 0 && list(first)}
    {rest.length > 0 && <>
      <button type="button" class="btn btn-quiet btn-block budget-other" aria-expanded={expanded} aria-controls={expanded ? "budget-others" : undefined} onClick={() => setOther(!expanded)}>
        {t("budgetsOther", { n: rest.length })}<span aria-hidden="true">{expanded ? "▴" : "▾"}</span>
      </button>
      {expanded && list(rest, "budget-others")}
    </>}
  </Shell>;
}
