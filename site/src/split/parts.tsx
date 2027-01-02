/** The small pieces 两清's screens share: the top bar, a figure that rolls to its new value, copying, the keypad. */
import { BedDouble, Car, ChevronLeft, Delete, Plus, Shapes, ShoppingBag, ShoppingCart, Ticket, UtensilsCrossed, X, type LucideIcon } from "lucide-react";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { CATEGORY_GEL, type Category } from "./categories";
import { change, timings } from "./reveal";
import { axis } from "./gesture";
import { reduced } from "../lib/motion";
import { pageFits, scrollPageBy } from "../lib/ownScroll";
import { haptic } from "../lib/sound";
import { typing } from "../lib/unstick";
import { useRates, type FxState } from "../tools/fx";
import { Button } from "../ui/Button";
import { HallButton } from "../ui/HallButton";
import { oneWith, type Decimals, type Ledger } from "./core";
import { money } from "./format";
import type { Key } from "./input";
import { markOf, tonesOf } from "./people";
import { say } from "./words";

/**
 * A sentence or two of running text that wraps between its sentences before it wraps inside one.
 * Chinese has no spaces to say where a break may fall, so a line left to itself ends mid-word; the
 * words mark the place with a line break.
 */
export function Sentences({ text, lang }: { text: string; lang: Lang }) {
  return (
    <>
      {text.split("\n").map((sentence, i) => (
        <Fragment key={i}>
          {i > 0 && lang === "en" ? " " : null}
          <span className="split-sentence">{sentence}</span>
        </Fragment>
      ))}
    </>
  );
}

/** The top bar: the way back (or ✕ on a screen that closes, or `hall` on the first page: back to the hall), the title in the middle, one or two buttons on the right. */
export function Bar({ title, onBack, close, hall, right, lang }: { title: ReactNode; onBack: () => void; close?: boolean; hall?: boolean; right?: ReactNode; lang: Lang }) {
  return (
    <header className="split-bar">
      <div className="split-bar-side">
        {hall ? <HallButton lang={lang} onClick={onBack} /> : <Button tone="icon" icon={close ? X : ChevronLeft} label={say(lang, close ? "close" : "back")} onClick={onBack} />}
      </div>
      <h1 className="split-bar-title">{title}</h1>
      <div className="split-bar-side split-bar-right">{right}</div>
    </header>
  );
}

/** A token's value as the page computes it (a duration in ms, or 0 when it isn't one). */
export function tokenMs(name: string): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v.endsWith("ms") ? parseFloat(v) : v.endsWith("s") ? parseFloat(v) * 1000 : 0;
}

/**
 * An amount that rolls from the value it showed to its new one (one of 两清's three motions: the
 * figure moving is how you see an expense land in what you owe). It starts fast and settles; with
 * reduced motion it is simply there. `from` is what it showed before the screen was last away (记一笔
 * takes the whole screen), so it can roll on from there when the screen comes back.
 */
export function useRolling(value: number, from?: number | null) {
  const [shown, setShown] = useState(from ?? value);
  // Keep the signed value on screen, so another change can catch the count midway, even across zero.
  const at = useRef(shown);
  useLayoutEffect(() => {
    const start = at.current;
    if (start === value) return;
    const duration = tokenMs("--dur-emphasis");
    if (reduced() || !duration || typeof KeyframeEffect === "undefined") {
      at.current = value;
      setShown(value);
      return;
    }
    // Ask the browser to sample the actual token curve. No element is animated by this clock.
    const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim();
    const curve = new KeyframeEffect(null, [], { duration, easing, fill: "both" });
    const clock = new Animation(curve);
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const elapsed = reduced() ? duration : Math.max(0, now - began);
      clock.currentTime = elapsed;
      const progress = curve.getComputedTiming().progress ?? 1;
      at.current = elapsed >= duration ? value : Math.round(start + (value - start) * progress);
      setShown(at.current);
      if (elapsed < duration) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      clock.cancel();
    };
  }, [value]);
  return shown;
}

