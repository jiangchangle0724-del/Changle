// One deck per currency: the total, then each account. The stack below still fans out to open an account's ledger.
import { useEffect, useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { overviewData, paceOf, type Share } from "../../../src/app/overview";
import { summarize } from "../../../src/core/analytics";
import { addDays, addMonths, type Day } from "../../../src/core/dates";
import type { Store } from "../../../src/vault/sync";
import { getLang, t } from "../i18n";
import { categoryClass, monthText } from "./charts";
import { amountText, kindText, dateText, moneyText, IconBack, SyncLine, type Sync } from "./common";
import { standalone } from "./install";
import { isDemo, roomRemote } from "./room";
import { moveTo } from "./move";
import { Figure } from "./figure";
import { dayText, milliseconds } from "./meters";
import { byThen, differenceText, MonthLine } from "./pace";
import type { AccountKind, Txn } from "../../../src/core/model";

/**
 * This month in one currency: what went out, against the same day of last month, and by category. `current`: what had
 * gone out by the end of each day so far; `previous`: the same for each day of last month; `compare`: whether last
 * month had anything to set this one against.
 */
export type MonthCard = { currency: string; spending: number; income: number; net: number; compare: boolean; current: number[]; previous: number[]; shares: Share[]; lines: number };
export type AccountCard = { id: string; name: string; kind: AccountKind; currency: string; lines: number; last?: string; card: MonthCard };

/** Use the same classification, splits, refunds and transfer exclusions as the all-accounts card. */
export function accountMonth(store: Store, lines: Txn[], currency: string, first: Day, today: Day, shares: (currency: string, values: ReturnType<typeof summarize>) => Share[]): MonthCard {
  const from = addMonths(first, -1);
  const source = lines.filter((txn) => txn.posted >= from && txn.posted <= today).map((txn) => ({ txn, currency }));
  const { entries, kindOf } = overviewData(store, { from, to: today, asOf: today }, source);
  const totals = summarize(entries, kindOf, { from: first, to: today });
  const total = totals[currency];
  const previous = paceOf(entries, kindOf, currency, from, addDays(first, -1));
  return {
    currency, spending: total?.spending ?? 0, income: total?.income ?? 0, net: total?.net ?? 0,
    current: paceOf(entries, kindOf, currency, first, today), previous, compare: (previous.at(-1) ?? 0) > 0,
    shares: shares(currency, totals), lines: total?.count ?? 0,
  };
}
/** A card lifted out of the wallet: what the account's transactions show at their head while they are read. */
export type Lifted = { id: string; name: string; kind: AccountKind; currency: string; index: number };

/** The classes of the card in `index`: its colour, and (for the first ones) the name it moves under. */
const cardClass = (index: number): string => `acct-${index % CARD_COLOURS}${index < NAMED ? ` wc-${index}` : ""}`;

/** The cards' own colours, in turn: an account keeps its colour while the accounts before it stay. */
const CARD_COLOURS = 6;
/** The cards that move one by one when the stack fans out (styles.css names that many). */
const NAMED = 8;

/** Where the month's categories shine on the front card, the largest first: round its right side, clear of the figure. */
const SPOTS: readonly (readonly [number, number])[] = [[94, 12], [68, -2], [104, 58], [82, 36]];

/**
 * The front card's light: the month's largest categories, each a soft glow in its own ink, as large as its share, so
 * that the card takes the colour of where the money went. With nothing sorted yet, a plain cool light.
 */
export function Light({ shares }: { shares: Share[] }) {
  const id = useId();
  const lit = shares.filter((s) => s.amount > 0 && s.category !== null).slice(0, SPOTS.length);
  const whole = lit.reduce((sum, s) => sum + s.amount, 0);
  return (
    <svg class="wallet-light" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <filter id={id} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="11" />
        </filter>
      </defs>
      <g filter={`url(#${id})`}>
        {lit.length === 0 ? (
          <circle class="wallet-light-plain" cx={88} cy={86} r={40} />
        ) : (
          lit.map((s, i) => <circle key={s.category} class={categoryClass(s.category)} cx={SPOTS[i]![0]} cy={SPOTS[i]![1]} r={10 + 38 * Math.sqrt(s.amount / whole)} />)
        )}
      </g>
    </svg>
  );
}

/** Up, down, or level: which way the month stands against the last one, said with a sign beside the words. */
function Way({ ahead }: { ahead: number }) {
  if (ahead === 0) return null;
  return (
    <svg class="wallet-ahead-sign" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ahead > 0 ? "M12 19V5M5.5 11.5 12 5l6.5 6.5" : "M12 5v14M5.5 12.5 12 19l6.5-6.5"} />
    </svg>
  );
}

