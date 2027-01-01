import { countUsage } from "./usage";
// Savings goals, each edited under its row, as budgets are. Vault lifetime follows Budgets and Ledger.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { goalAccounts, goalsOf, nameOf, NAME_MAX, progressOf, type Goal } from "../../../src/app/goals";
import { cushionOf, removeGoal, setGoal } from "../../../src/app/goalset";
import { goalStep } from "../../../src/app/steps";
import { isDay } from "../../../src/core/dates";
import { parseAmount, toDecimalString } from "../../../src/core/amounts";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store, Synced } from "../../../src/vault/sync";
import type { Changed } from "../../../src/app/transactions";
import { t } from "../i18n";
import { amountText, Note, Shell, SyncLine, todayHere, useLang, type Sync } from "./common";
import { dayText, goalShare, percent } from "./meters";
import { goalWords, Ring } from "./rings";
import { Info } from "./Info";
import { heldName } from "./MerchantName";
import { goalStage, type GoalStage, type Sprout } from "./goalstage";
import { inksOf } from "./petals";
import { isDemo, openRoom, roomRemote, type Room } from "./room";
import { onStage } from "./stagecraft";
import { Stepper } from "./Stepper";

/** The editor's fields as typed. `id`: the goal changed, or none for a new one. */
type Draft = { id: string | null; name: string; amount: string; account: string; by: string };
type Wrong = { name: boolean; amount: boolean };
const NEW = "new";

/** The level a goal's row fills to, `share` (0 to 100) of the way up, its top a gentle wave: the wave alone, and the water under it. */
function levelWave(share: number): string {
  const top = 100 - Math.max(0, Math.min(100, share));
  return `M0 ${top}C20 ${top - 4} 30 ${top + 4} 50 ${top}S80 ${top - 4} 100 ${top}`;
}