export function Rolling({ value, from, currency, lang }: { value: number; from?: number | null; currency: string; lang: Lang }) {
  const shown = useRolling(value, from);
  // read out once, as the amount it settles on, not at every step on the way
  return (
    <>
      <span aria-hidden="true">{money(shown, currency, lang)}</span>
      <span className="ui-visually-hidden">{money(value, currency, lang)}</span>
    </>
  );
}

/** Whether a row that slides sideways has more in it than fits: then its edge says so. */
export function useLong(row: { current: HTMLElement | null }, changes: readonly unknown[]): boolean {
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const fit = () => setLong(el.scrollWidth > el.clientWidth + 1);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, changes);
  return long;
}

/** Put text on the clipboard. True when it got there. (The site's text can't be long-pressed, so anything worth copying has a button.) */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // an in-app browser without the clipboard API: the old way, through a field that is selected and copied
    try {
      const field = document.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      // (inside the open sheet when there is one: everything outside an open sheet can't be selected)
      ([...document.querySelectorAll("dialog[open]")].pop() ?? document.body).appendChild(field);
      field.select();
      // (an iPhone selects nothing with select() alone)
      field.setSelectionRange(0, field.value.length);
      const done = document.execCommand("copy");
      field.remove();
      return done;
    } catch {
      return false;
    }
  }
}