type Labels = { month: string; many: boolean; categoryText: (id: string | null) => string };

function Front({ card, month, many, accounts, categoryText, active, name }: Labels & { card: MonthCard; accounts: number; active: boolean; name?: string }) {
  // the day the line has been run to (an index into `current`), or none: today
  const [at, setAt] = useState<number | null>(null);
  const drawn = card.shares.filter((s) => s.amount > 0);
  const whole = drawn.reduce((sum, s) => sum + s.amount, 0);
  let left = 0;
  const list = drawn.map((s) => `${categoryText(s.category)} ${amountText(s.amount, card.currency)}`).join(getLang() === "zh" ? "、" : ", ");
  const last = card.current.length - 1;
  const index = at ?? last;
  const spent = at === null ? card.spending : (card.current[at] ?? 0);
  const then = byThen(card.previous, index);
  const ahead = then !== undefined ? spent - then : null;
  const day = (i: number): string => `${month}-${String(i + 1).padStart(2, "0")}`;
  const way = ahead === null || ahead === 0 ? "is-even" : ahead > 0 ? "is-up" : "is-down";
  return (
    <div class={`wallet-front${active ? " dashboard-month" : ""}${at === null ? "" : " is-running"}`} inert={!active}>
      <Light shares={card.shares} />
      <p class="wallet-head">
        <span>
          {monthText(month)}
          {many ? ` · ${card.currency}` : ""}
        </span>
        <span>{name ?? t("walletCounts", { n: accounts, m: card.lines })}</span>
      </p>
      <p class="wallet-label">{at === null ? t("overviewOut") : t("walletThrough", { day: dayText(day(at), day(last)) })}</p>
      <p class="wallet-amount">
        <Figure text={amountText(spent, card.currency)} value={spent} read={active ? "dashboard-amount" : ""} minor />
      </p>
      {ahead !== null && (
        <p class={`wallet-ahead ${way}`} aria-hidden={!card.compare && at === null || undefined}>
          <Way ahead={ahead} />
          <span>{differenceText(ahead, card.currency)}</span>
        </p>
      )}
      {last >= 0 && <MonthLine current={card.current} previous={card.previous} month={month} currency={card.currency} at={at} onAt={setAt} />}
      {last >= 0 && card.previous.length > 0 && (
        <p class="month-line-key">
          <span class="month-line-key-now">{t("chartCurrent")}</span>
          <span class="month-line-key-then">{t("chartPrevious")} {then !== undefined && amountText(then, card.currency)}</span>
        </p>
      )}
      <dl class="overview-totals wallet-totals">
        <div>
          <dt>{t("overviewIn")}</dt>
          <dd>{amountText(card.income, card.currency)}</dd>
        </div>
        <div>
          <dt>{t("overviewNet")}</dt>
          <dd>{moneyText(card.net, card.currency)}</dd>
        </div>
      </dl>
      {whole > 0 && (
        <svg class="wallet-strip" viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label={t("walletShares", { list })}>
          {drawn.map((s) => {
            const width = (s.amount / whole) * 100;
            const x = left;
            left += width;
            return <rect key={s.category ?? "unsorted"} class={categoryClass(s.category)} x={x} y={0} width={Math.max(0, width - 0.6)} height={6} />;
          })}
        </svg>
      )}
    </div>
  );
}

/** A flick projects the last few pixels of travel. A single gesture can advance only one card. */
export function walletIndex(start: number, position: number, count: number): number {
  return Math.max(0, start - 1, Math.min(count - 1, start + 1, Math.round(position)));
}

