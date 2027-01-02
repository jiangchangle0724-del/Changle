// The first time there is something to see (Dashboard.tsx), and from 更多 at any time: a light on one thing after another, and
// what it is for, in a sentence. (Steve, 1 January 2027: "第一次打开要有 tutorial 怎么去用".) It lies over the page, which goes
// on under it, and gets about by the very buttons the person will press: nothing of it knows whose screens these are, the
// app's or the demo's.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { t, type Key } from "../i18n";
import { useLang } from "./common";

/**
 * One thing to look at: on which place, and by which of its parts: the first has to be there, all there are come in one light.
 * `or`: what is said instead where the last of them is not there. `snug`: one of a list, with words right over and under it: no
 * room is made round it there, or the light cuts them in two.
 */
type Stop = { at: "home" | "ledger"; parts: readonly string[]; title: Key; why: Key; or?: Key; snug?: true };
const STOPS: readonly Stop[] = [
  // (the first month has none to be set against)
  { at: "home", parts: [".dashboard-month .month-top", ".dashboard-month .wallet-amount", ".dashboard-month .month-story", ".dashboard-month [data-stands]"], title: "tourMonth", why: "tourMonthWhy", or: "tourMonthFirst" },
  { at: "home", parts: [".dashboard-month .bloom"], title: "tourFlower", why: "tourFlowerWhy" },
  { at: "home", parts: [".dashboard-spend"], title: "tourWhere", why: "tourWhereWhy" },
  { at: "home", parts: [".home-ways"], title: "tourSay", why: "tourSayWhy" },
  { at: "ledger", parts: [".month-lines .line"], title: "tourFile", why: "tourFileWhy", snug: true },
  { at: "ledger", parts: [".nav-import"], title: "tourBring", why: "tourBringWhy" },
];

type Box = { x: number; y: number; w: number; h: number; r: number };
type Lit = { box: Box; first: HTMLElement };
/** Room round what is lit, between it and the words, and to the edge of the screen; how round the light's corners are; the least of it that is left of a big thing. */
const ROUND = 8, GAP = 14, EDGE = 12, CORNER = 20, LEAST = 4;
/** A place that does not come within this long is passed by. */
const PATIENCE = 4000;

const seen = (e: HTMLElement): boolean => e.getClientRects().length > 0;
/** The first that can be seen (the bar's or the rail's button, whichever is there); of the transactions, the first that was spent: a shop, and no pay. */
function findOf(part: string): HTMLElement | undefined {
  const all = [...document.querySelectorAll<HTMLElement>(part)].filter(seen);
  return all.find((e) => e.querySelector(".line-amount:not(.is-in):not(.is-moved)")) ?? all[0];
}
/** Where a stop's light falls: round its parts with a little room, or, on a panel, on the panel's own edge. */
function lightOf(stop: Stop): Lit | null {
  const [first, ...rest] = stop.parts.map(findOf);
  if (!first) return null;
  let { left, top, right, bottom } = first.getBoundingClientRect();
  for (const one of rest) {
    if (!one) continue;
    const r = one.getBoundingClientRect();
    [left, top, right, bottom] = [Math.min(left, r.left), Math.min(top, r.top), Math.max(right, r.right), Math.max(bottom, r.bottom)];
  }
  const panel = first.classList.contains("panel"), round = panel ? 0 : ROUND, high = stop.snug ? 0 : round;
  return { first, box: { x: left - round, y: top - high, w: right - left + 2 * round, h: bottom - top + 2 * high, r: panel ? parseFloat(getComputedStyle(first).borderTopLeftRadius) || CORNER : CORNER } };
}
const placeNow = (): string | undefined => document.querySelector<HTMLElement>(".page")?.dataset.at;
/** To a place, by its own button in the bar or the rail. */
const goTo = (place: Stop["at"]): void => findOf(`.nav-${place}`)?.click();
/** A screen on its way in is not measured: it is not where it will be. */
const moving = (): boolean => /\bmoving-/.test(document.documentElement.className);

type Spring = { at: number; speed: number };
/** Goes to where it is wanted as if on a spring that does not swing past it, from wherever it is, as fast as it is going. */
function spring(one: Spring, to: number, seconds: number): void {
  const stiff = 14, off = one.at - to, push = one.speed + stiff * off, left = Math.exp(-stiff * seconds);
  one.at = to + (off + push * seconds) * left;
  one.speed = (one.speed - stiff * push * seconds) * left;
}