/** The two colours a goal's flower may have: its petals round the outside, and those within. */
const COLOURS = [["subscriptions", "shopping"], ["dining", "groceries"], ["housing", "subscriptions"], ["education", "fees"], ["groceries", "dining"], ["entertainment", "health"]] as const;
/** Each goal's own, for as long as it is there; two of them have the same only once every pair is taken. */
function coloursOf(ids: readonly string[]): (typeof COLOURS)[number][] {
  const taken = new Set<number>();
  return ids.map((id) => {
    let at = [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % COLOURS.length;
    if (taken.size === COLOURS.length) taken.clear();
    while (taken.has(at)) at = (at + 1) % COLOURS.length;
    taken.add(at);
    return COLOURS[at]!;
  });
}

/** Their plants, at the end of each one's row, as far grown as it has come. Where they cannot be drawn, `flat` is called. */
function Garden({ goals, flat }: { goals: readonly { id: string; share: number }[]; flat: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<GoalStage | null>(null);
  const ink = useRef<ReturnType<typeof inksOf>>();
  const now = useRef(goals);
  now.current = goals;
  const plant = (): void => {
    const box = host.current!.getBoundingClientRect(), rows = host.current!.parentElement!.querySelectorAll(".goal-row"), colours = coloursOf(now.current.map((g) => g.id));
    scene.current?.grow(now.current.flatMap(({ share }, i): Sprout[] => {
      const row = rows[i]?.getBoundingClientRect(), [outer, inner] = colours[i]!;
      return row ? [{ ink: ink.current!(outer), inner: ink.current!(inner), share: share / 100, top: row.top - box.top, foot: row.bottom - box.top }] : [];
    }));
  };
  useLayoutEffect(() => {
    ink.current = inksOf(host.current!);
    const off = onStage(host.current!, (canvas) => {
      scene.current = goalStage(canvas, flat);
      if (scene.current) plant(); else flat();
      return scene.current;
    });
    // (a row grows as its words wrap or its editor opens: its plant stays at its foot)
    const sized = new ResizeObserver(plant);
    sized.observe(host.current!);
    return () => { sized.disconnect(); off(); scene.current = null; };
  }, []);
  useLayoutEffect(plant);
  return <div class="goal-garden" ref={host} aria-hidden="true" />;
}

export function Goals({ vault, back, importing, locked, gone, signedOut }: { vault: OpenVault; back: () => void; importing: () => void; locked: () => void; gone: () => void; signedOut: () => void }) {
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
  const [flat, setFlat] = useState(false);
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
  const accountName = (id: string): string => heldName(held.find((a) => a.id === id)?.name ?? "");
  const close = (to: string): void => { setDraft(null); setBackTo(to); };
  const changed = (to: string, result: Changed): void => {
    setFailed(!result.ok);
    if (result.ok) { close(to); keep(store); }
  };
  // (a first goal to start from: the first account's currency, three months of what is usually spent)
  const cushion = goals.length === 0 && held[0] ? cushionOf(store, today, held[0].currency) : null;
  const start = (goal: Goal | null, from?: Pick<Draft, "name" | "amount">): void => {
    const key = goal?.id ?? NEW;
    if (draft && (draft.id ?? NEW) === key) return close(key);
    setDraft(goal
      ? { id: goal.id, name: goal.name, amount: toDecimalString(goal.target, goal.currency), account: goal.account, by: goal.by ?? "" }
      : { id: null, name: "", amount: "", account: held[0]?.id ?? "", by: "", ...from });
    setWrong({ name: false, amount: false }); setFailed(false);
  };

  /** A goal as its open editor has it, once that makes sense: its plant grows and shrinks with the amount as it is chosen. */
  const asTried = (g: Goal): Goal => {
    const target = draft?.id === g.id && held.find((a) => a.id === draft.account)?.currency === g.currency ? parseAmount(draft.amount, g.currency) : null;
    return target !== null && target > 0 ? { ...g, target, account: draft!.account } : g;
  };

  const editor = (key: string) => {
    if (!draft) return null;
    const panel = "goal-" + key;
    const account = held.find((a) => a.id === draft.account) ?? held[0];
    const currency = account?.currency ?? "CAD";
    const set = (fields: Partial<Draft>): void => setDraft({ ...draft, ...fields });
    // (how far off it would be, and what a month of it comes to, as the amount and the day are chosen)
    const target = parseAmount(draft.amount, currency);
    const tried = target !== null && target > 0 && account
      ? progressOf({ id: "", name: "", target, account: account.id, made: "", currency, ...(isDay(draft.by) ? { by: draft.by } : {}) }, store, today) : null;
    return <form class={draft.id ? "goal-editor" : "panel goal-editor"} id={panel} noValidate onSubmit={(e) => {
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
      {!draft.id && <h2 class="sub">{t("goalsNew")}</h2>}
      <div class="field">
        <label class="field-label" for={panel + "-name"}>{t("goalsName")}</label>
        <input id={panel + "-name"} ref={nameField} autoComplete="off" value={draft.name} maxLength={NAME_MAX * 2} aria-invalid={wrong.name} aria-describedby={wrong.name ? panel + "-name-error" : undefined} onInput={(e) => { set({ name: e.currentTarget.value }); setWrong({ ...wrong, name: false }); }} />
        {wrong.name && <p class="field-error" id={panel + "-name-error"} role="alert">{t("goalsNameInvalid", { n: NAME_MAX })}</p>}
      </div>
      <div class="field">
        <label class="field-label" for={panel + "-amount"}>{t("goalsAmount")}</label>
        <Stepper id={panel + "-amount"} field={amountField} value={draft.amount} currency={currency} step={goalStep} invalid={wrong.amount} describedBy={wrong.amount ? panel + "-amount-error" : undefined} change={(amount) => { set({ amount }); setWrong({ ...wrong, amount: false }); }} />
        {wrong.amount && <p class="field-error" id={panel + "-amount-error"} role="alert">{t("goalsAmountInvalid")}</p>}
      </div>
      {held.length > 1 && <div class="field">
        <label class="field-label" for={panel + "-account"}>{t("goalsAccount")}</label>
        <select id={panel + "-account"} value={account?.id ?? ""} onChange={(e) => set({ account: e.currentTarget.value })}>
          {held.map((a) => <option key={a.id} value={a.id}>{heldName(a.name)}{held.some((b) => b.currency !== a.currency) && ` · ${a.currency}`}</option>)}
        </select>
      </div>}
      <div class="field">
        <label class="field-label" for={panel + "-by"}>{t("goalsBy")}</label>
        <input id={panel + "-by"} type="date" min="1900-01-01" max="2199-12-31" value={draft.by} onInput={(e) => set({ by: e.currentTarget.value })} />
      </div>
      {tried && <p class="goal-tried">{goalWords(tried, today)}</p>}
      {failed && <Note tone="error">{t("goalsFailed")}</Note>}
      <div class="row">
        <button type="submit" class="btn btn-primary">{t("goalsSave")}</button>
        <button type="button" class="btn btn-quiet" onClick={() => close(key)}>{t("goalsCancel")}</button>
        {draft.id && <button type="button" class="goal-remove" onClick={() => {
          // (already removed on another device: gone either way)
          const removed = removeGoal(store, draft.id!);
          changed(NEW, removed.ok || removed.why === "unknown" ? { ok: true } : removed);
        }}>{t("goalsRemove")}</button>}
      </div>
    </form>;
  };

  const editing = draft ? draft.id ?? NEW : null;
  const remember = (key: string) => (el: HTMLButtonElement | null): void => { if (el) rowButtons.current.set(key, el); else rowButtons.current.delete(key); };
  return <Shell back={back} heading="goalsTitle" aside={goals.length > 0 && <Info topic="goals" title={t("goalsTitle")}>{t("goalsIntro")}</Info>}>
    {!isDemo() && <SyncLine sync={sync} />}
    {!isDemo() && typeof room === "object" && room?.cache === "none" && <Note>{t("cacheNone")}</Note>}
    {held.length === 0 ? <section class="wallet-front goal-start">
      <span class="wallet-light" aria-hidden="true" />
      <p>{t("goalsNoAccount")}</p>
      <button type="button" class="btn btn-primary" onClick={importing}>{t("importTitle")}</button>
    </section> : <>
      {/* (none yet: three months of what is usually spent, for the day it is needed, is the one to start from) */}
      {goals.length === 0 && editing !== NEW && <section class="wallet-front goal-start" aria-labelledby="goal-start">
        <span class="wallet-light" aria-hidden="true" />
        <h2 class="sub" id="goal-start">{t(cushion ? "goalsStart" : "goalsEmpty")}</h2>
        <p>{cushion ? t("goalsStartWhy", { amount: amountText(cushion.amount, held[0]!.currency), month: amountText(cushion.month, held[0]!.currency) }) : t("goalsIntro")}</p>
        {cushion ? <button type="button" class="btn btn-primary" onClick={() => start(null, { name: t("goalsStartName"), amount: toDecimalString(cushion.amount, held[0]!.currency) })}>{t("goalsStartGo")}</button>
          : <button type="button" class="btn btn-primary" ref={remember(NEW)} onClick={() => start(null)}>{t("goalsNew")}</button>}
      </section>}
      {goals.length > 0 && <div class={flat ? "goal-beds" : "goal-beds is-planted"}><ul class="list goal-rows">{goals.map((g) => {
        const open = editing === g.id;
        // (how far it has come, from the account's latest statement: a ring, and the same in words)
        const p = progressOf(g, store, today);
        const tone = p.state === "reached" ? "done" : p.state === "past" ? "warn" : "goal";
        return <li key={g.id}>
          <button type="button" class="list-item pick goal-row" ref={remember(g.id)} aria-expanded={open} aria-controls={open ? "goal-" + g.id : undefined} onClick={() => start(g)}>
            {/* (how far, as a level the row fills to from the bottom, as a jar fills) */}
            {flat && p.state !== "none" && <svg class="goal-level" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d={levelWave(goalShare(p)) + "V100H0Z"} />{goalShare(p) < 100 && <path class="goal-crest" d={levelWave(goalShare(p))} />}</svg>}
            {flat && <Ring share={goalShare(p)} tone={tone} label={p.state === "none" ? "" : percent(p.saved, p.target)} />}
            <span class="goal-row-main">
              <span class="list-main">{heldName(g.name)}</span>
              {!flat && p.state !== "none" && <strong class="goal-share">{percent(p.saved, p.target)}</strong>}
              <span class="goal-row-amount">{p.state === "none" ? amountText(g.target, g.currency) : t("goalsSaved", { saved: amountText(p.saved, p.currency), target: amountText(p.target, p.currency) }).match(/[^，]+，?/g)!.map((part) => <span key={part}>{part}</span>)}</span>
              <span class="list-sub goal-row-account">{g.by ? t("goalsRowBy", { account: accountName(g.account), day: dayText(g.by, today) }) : accountName(g.account)}</span>
              <span class="list-sub goal-row-words">{p.state === "plan" ? t("goalsMonthly", { left: amountText(p.left, p.currency), perMonth: amountText(p.perMonth, p.currency) }) : goalWords(p, today)}</span>
            </span>
          </button>
          {open && editor(g.id)}
        </li>;
      })}</ul>{!flat && <Garden goals={goals.map((g) => ({ id: g.id, share: goalShare(progressOf(asTried(g), store, today)) }))} flat={() => setFlat(true)} />}</div>}
      {editing === NEW ? editor(NEW) : (goals.length > 0 || cushion) && <button type="button" class="btn btn-quiet goal-new" ref={remember(NEW)} onClick={() => start(null)}>{t("goalsNew")}</button>}
    </>}
  </Shell>;
}
