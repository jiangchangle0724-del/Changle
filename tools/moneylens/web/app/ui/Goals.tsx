import { countUsage } from "./usage";
// Savings goals, each edited under its row, as budgets are. Vault lifetime follows Budgets and Ledger.
import { useEffect, useRef, useState } from "preact/hooks";
import { goalAccounts, goalsOf, nameOf, NAME_MAX, progressOf, removeGoal, setGoal, type Goal } from "../../../src/app/goals";
import { isDay, type Day } from "../../../src/core/dates";
import { parseAmount, toDecimalString } from "../../../src/core/money";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import type { Changed } from "../../../src/app/transactions";
import { getLang, t } from "../i18n";
import { amountText, Note, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { dayText, goalShare, goalWords, percent, Ring } from "./meters";
import { isDemo, openRoom, roomRemote, type Room } from "./room";

/** A day in the page's language: "2027 年 6 月 30 日", "June 30, 2027"; without the year when it is `today`'s. */

/** The editor's fields as typed. `id`: the goal changed, or none for a new one. */
type Draft = { id: string | null; name: string; amount: string; account: string; by: string };
type Wrong = { name: boolean; amount: boolean };
const NEW = "new";

/** The level a goal's row fills to, `share` (0 to 100) of the way up, its top a gentle wave: the wave alone, and the water under it. */
function levelWave(share: number): string {
  const top = 100 - Math.max(0, Math.min(100, share));
  return `M0 ${top}C20 ${top - 4} 30 ${top + 4} 50 ${top}S80 ${top - 4} 100 ${top}`;
}

export function Goals({ vault, back, locked, gone, signedOut }: { vault: OpenVault; back: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
  useLang();
  const [room, setRoom] = useState<Room | "taken" | "broken" | null>(null);
  const [, setVersion] = useState(0);
  const [sync, setSync] = useState<Sync>("working");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [wrong, setWrong] = useState<Wrong>({ name: false, amount: false });
  const [failed, setFailed] = useState(false);
  // a wrong field takes the focus each time (so it is read again), and a closed editor gives it back to its row
  const [tries, setTries] = useState(0);
  const [backTo, setBackTo] = useState<string | null>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const amountField = useRef<HTMLInputElement>(null);
  const rowButtons = useRef(new Map<string, HTMLButtonElement>());
  const alive = useRef(true);
  const round = useRef(0);
  const ends = useRef({ locked, gone, signedOut });
  ends.current = { locked, gone, signedOut };

  /** Keeps what changed on this device and sends it; and redraws, since a sync may bring records from another device. */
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

  // This device's copy of the vault, in step with the server first (another device may have changed the goals).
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

  useEffect(() => {
    if (!tries) return;
    (wrong.name ? nameField : amountField).current?.focus();
  }, [tries]);
  useEffect(() => {
    if (backTo === null) return;
    rowButtons.current.get(backTo)?.focus();
    setBackTo(null);
  }, [backTo]);

  const today = todayHere();
  const store = room && typeof room === "object" ? room.store : null;
  if (!store) return <Shell back={back} heading="goalsTitle">
    {room === "taken" || room === "broken" ? <Note tone="error">{t(room === "taken" ? "cacheTaken" : "roomBroken")}</Note> : <p class="hint" role="status">{t("working")}</p>}
  </Shell>;
  const held = goalAccounts(store);
  const goals = goalsOf(store);
  const accountName = (id: string): string => held.find((a) => a.id === id)?.name ?? "";
  const close = (to: string): void => { setDraft(null); setBackTo(to); };
  const changed = (to: string, result: Changed): void => {
    setFailed(!result.ok);
    if (result.ok) { close(to); keep(store); }
  };
  const start = (goal: Goal | null): void => {
    const key = goal?.id ?? NEW;
    if (draft && (draft.id ?? NEW) === key) return close(key);
    setDraft(goal
      ? { id: goal.id, name: goal.name, amount: toDecimalString(goal.target, goal.currency), account: goal.account, by: goal.by ?? "" }
      : { id: null, name: "", amount: "", account: held[0]?.id ?? "", by: "" });
    setWrong({ name: false, amount: false }); setFailed(false);
  };

  const editor = (key: string) => {
    if (!draft) return null;
    const panel = "goal-" + key;
    const account = held.find((a) => a.id === draft.account) ?? held[0];
    const currency = account?.currency ?? "CAD";
    const set = (fields: Partial<Draft>): void => setDraft({ ...draft, ...fields });
    return <form class="panel goal-editor" id={panel} noValidate onSubmit={(e) => {
      e.preventDefault();
      const name = nameOf(draft.name);
      const target = parseAmount(draft.amount, currency);
      const now = { name: name === null, amount: target === null || target <= 0 };
      setWrong(now);
      if (now.name || now.amount || !account) { setTries((n) => n + 1); return; }
      const by = isDay(draft.by) ? draft.by : null;
      const saved = setGoal(store, { ...(draft.id ? { id: draft.id } : {}), name: name!, target: target!, account: account.id, by });
      if (saved.ok) countUsage("goal-set");
      changed(key, saved);
    }}>
      <div class="field">
        <label class="field-label" for={panel + "-name"}>{t("goalsName")}</label>
        <input id={panel + "-name"} ref={nameField} autoComplete="off" value={draft.name} maxLength={NAME_MAX * 2} aria-invalid={wrong.name} aria-describedby={wrong.name ? panel + "-name-error" : undefined} onInput={(e) => { set({ name: e.currentTarget.value }); setWrong({ ...wrong, name: false }); }} />
        {wrong.name && <p class="field-error" id={panel + "-name-error"} role="alert">{t("goalsNameInvalid", { n: NAME_MAX })}</p>}
      </div>
      <div class="field">
        <label class="field-label" for={panel + "-amount"}>{t("goalsAmount")}</label>
        <input id={panel + "-amount"} ref={amountField} inputMode="decimal" autoComplete="off" value={draft.amount} maxLength={40} aria-invalid={wrong.amount} aria-describedby={wrong.amount ? panel + "-amount-error" : undefined} onInput={(e) => { set({ amount: e.currentTarget.value }); setWrong({ ...wrong, amount: false }); }} />
        {wrong.amount && <p class="field-error" id={panel + "-amount-error"} role="alert">{t("goalsAmountInvalid")}</p>}
      </div>
      <div class="field">
        <label class="field-label" for={panel + "-account"}>{t("goalsAccount")}</label>
        <select id={panel + "-account"} value={account?.id ?? ""} onChange={(e) => set({ account: e.currentTarget.value })}>
          {held.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </select>
      </div>
      <div class="field">
        <label class="field-label" for={panel + "-by"}>{t("goalsBy")}</label>
        <input id={panel + "-by"} type="date" min="1900-01-01" max="2199-12-31" value={draft.by} aria-describedby={panel + "-by-hint"} onInput={(e) => set({ by: e.currentTarget.value })} />
        <p class="hint" id={panel + "-by-hint"}>{t("goalsByHint")}</p>
      </div>
      {failed && <Note tone="error">{t("goalsFailed")}</Note>}
      <div class="row"><button type="submit" class="btn btn-primary">{t("goalsSave")}</button>
        <button type="button" class="btn btn-quiet" onClick={() => close(key)}>{t("goalsCancel")}</button></div>
      {draft.id && <button type="button" class="btn btn-quiet" onClick={() => {
        // (already removed on another device: gone either way)
        const removed = removeGoal(store, draft.id!);
        changed(NEW, removed.ok || removed.why === "unknown" ? { ok: true } : removed);
      }}>{t("goalsRemove")}</button>}
    </form>;
  };

  const editing = draft ? draft.id ?? NEW : null;
  const remember = (key: string) => (el: HTMLButtonElement | null): void => { if (el) rowButtons.current.set(key, el); else rowButtons.current.delete(key); };
  return <Shell back={back} heading="goalsTitle">
    {!isDemo() && <SyncLine sync={sync} />}
    {!isDemo() && typeof room === "object" && room?.cache === "none" && <Note>{t("cacheNone")}</Note>}
    <p>{t("goalsIntro")}</p>
    {held.length === 0 ? <p class="hint">{t("goalsNoAccount")}</p> : <>
      {goals.length === 0 && <div class="empty-small"><EmptyArt /><p class="hint">{t("goalsEmpty")}</p></div>}
      <ul class="list goal-rows">{goals.map((g) => {
        const open = editing === g.id;
        // (how far it has come, from the account's latest statement: a ring, and the same in words)
        const p = progressOf(g, store, today);
        const tone = p.state === "reached" ? "done" : p.state === "past" ? "warn" : "goal";
        return <li key={g.id}>
          <button type="button" class="list-item pick goal-row" ref={remember(g.id)} aria-expanded={open} aria-controls={open ? "goal-" + g.id : undefined} onClick={() => start(g)}>
            {/* (how far, as a level the row fills to from the bottom, as a jar fills) */}
            {p.state !== "none" && <svg class="goal-level" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d={levelWave(goalShare(p)) + "V100H0Z"} />{goalShare(p) < 100 && <path class="goal-crest" d={levelWave(goalShare(p))} />}</svg>}
            <Ring share={goalShare(p)} tone={tone} label={p.state === "none" ? "" : percent(p.saved, p.target)} />
            <span class="goal-row-main">
              <span class="list-main">{g.name}</span>
              <span class="goal-row-amount">{p.state === "none" ? amountText(g.target, g.currency) : t("goalsSaved", { saved: amountText(p.saved, p.currency), target: amountText(p.target, p.currency) })}</span>
              <span class="list-sub goal-row-account">{g.by ? t("goalsRowBy", { account: accountName(g.account), day: dayText(g.by, today) }) : accountName(g.account)}</span>
              <span class="list-sub goal-row-words">{goalWords(p, today)}</span>
            </span>
          </button>
          {open && editor(g.id)}
        </li>;
      })}</ul>
      <button type="button" class="btn btn-quiet goal-new" ref={remember(NEW)} aria-expanded={editing === NEW} aria-controls={editing === NEW ? "goal-" + NEW : undefined} onClick={() => start(null)}>{t("goalsNew")}</button>
      {editing === NEW && editor(NEW)}
    </>}
  </Shell>;
}

/** C74: no goal yet: a small picture in the meters' own ring and bars. */
function EmptyArt() {
  return <svg class="empty-art" viewBox="0 0 120 44" aria-hidden="true" focusable="false">
    <circle class="empty-ring" cx={22} cy={22} r={17} />
    <circle class="empty-ring is-done" cx={22} cy={22} r={17} pathLength={100} stroke-dasharray="64 36" transform="rotate(-90 22 22)" />
    <rect class="empty-track" x={52} y={12} width={68} height={7} rx={3.5} />
    <rect class="empty-track" x={52} y={26} width={44} height={7} rx={3.5} />
  </svg>;
}