const KEYS: Key[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back", "+"];
/** where the keys that aren't digits sit (split.css: the + down the right at the top, delete under it, 0 twice as wide) */
const PLACE: Partial<Record<Key, string>> = { ".": " is-point", "0": " is-zero", back: " is-back", "+": " is-plus" };

/** (React has no word for a switch: the attribute is put on by hand) */
const asSwitch = (el: HTMLInputElement | null) => el?.setAttribute("switch", "");

/**
 * A touch an iPhone can feel. An iPhone gives a web page no vibration, but its Safari (and WeChat's
 * browser, which is Safari) ticks when a finger flips a switch. Laid inside a button, this covers
 * it: an invisible label, and a switch nobody sees. A finger's tap lands on the label, the label
 * flips the switch, the phone ticks, and the tap goes on to the button as it always did. (The
 * switch's own click stops at the switch: the button hears one tap, not two.) A key pressed on a
 * keyboard, or by a screen reader, goes to the button itself: no tick, and nothing else changes.
 * Phones that can vibrate do it through haptic() as before.
 */
export function Tick() {
  return (
    <label className="split-tick" aria-hidden="true">
      <input type="checkbox" tabIndex={-1} ref={asSwitch} onClick={(e) => e.stopPropagation()} />
    </label>
  );
}

/** Held this long, delete goes on deleting, then this often, then faster (as a phone's own keyboard does). */
const HOLD_MS = 450;
const AGAIN_MS = 90;
const FAST_MS = 50;

/**
 * The keypad on 记一笔: thirteen keys under the thumb, so the amount is typed without waiting for the
 * phone's keyboard (which covers half the screen and differs between phones). The point is off for
 * a currency with no decimals. Its + adds another amount to the one typed (input.ts).
 *
 * A key goes in as the finger comes down on it, not as it lifts: two thumbs typing fast overlap,
 * and a phone sends no tap for a finger that came down while another was still on the glass. (The
 * tap that follows the finger is that same press.) Held, delete goes on deleting, faster. On a page
 * that scrolls (a phone too small for 记一笔 to fit), a key goes in on the tap as before, so a scroll
 * that starts on a key types nothing.
 */
export function Keypad({ onKey, decimals, lang, still = pageFits }: { /** `held`: delete going on by itself, held down */ onKey: (k: Key, held?: boolean) => void; decimals: Decimals; lang: Lang; /** what it is on stays where it is under a finger: nothing to scroll */ still?: () => boolean }) {
  // the keys pressed as a finger came down: when, and when it lifted (a tap from that finger is the same press)
  const pressed = useRef(new Map<Key, { up?: number }>());
  const again = useRef<number | null>(null);
  const stop = () => {
    if (again.current !== null) window.clearTimeout(again.current);
    again.current = null;
  };
  useEffect(() => stop, []);
  const press = (k: Key, held?: boolean) => {
    haptic();
    onKey(k, held);
  };
  return (
    <div className="split-keys">
      {KEYS.map((k) => {
        const off = k === "." && decimals === 0;
        const lifted = (e: { timeStamp: number }) => {
          stop();
          const p = pressed.current.get(k);
          if (p && p.up === undefined) p.up = e.timeStamp;
        };
        return (
          <button
            key={k}
            type="button"
            className={`split-key${PLACE[k] ?? ""}`}
            disabled={off}
            aria-label={k === "back" ? say(lang, "backspace") : k === "." ? say(lang, "point") : k === "+" ? say(lang, "plus") : undefined}
            onPointerDown={(e) => {
              // (a page that stays where it is, 记一笔 on most phones: a finger coming down on a key is a key pressed, never the start of a scroll)
              if (off || e.button !== 0 || !still()) return;
              pressed.current.set(k, {});
              press(k);
              if (k !== "back") return;
              // held: it goes on deleting, and faster after a few
              stop();
              let n = 0;
              const more = () => {
                press("back", true);
                n += 1;
                again.current = window.setTimeout(more, n < 6 ? AGAIN_MS : FAST_MS);
              };
              again.current = window.setTimeout(more, HOLD_MS);
            }}
            onPointerUp={lifted}
            onPointerCancel={lifted}
            onClick={(e) => {
              const p = pressed.current.get(k);
              pressed.current.delete(k);
              // the tap of a finger that already pressed it (a key in a sentence, or one the phone sent no tap for, aside)
              if (p && (p.up === undefined || e.timeStamp - p.up < 1000)) return;
              press(k);
            }}
          >
            {k === "back" ? <Delete aria-hidden="true" /> : k === "+" ? <Plus aria-hidden="true" /> : k}
            <Tick />
          </button>
        );
      })}
    </div>
  );
}

/** How far in from the screen's left edge a finger must start for a swipe to be the page's: nearer, it's the phone's own way back (an iPhone's, WeChat's). */
const EDGE = 24;
/** A swipe across: this far, mostly across, this quickly. */
const SWIPE = 32;
const SWIPE_MS = 700;

/**
 * Across the amount, either way, deletes its last digit, as a phone's calculator does (delete is
 * still on the keypad). Not from the screen's left edge, and a mouse that swiped presses nothing
 * it let go of. Spread what it gives on the amount's block (its ref too).
 */
export function useSwipeDelete(onDelete: () => void) {
  const swiped = useRef(0);
  const del = useRef(onDelete);
  del.current = onDelete;
  // (the swipe is followed to wherever it ends, on the amount or past it; gone with the page)
  const unhook = useRef<(() => void) | null>(null);
  useEffect(() => () => unhook.current?.(), []);
  // A finger going across is ours, and the page is held still under it: a browser that took the
  // throw as its own (Chrome does, though the amount doesn't scroll that way) would swallow the next
  // tap, the way a tap only stops a page still sliding (as on a row, SwipeRow.tsx).
  const across = useRef(false);
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const hold = (e: TouchEvent) => {
      if (across.current && e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchmove", hold, { passive: false });
    return () => el.removeEventListener("touchmove", hold);
  }, []);
  return {
    ref,
    onPointerDown: (e: React.PointerEvent) => {
      unhook.current?.();
      if (!e.isPrimary || e.button !== 0 || e.clientX <= EDGE) return;
      const from = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId };
      let way: "x" | "y" | null = null;
      const move = (m: PointerEvent) => {
        if (m.pointerId !== from.id || way) return;
        way = axis(m.clientX - from.x, m.clientY - from.y);
        across.current = way === "x";
      };
      const end = (u: PointerEvent) => {
        if (u.pointerId !== from.id) return;
        unhook.current?.();
        const dx = u.clientX - from.x;
        const dy = u.clientY - from.y;
        if (u.type !== "pointerup" || Math.abs(dx) < SWIPE || Math.abs(dx) <= 2 * Math.abs(dy) || u.timeStamp - from.t > SWIPE_MS) return;
        swiped.current = u.timeStamp;
        haptic();
        del.current();
      };
      window.addEventListener("pointermove", move, true);
      window.addEventListener("pointerup", end, true);
      window.addEventListener("pointercancel", end, true);
      unhook.current = () => {
        window.removeEventListener("pointermove", move, true);
        window.removeEventListener("pointerup", end, true);
        window.removeEventListener("pointercancel", end, true);
        across.current = false;
        unhook.current = null;
      };
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (swiped.current && e.timeStamp - swiped.current < 300) {
        e.stopPropagation();
        e.preventDefault();
      }
      swiped.current = 0;
    },
  };
}