function Deck({ total, accounts, ...labels }: Labels & { total: MonthCard; accounts: AccountCard[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const dots = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const drag = useRef<{ id: number; start: number; left: number; width: number; x: number; y: number; last: number; time: number; speed: number; horizontal: boolean } | null>(null);
  // Keep the account, not its old position, when a sync changes the list.
  const [selected, select] = useState<string>();
  const index = accounts.findIndex((a) => a.id === selected) + 1;
  const cards = [total, ...accounts.map((a) => a.card)];
  const name = (i: number) => accounts[i - 1]?.name ?? t("ledgerAll");
  const step = () => {
    const children = rail.current!.children;
    return children.length < 2 ? 1 : (children[1] as HTMLElement).offsetLeft - (children[0] as HTMLElement).offsetLeft;
  };
  const go = (i: number) => {
    const node = rail.current!;
    cancelAnimationFrame(frame.current);
    select(accounts[i - 1]?.id);
    const from = node.scrollLeft, to = step() * i;
    if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      frame.current = 0;
      node.scrollLeft = to;
      return;
    }
    const start = performance.now(), duration = milliseconds(getComputedStyle(node), "--dur-enter");
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / duration);
      node.scrollLeft = to + (from - to) * (1 - t) ** 3;
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else frame.current = 0;
    };
    frame.current = requestAnimationFrame(tick);
  };
  useLayoutEffect(() => {
    const node = rail.current!;
    const align = () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      drag.current = null;
      node.scrollLeft = step() * index;
    };
    if (!frame.current) align();
    const row = dots.current;
    const dot = row?.children[index] as HTMLElement | undefined;
    if (row && dot) row.scrollLeft = dot.offsetLeft - (row.clientWidth - dot.offsetWidth) / 2;
    window.addEventListener("resize", align);
    return () => window.removeEventListener("resize", align);
  }, [index, accounts.length]);
  useLayoutEffect(() => () => cancelAnimationFrame(frame.current), []);
  const finish = (event: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    const speed = event.timeStamp - d.time < 90 ? d.speed : 0;
    const target = (rail.current!.scrollLeft + speed * 130) / d.width;
    go(d.horizontal && event.type === "pointerup" ? walletIndex(d.start, target, cards.length) : d.start);
  };
  return <>
    <div class="wallet-rail" ref={rail}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest(".month-line")) return;
        const node = event.currentTarget;
        cancelAnimationFrame(frame.current);
        frame.current = 0;
        node.setPointerCapture(event.pointerId);
        const left = node.scrollLeft, x = event.clientX, width = step();
        drag.current = { id: event.pointerId, start: Math.round(left / width), left, width, x, y: event.clientY, last: x, time: event.timeStamp, speed: 0, horizontal: false };
      }}
      onPointerMove={(event) => {
        const d = drag.current;
        if (!d || d.id !== event.pointerId) return;
        const x = event.clientX, dt = event.timeStamp - d.time;
        // A pull may cancel native scrolling without cancelling the pointer. Give one axis the whole gesture.
        if (!d.horizontal) {
          const dx = Math.abs(x - d.x), dy = Math.abs(event.clientY - d.y);
          if (Math.max(dx, dy) < 4) return;
          if (dy >= dx) return finish(event);
          d.horizontal = true;
        }
        if (dt > 0) d.speed = (d.last - x) / dt;
        d.time = event.timeStamp;
        d.last = x;
        const { width } = d;
        event.currentTarget.scrollLeft = Math.max((d.start - 1) * width, Math.min((d.start + 1) * width, d.left + d.x - x));
      }}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
    >
      {cards.map((card, i) => <Front key={accounts[i - 1]?.id ?? "total"} {...labels} card={card} name={accounts[i - 1]?.name} active={i === index} accounts={accounts.length} />)}
    </div>
    {accounts.length > 0 && <div class="wallet-controls" role="group" aria-label={t("chartPace", { currency: total.currency })}>
      <button type="button" aria-label={t("walletPrev")} disabled={!index} onClick={() => go(index - 1)}><IconBack /></button>
      <div ref={dots}>
        {cards.map((_, i) => <button type="button" key={i} aria-label={t("walletShow", { account: name(i) })} aria-current={i === index ? "true" : undefined} onClick={() => go(i)} />)}
      </div>
      <button type="button" aria-label={t("walletNext")} disabled={index === accounts.length} onClick={() => go(index + 1)}><IconBack /></button>
      <span class="sr-only" aria-live="polite">{name(index)} · {amountText(cards[index]!.spending, total.currency)}</span>
    </div>}
  </>;
}