export function Tour({ done }: { done: () => void }) {
  useLang();
  /** What there is of it in this vault (somebody who spent nothing yet this month has no flower), once the home stands. */
  const [stops, setStops] = useState<readonly Stop[]>([]), [n, setN] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const shade = useRef<SVGPathElement>(null);
  const ring = useRef<SVGRectElement>(null);
  const onward = useRef<HTMLButtonElement>(null);
  const lit = useRef<Lit | null>(null);
  const all = useRef(stops), at = useRef(n);
  at.current = n;
  const last = n === stops.length - 1;
  const end = (home: boolean): void => {
    dialog.current?.close();
    if (home && placeNow() !== "home") goTo("home");
    done();
  };
  const next = (): void => (at.current >= all.current.length - 1 ? end(true) : setN(at.current + 1));
  useLayoutEffect(() => onward.current?.focus({ preventScroll: true }), [n, stops]);
  useLayoutEffect(() => {
    const over = dialog.current!, words = card.current!, still = matchMedia("(prefers-reduced-motion: reduce)");
    over.showModal();
    const light = { x: 0, y: 0, w: 0, h: 0, r: 0, left: 0, top: 0 }, now = Object.fromEntries(Object.keys(light).map((k) => [k, { at: 0, speed: 0 }])) as Record<keyof typeof light, Spring>;
    /** which stop was set out for, and since when; which was come to */
    let out = -1, here = -1, since = performance.now(), before = since, frame = 0, drawn = "";
    const draw = (time: number): void => {
      frame = requestAnimationFrame(draw);
      const seconds = Math.min(0.05, Math.max(0, time - before) / 1000);
      before = time;
      const stop = all.current[at.current];
      // (led away from under it, by the phone's or the browser's way back: then it is over, and they are where that leads)
      if (stop && here === at.current && placeNow() !== stop.at) return end(false);
      if (out !== at.current) {
        out = at.current;
        since = time;
        if (placeNow() !== (stop?.at ?? "home")) goTo(stop?.at ?? "home");
      }
      const stands = placeNow() === (stop?.at ?? "home") && !moving();
      if (!stop) {
        if (stands && document.querySelector(".dashboard-month")) setStops(all.current = STOPS.filter((s) => s.at !== "home" || lightOf(s)).map((s) => (s.or && !findOf(s.parts.at(-1)!) ? { ...s, why: s.or } : s)));
        // (nothing in it yet: then the home itself says how to begin, First.tsx)
        else if ((stands && document.querySelector(".start")) || time - since > PATIENCE) end(false);
        return;
      }
      const found = stands ? lightOf(stop) : null;
      lit.current = found;
      if (!found) {
        if (time - since > PATIENCE) next();
        return;
      }
      const { box, first } = found, wide = words.offsetWidth, high = words.offsetHeight, nav = first.closest(".nav");
      const bar = nav ? 0 : document.querySelector(".bar")?.getBoundingClientRect().height ?? 0;
      if (here !== at.current) {
        here = at.current;
        // the two of them, the thing and what is said of it, in the middle of what can be seen; where there is no room for both, its lower end
        const room = innerHeight - bar - box.h - GAP - high;
        if (!nav) scrollBy({ top: room < 2 * EDGE ? box.y + box.h - (innerHeight - EDGE - high - GAP) : box.y - bar - room / 2, behavior: still.matches ? "instant" : "smooth" });
      }
      // (no light over the bar at the top, nor past the edges)
      const y = Math.max(box.y, bar + LEAST), x = Math.max(box.x, LEAST);
      const to = {
        x, y, w: Math.max(0, Math.min(box.x + box.w, innerWidth - LEAST) - x), h: Math.max(0, Math.min(box.y + box.h, innerHeight - LEAST) - y), r: box.r,
        left: Math.max(EDGE, Math.min(innerWidth - wide - EDGE, box.x + box.w / 2 - wide / 2)), top: 0,
      };
      const under = to.y + to.h + GAP, above = to.y - GAP - high;
      to.top = under + high <= innerHeight - EDGE ? under : above >= EDGE ? above : Math.max(EDGE, innerHeight - high - EDGE);
      for (const k of Object.keys(to) as (keyof typeof to)[]) {
        if (over.dataset.here === undefined || still.matches) now[k] = { at: to[k], speed: 0 };
        else spring(now[k], to[k], seconds);
      }
      // (once it is there, nothing is drawn again until something moves)
      const asDrawn = Object.values(now).map((one) => one.at.toFixed(1)).join() + innerWidth + innerHeight;
      if (drawn === (drawn = asDrawn)) return;
      const w = Math.max(0, now.w.at), h = Math.max(0, now.h.at), r = Math.max(0, Math.min(now.r.at, w / 2, h / 2)), left = now.x.at, top = now.y.at;
      shade.current!.setAttribute("d", `M0 0H${innerWidth}V${innerHeight}H0ZM${left + r} ${top}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`);
      for (const [name, value] of Object.entries({ x: left, y: top, width: w, height: h, rx: r })) ring.current!.setAttribute(name, String(value));
      words.style.transform = `translate(${now.left.at}px, ${now.top.at}px)`;
      over.dataset.here = "";
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  const stop = stops[n];
  return (
    <dialog class="tour" ref={dialog} aria-labelledby="tour-title"
      onCancel={(e) => { e.preventDefault(); end(false); }}
      onKeyDown={(e) => { if (e.key === "ArrowRight") next(); else if (e.key === "ArrowLeft" && n > 0) setN(n - 1); }}
      onClick={(e) => {
        if (!stop || (e.target as Element).closest(".tour-card")) return;
        // ("press here": and they did)
        const at = last && lit.current, { box } = at || {};
        if (at && box && e.clientX > box.x && e.clientX < box.x + box.w && e.clientY > box.y && e.clientY < box.y + box.h) end(false), at.first.click();
        else next();
      }}>
      <svg class="tour-shade" aria-hidden="true" focusable="false">
        <path ref={shade} fill-rule="evenodd" />
        <rect ref={ring} />
      </svg>
      <div class="tour-card" ref={card}>
        <div role="status">
          <h2 class="sub" id="tour-title">{t(stop?.title ?? "tourName")}</h2>
          {stop && <p>{t(stop.why)}</p>}
        </div>
        <div class="tour-go">
          <span class="tour-count" aria-hidden="true">{stops.map((_, i) => <i key={i} class={i === n ? "is-now" : ""} />)}</span>
          {stop && <span class="sr-only">{t("tourCount", { n: n + 1, all: stops.length })}</span>}
          {!last && <button type="button" class="btn btn-quiet btn-small" onClick={() => end(false)}>{t("tourSkip")}</button>}
          <button type="button" class="btn btn-primary btn-small" ref={onward} onClick={next}>{t(last ? "tourDone" : "tourNext")}</button>
        </div>
      </div>
    </dialog>
  );
}