/** Each kind of spending's picture (categories.ts): its name is always said beside it, or for a screen reader. */
export const KIND_ICONS: Record<Category, LucideIcon> = { food: UtensilsCrossed, groceries: ShoppingCart, transport: Car, lodging: BedDouble, fun: Ticket, shopping: ShoppingBag, other: Shapes };

/** The same tile for an expense, its kind in the totals, and the ledger review. */
export function KindMark({ kind }: { kind: Category }) {
  const Icon = KIND_ICONS[kind];
  return (
    <span className={`split-kind-mark ${CATEGORY_GEL[kind]}`} aria-hidden="true">
      <Icon />
    </span>
  );
}

/**
 * A field in an open sheet, kept in sight as the phone's keyboard comes up. The sheet then stands
 * on the keyboard and grows shorter (ui/screenAnchor), which can leave the field just
 * tapped out of sight in the sheet's own scroll (Steve, 2026-11-27: the phone number on a transfer).
 * Once the screen has settled (its last resize, or a moment without one), the sheet's list scrolls
 * just far enough to show the field with what it is called (its label, or its form); nothing else
 * moves. The room kept round it is its `scroll-margin` (split.css).
 */
export function keepInSight(field: HTMLElement) {
  const vv = window.visualViewport;
  const show = () => {
    const list = field.closest<HTMLElement>(".ui-sheet-body");
    if (!list || document.activeElement !== field) return;
    const what = field.closest<HTMLElement>("label, form") ?? field;
    const r = what.getBoundingClientRect();
    const box = list.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(what).scrollMarginTop) || 0;
    // (the screen ends at the keyboard: a sheet that doesn't stand on it goes on behind it)
    const bottom = Math.min(box.bottom, vv ? vv.offsetTop + vv.height : window.innerHeight);
    const above = r.top - gap - box.top;
    // (where the two don't fit, the field itself: under a table's worth of names, its label can go)
    const by = Math.max(above < 0 ? above : Math.max(0, Math.min(r.bottom + gap - bottom, above)), field.getBoundingClientRect().bottom + gap - bottom);
    if (by) list.scrollBy({ top: by, behavior: reduced() ? "auto" : "smooth" });
  };
  let timer = window.setTimeout(show, 450);
  const soon = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(show, 120);
  };
  // (a keyboard is up within a second or so; the field let go of, there is nothing to keep in sight)
  const stop = () => {
    vv?.removeEventListener("resize", soon);
    field.removeEventListener("blur", stop);
  };
  vv?.addEventListener("resize", soon);
  field.addEventListener("blur", stop);
  window.setTimeout(stop, 1500);
}