/**
 * `fanned` and `fan`: whether the stack is fanned out, held by the home, which sets the rest of itself aside meanwhile
 * (Dashboard.tsx). Fanned out, it folds again on Escape or a press anywhere outside it.
 */
export function Wallet({ month, cards, accounts, ledger, categoryText, fanned, fan }: { month: string; cards: MonthCard[]; accounts: AccountCard[]; ledger: (account: string, card: Lifted) => void; categoryText: (id: string | null) => string; fanned: boolean; fan: (open: boolean) => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!fanned) return;
    const away = (event: Event): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) moveTo(() => fan(false));
    };
    const key = (event: KeyboardEvent): void => {
      if (event.key === "Escape") moveTo(() => fan(false));
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [fanned, fan]);
  // (with no month to put in front, the accounts are laid out as they are)
  const open = fanned || cards.length === 0;
  const many = cards.length > 1;
  const toggle = (): void => moveTo(() => fan(!fanned));
  return (
    <section class="wallet" ref={ref} data-open={open ? "" : undefined} aria-label={t("dashMonth")}>
      {cards.map((card) => (
        <Deck key={card.currency} total={card} month={month} many={many} accounts={accounts.filter((a) => a.currency === card.currency)} categoryText={categoryText} />
      ))}
      {accounts.length > 0 && (
        <>
          <div class="wallet-stack">
            <ul class="wallet-cards" inert={!open}>
              {accounts.map((a, i) => (
                <li key={a.id} class={`wallet-card ${cardClass(i)}`}>
                  <button type="button" class="wallet-card-face" onClick={() => ledger(a.id, { id: a.id, name: a.name, kind: a.kind, currency: a.currency, index: i })}>
                    {/* (fanned out, each card shows this much of itself, and the last one all of it) */}
                    <span class="wallet-card-top">
                      <span class="wallet-card-name">{a.name}</span>
                      {a.card.spending > 0 && (
                        <span class="wallet-card-spent">
                          <span class="wallet-card-spent-label">{t("walletCardSpent")}</span>
                          <span class="wallet-card-spent-amount">{amountText(a.card.spending, a.currency)}</span>
                        </span>
                      )}
                    </span>
                    <span class="wallet-card-facts">
                      <span>
                        {kindText(a.kind)} · {a.currency}
                      </span>
                      <span>{t("homeAccountLines", { n: a.lines })}</span>
                      {a.last && <span>{t("homeAccountLast", { at: dateText(Date.parse(a.last)) })}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {cards.length > 0 && (
            <button type="button" class="wallet-toggle" aria-expanded={open} onClick={toggle}>
              {open ? t("walletClose") : t("walletOpen", { n: accounts.length })}
            </button>
          )}
        </>
      )}
    </section>
  );
}

/**
 * The card an account's transactions open under, when they were opened from it: the same card, so that it is seen to
 * lift out of the wallet and stay at their head (move.ts pairs the two by the name they move under).
 */
export function CardHead({ card }: { card: Lifted }) {
  return (
    <div class={`wallet-card ledger-card ${cardClass(card.index)}`}>
      <div class="wallet-card-face">
        <span class="wallet-card-top">
          <span class="wallet-card-name">{card.name}</span>
        </span>
        <span class="wallet-card-facts">
          <span>
            {kindText(card.kind)} · {card.currency}
          </span>
        </span>
      </div>
    </div>
  );
}

/** Pull only on the installed home. An ordinary upward scroll, a pinch, a scrub and a swipe stay with their owners. */
export function PullSync({ store, refresh }: { store: Store; refresh: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"idle" | "pull" | "ready" | "working" | "done">("idle");
  const [problem, setProblem] = useState<Sync | null>(null);
  useEffect(() => {
    const dash = ref.current?.parentElement;
    const home = dash?.closest("main");
    if (!dash || !home) return;
    const threshold = 72;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const css = getComputedStyle(dash);
    let start: Touch | undefined, drag = false, y = 0, origin = 0;
    let busy = false, left = false, timer: number | undefined, motion: Animation | undefined;
    const shift = (n: number) => `translateY(${n}px)`;
    // Keep a paused timeline under the finger. Catch the return at its painted position.
    const settle = (to: number) => {
      motion?.cancel();
      motion = undefined;
      if (reduced.matches || y === to) {
        if (!to) setPhase("idle");
        return;
      }
      motion = dash.animate({ transform: [shift(y), shift(to)] }, {
        duration: milliseconds(css, "--dur-emphasis"),
        easing: css.getPropertyValue("--ease-pop").trim(), fill: "forwards",
      });
      y = to;
      if (!to) motion.onfinish = (event) => {
        if (event.target !== motion) return;
        motion?.cancel();
        motion = undefined;
        setPhase("idle");
      };
    };
    const sync = async () => {
      busy = true;
      setPhase("working");
      settle(56);
      // The demo's room supplies its in-memory remote here too.
      const remote = roomRemote();
      let result;
      try {
        await store.flush();
        if (left) return;
        result = await store.sync(remote);
      } catch { /* SyncLine has the message for a failed device write. */ }
      if (left) return;
      // Return through the normal door if this device no longer has the open vault.
      const { pending } = store.status();
      if (!pending && (remote.signedOut !== null || remote.locked || (result && !result.ok && result.why === "wrong-vault"))) return location.reload();
      refresh();
      if (!result?.ok || pending) {
        setProblem(!result ? { why: "device" } : result.ok ? { pending } : result.why === "offline" ? "offline" : { why: result.why });
        busy = false;
        settle(0);
        return;
      }
      setProblem(null);
      setPhase("done");
      timer = window.setTimeout(() => {
        busy = false;
        settle(0);
        // An initial offline/error notice belongs to Home. Reopen only after a successful retry and
        // only with a clean store, so it cannot keep showing an obsolete warning above the new figures.
        if (!isDemo() && !home.querySelector(".hero > .sync-state") && !store.status().pending &&
            !home.querySelector('form, dialog[open], [role="dialog"], [aria-busy=true]')) location.reload();
      }, 700);
    };
    const end = (e: TouchEvent) => {
      if (!start) return;
      if (drag && y >= threshold && e.type === "touchend" && !e.touches.length) void sync();
      else if (drag || motion) settle(0);
      drag = false;
      start = undefined;
    };
    const down = (e: TouchEvent) => {
      if (e.touches.length !== 1) return end(e);
      if (busy || window.scrollY > 0 || (window.visualViewport?.scale ?? 1) > 1 ||
        home.querySelector('.hero[aria-busy=true], .wallet-toggle[aria-expanded=true]') ||
        (e.target as Element).closest('input, textarea, select, [role=slider]')) return;
      start = e.touches[0];
      motion?.pause();
      origin = y = motion && css.transform !== "none" ? Math.max(0, new DOMMatrixReadOnly(css.transform).m42) : 0;
    };
    const move = (e: TouchEvent) => {
      if (!start) return;
      const point = e.touches[0];
      if (!point || e.touches.length !== 1 || !e.cancelable) return end(e);
      const dy = point.clientY - start.clientY;
      if (!drag) {
        if (Math.abs(dy) <= Math.abs(point.clientX - start.clientX) || (dy < 0 && !origin)) return end(e);
        drag = true;
        motion?.cancel();
        motion = undefined;
        if (!reduced.matches) {
          motion = dash.animate({ transform: [shift(0), shift(2 * threshold)] }, { duration: 2 * threshold, fill: "both" });
          motion.pause();
        }
      }
      e.preventDefault();
      y = Math.max(0, Math.min(origin + dy, 2 * threshold));
      if (motion) motion.currentTime = y;
      setPhase(y >= threshold ? "ready" : "pull");
    };
    home.addEventListener("touchstart", down, { passive: true });
    home.addEventListener("touchmove", move, { passive: false });
    home.addEventListener("touchend", end);
    home.addEventListener("touchcancel", end);
    return () => {
      left = true;
      clearTimeout(timer);
      motion?.cancel();
      home.removeEventListener("touchstart", down);
      home.removeEventListener("touchmove", move);
      home.removeEventListener("touchend", end);
      home.removeEventListener("touchcancel", end);
    };
  }, [store]);
  if (!standalone()) return null;
  return <>
    <div class="pull-sync" ref={ref} data-phase={phase}>
      {phase === "done" || phase === "working" ? <SyncLine sync={phase} /> : t(phase === "ready" ? "pullReady" : "pullSync")}
    </div>
    {problem && <div class="pull-note"><SyncLine sync={problem} /></div>}
  </>;
}