/**
 * Rows just recorded, brought into sight: between the toast and the dock (the room round a row is its `scroll-margin`,
 * split.css), and with more of them than fit there, from the top one on. Not `scrollIntoView`: a phone's keyboard is
 * on its way out just then, and that looks for room in the little it still leaves.
 */
export function bringIntoSight(rows: (HTMLElement | null)[]) {
  const there = rows.filter((row) => row !== null);
  if (!there.length) return;
  const spots = there.map((row) => row.getBoundingClientRect());
  const room = getComputedStyle(there[0]);
  const over = Math.min(...spots.map((r) => r.top)) - parseFloat(room.scrollMarginTop);
  const under = Math.max(...spots.map((r) => r.bottom)) + parseFloat(room.scrollMarginBottom) - document.documentElement.clientHeight;
  const by = over < 0 ? over : Math.max(0, Math.min(under, over));
  if (by) scrollPageBy(by);
}

/** A real keyboard types the amount too (a computer, or a phone with one attached), while `on`; what is typed into a field stays in it. */
export function useRealKeys(on: boolean, type: (k: Key, held?: boolean) => void) {
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const at = e.target as HTMLElement | null;
      if (at && (at.tagName === "INPUT" || at.tagName === "TEXTAREA")) return;
      if (/^[0-9.+]$/.test(e.key)) type(e.key as Key);
      else if (e.key === "Backspace") type("back", e.repeat);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}

/** A keyboard takes at least this much of the screen (a phone's is about half of it). */
const KEYBOARD_MIN = 150;
/** The field left, it is gone by now, whatever the screen says. */
const KEYBOARD_GOES = 900;

/**
 * Whether the phone's keyboard is up, while `on` (a sheet with fields is open): the screen it leaves
 * the page is much shorter than the page's own (the visual viewport against the layout viewport,
 * which a keyboard doesn't change, and as they are with two fingers zoomed in too). On a computer
 * there is none, so never. It goes down after whatever tap put it away is over, so what changes
 * with it doesn't move under a finger. An iPhone can go on saying the screen is that short with the
 * keyboard long gone (lib/unstick.ts), and a transfer then opened without its 收到了 (2026-12-25): so
 * with nobody typing, only for the moment it takes to go.
 */
export function useKeyboardUp(on: boolean): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!on || !vv) {
      setUp(false);
      return;
    }
    let timer = 0;
    const check = () => {
      window.clearTimeout(timer);
      const short = document.documentElement.clientHeight - vv.height * vv.scale > KEYBOARD_MIN;
      if (!short || typing()) setUp(short);
      else timer = window.setTimeout(() => setUp(false), KEYBOARD_GOES);
    };
    check();
    const off = new AbortController();
    const { signal } = off;
    vv.addEventListener("resize", check, { signal });
    for (const t of ["focusin", "focusout"]) document.addEventListener(t, check, { signal });
    return () => {
      off.abort();
      window.clearTimeout(timer);
    };
  }, [on]);
  return up;
}

/**
 * A ledger's people as their faces, overlapping, each ringed in the page's colour: the first few,
 * then how many more (+3). Read out by whatever is beside it, never by the faces.
 */
export function FacePile({ ledger, most }: { ledger: Ledger; most: number }) {
  const rest = ledger.members.length - most;
  const pile = useRef<HTMLSpanElement>(null);
  const previous = useRef(ledger.members);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = ledger.members;
    const faces = pile.current?.children;
    if (before === ledger.members || !faces || reduced()) return;
    const known = new Set(before.map((m) => m.id));
    // A join beyond the visible faces changes the count in the last circle.
    const newcomers = new Set<Element>();
    ledger.members.forEach((m, i) => {
      if (!known.has(m.id)) newcomers.add(faces[Math.min(i, most - 1)]);
    });
    if (!newcomers.size) return;
    const { enter, pop } = timings();
    newcomers.forEach((face) => change(face, [{ transform: "scale(.6)", opacity: 0 }, { transform: "none", opacity: 1 }], enter, pop));
  }, [ledger.members, most]);
  return (
    <span className="split-crew-pile" aria-hidden="true" ref={pile}>
      {ledger.members.slice(0, rest > 0 ? most - 1 : most).map((m) => (
        <Face key={m.id} name={m.name} ledger={ledger} id={m.id} />
      ))}
      {rest > 0 && <span className="split-face is-more">+{rest + 1}</span>}
    </span>
  );
}

/** The round mark of someone, as on the site's tables: their first letter (people.ts, markOf), on their own color in this ledger. */
export function Face({ name, ledger, id }: { name: string; ledger?: Ledger; id?: string }) {
  const tone = ledger && id ? tonesOf(ledger.members)[id] : undefined;
  return (
    <span className={`split-face${tone === undefined ? "" : ` is-tone-${tone}`}`} aria-hidden="true">
      {markOf(name)}
    </span>
  );
}

/**
 * The face of those who are one here (代付, cover.ts), whoever pays on the left: one coin in the colours of both, each half
 * with its letter; more than two, how many more. Somebody on their own has their own (Face).
 */
export function OneFace({ ledger, id }: { ledger: Ledger; id: string }) {
  const [first, ...rest] = oneWith(ledger, id);
  const nameOf = (x: string) => ledger.members.find((m) => m.id === x)?.name ?? "";
  if (!rest.length) return <Face name={nameOf(first)} ledger={ledger} id={first} />;
  const tones = tonesOf(ledger.members);
  return (
    <span className="split-face is-one" aria-hidden="true">
      <span className={`is-tone-${tones[first]}`}>{markOf(nameOf(first))}</span>
      {rest.length === 1 ? <span className={`is-tone-${tones[rest[0]]}`}>{markOf(nameOf(rest[0]))}</span> : <span className="is-more">+{rest.length}</span>}
    </span>
  );
}

/**
 * A transfer, opened: the face that pays, the face that is paid, and the line from one to the other,
 * drawn in as the sheet comes up, as it is on 结清's picture and on the ones sent. Never read out: the
 * sheet's title says who they are.
 */
export function FromTo({ ledger, from, to }: { ledger: Ledger; from: string; to: string }) {
  const tones = tonesOf(ledger.members);
  return (
    <div className="split-from-to" aria-hidden="true">
      <OneFace ledger={ledger} id={from} />
      <svg viewBox="0 0 96 24">
        <g className={`is-tone-${tones[from] ?? 0}`}>
          <path d="M2 12H48" pathLength={1} />
        </g>
        <g className={`is-tone-${tones[to] ?? 0}`}>
          <path d="M48 12H84" pathLength={1} />
          <path className="is-tip" d="M81 3 95 12 81 21Z" />
        </g>
      </svg>
      <OneFace ledger={ledger} id={to} />
    </div>
  );
}

/**
 * A link that looks like a small quiet Button (ui/Button.tsx): sms: or mailto:, so the phone's own
 * Messages or Mail opens with what it says. A link, not a button, since that is how a phone takes it.
 */
export function SendLink({ href, icon: Icon, children, onSend }: { href: string; icon: LucideIcon; children: ReactNode; onSend?: () => void }) {
  return (
    <a className="ui-button ui-button-quiet ui-button-sm split-send-link" href={href} onClick={onSend}>
      <span className="ui-button-content">
        <Icon aria-hidden="true" />
        {children}
      </span>
    </a>
  );
}

/** Today's rates, asked for only while something on the screen wants them (the site's own source, tools/fx.ts: one request, then once a minute). */
export function TodaysRates({ onChange }: { onChange: (fx: FxState) => void }) {
  const { rates, at, source, loading, error } = useRates();
  useEffect(() => onChange({ rates, at, source, loading, error }), [rates, at, source, loading, error]);
  return null;
}
