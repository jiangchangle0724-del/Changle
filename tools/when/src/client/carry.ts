// From one of the tool's pages to the next, without a cut (2026-12-22). They are separate pages:
// WeChat's own share sends the address a page was opened with, so a gathering has to be opened, not
// drawn over the home page. What goes across goes two ways:
//   what is known   the gathering as the page before had it, so the next one is whole at once
//                   instead of asking the server first (it asks all the same, and takes what's newer)
//   what is seen    the dish flies to where it stands on the next page, its title with it, and the
//                   turntable's amber draws in under it: into the round table, into the plate beside
//                   the title, or out over the page where the ticket lies. The browser does the
//                   carrying (view transitions between pages: Chrome 126, Safari 18.2); one that
//                   can't changes pages as pages always have.
// The server lets a page come to from here wait for its script (src/server/worker.ts, fromHere): the
// browser carries things to where they stand in the page's very first frame.
import { BASE, ours } from "../base";
import { activityOf } from "../engine";
import type { Snapshot } from "../room/protocol";
import { DISH_R, TABLE_R, VIEW } from "./seats";

const KEY = "when.brought";
/** What was brought is for the page being opened now, not for one opened later. */
const FRESH_MS = 15_000;

/** On the way to a gathering's page: it as this page knows it. */
export function bring(code: string, snap: Snapshot): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ code, at: Date.now(), snap }));
  } catch {
    // no storage: its page asks the server, as it does for anyone
  }
}
/** A gathering's page opening: it as the page before knew it, if it was brought along. Taken once. */
export function brought(code: string): Snapshot | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { code: string; at: number; snap: Snapshot } | null;
    sessionStorage.removeItem(KEY);
    return kept && kept.code === code && Math.abs(Date.now() - kept.at) < FRESH_MS && kept.snap?.state?.code === code ? kept.snap : null;
  } catch {
    return null;
  }
}

// ---------- what is seen ----------

/** A place on the page: a circle, by its middle. */
type Spot = { x: number; y: number; r: number };

const still = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = <E extends HTMLElement | SVGElement = HTMLElement>(what: string, within: Document | HTMLElement = document) => within.querySelector<E>(what);
const root = document.documentElement;

/** Everything named for this one crossing, to be let go of after it. */
const named = new Set<HTMLElement | SVGElement>();
const ghosts = new Set<HTMLElement>();
/** The name the browser knows something by, on this page and the next: `dish`, `title`, `disc`, the bar's `back` and `lang`; and what comes or goes on its own. */
function name(el: Element | null | undefined, as: string, kind?: string): void {
  if (!el) return;
  (el as HTMLElement).style.setProperty("view-transition-name", as);
  if (kind) (el as HTMLElement).style.setProperty("view-transition-class", kind);
  named.add(el as HTMLElement);
}
/** Nothing to look at, in a place something flies to or from: what stands there is part of a drawing, or nothing does. */
function ghost({ x, y, r }: Spot, as: string): void {
  const el = document.createElement("i");
  el.className = "carry-ghost";
  Object.assign(el.style, { left: `${x - r}px`, top: `${y - r}px`, width: `${r * 2}px`, height: `${r * 2}px` });
  document.body.appendChild(el);
  ghosts.add(el);
  name(el, as);
}
function letGo(): void {
  for (const el of named) for (const what of ["view-transition-name", "view-transition-class"]) el.style.removeProperty(what);
  for (const el of ghosts) el.remove();
  named.clear();
  ghosts.clear();
  tap(null);
  $(".home-table")?.style.removeProperty("clip-path");
  root.removeAttribute("data-carry");
  root.removeAttribute("data-drawn");
}

const spotOf = (el: Element, share = 1): Spot => {
  const box = el.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, r: (box.width / 2) * share };
};
/** On one line, words can shrink and grow into each other; over two they'd be squeezed. */
const oneLine = (el: Element | null): Element | null => (el && el.getBoundingClientRect().height < parseFloat(getComputedStyle(el).fontSize) * 2 ? el : null);

/** What the page left was about, for the next to know whether the same thing stands there: a dish turns into itself, words into the same words. `code`: the gathering it was. */
type Left = { code?: string; title: string };
const LEFT = "when.left";
const sameDish = (left: Left | null, title: string): boolean => !left || activityOf(left.title) === activityOf(title);
const sameWords = (left: Left | null, title: string): boolean => !left || left.title === title;

/** The gathering tapped in the home page's list: its own small dish and title go across, not the turntable's. */
let tapped: HTMLElement | null = null;
export function tap(el: HTMLElement | null): void {
  tapped?.removeAttribute("data-lift");
  tapped = el;
}
/** A gathering in that list, where it can be seen. */
function listed(code: string | undefined): HTMLElement | null {
  const el = code ? $(`.mine a[href="${BASE}/${code}"]`) : null;
  const box = el?.getBoundingClientRect();
  return box && box.left >= 0 && box.right <= innerWidth ? el : null;
}

/** The home page, being left or (`left`) come to. The turntable's disc goes across; what stands or lies on it comes and goes over it. */
function home(page: HTMLElement, left: Left | null): Left {
  const field = $<HTMLElement>(".what input", page) as HTMLInputElement;
  const title = (tapped ? $("b", tapped)!.textContent! : field.value).trim();
  if (sameDish(left, title)) name(tapped ? $(".plate", tapped) : $('.wheel-dish[aria-pressed="true"]', page), "dish");
  if (sameWords(left, title)) name(tapped ? $("b", tapped) : field, "title");
  name($(".wheel-top", page), "disc");
  let n = 0;
  for (const el of page.querySelectorAll<HTMLElement>(".wheel-dish, .home-table, .home-go, .what input, .what svg"))
    if (!named.has(el) && el.style.visibility !== "hidden") name(el, `on-${n++}`, el.classList.contains("wheel-dish") ? "stands" : "lies");
  // the days are cut off where the button's part covers them: the two come and go each on their own
  const [days, go] = [$(".home-table", page)!, $(".home-go", page)!];
  const under = days.getBoundingClientRect().bottom - go.getBoundingClientRect().top - parseFloat(getComputedStyle(go).paddingTop);
  if (getComputedStyle(go).position === "sticky" && under > 0) days.style.clipPath = `inset(0 0 ${under}px 0)`;
  return { title };
}

/** A gathering's page, being left or come to. The amber is its table, or the plate beside its title, or, once the time is set, all of the page. */
function gathering(left: Left | null): Left {
  const title = ($("h1") ?? $(".bar-title"))?.textContent?.trim() ?? "";
  const ticket = $(".ticket-plate");
  const plate = $(".head-plate") ?? ticket;
  const table = $<SVGSVGElement>(".hero .table");
  // on the ticket the title is printed: it comes and goes with it
  const words = ticket ? null : oneLine($(".head h1") ?? $(".bar-title[data-shown]"));
  if (sameWords(left, title)) name(words, "title");
  if (plate && sameDish(left, title)) name(plate, "dish");
  /** Where its dish belongs without a picture of its own to turn into. */
  const drawn = (spot: Spot) => {
    if (plate || !sameDish(left, title)) return;
    ghost(spot, "dish");
    root.setAttribute("data-drawn", "");
  };
  if (ticket) {
    // the amber comes up over the whole page, and the ticket is laid on it
    name($(".ticket"), "ticket");
    ghost({ x: innerWidth / 2, y: innerHeight / 2, r: Math.hypot(innerWidth, innerHeight) / 2 }, "disc");
  } else if (table) {
    const spot = spotOf(table, (2 * TABLE_R) / VIEW.w);
    ghost(spot, "disc");
    // the dish in the middle of the table is a part of the drawing
    drawn({ ...spot, r: (spot.r * DISH_R) / TABLE_R });
  } else if (plate) ghost(spotOf(plate), "disc");
  else {
    // a low screen has room for neither: the table goes down out of the page, and its dish up into the bar with the words
    const r = innerWidth * 0.8;
    ghost({ x: innerWidth / 2, y: innerHeight + r + 8, r }, "disc");
    const box = words?.getBoundingClientRect();
    if (box) {
      // before them, as large as a long title leaves room for
      const r = Math.max(1, Math.min(14, (box.left - $(".bar-back")!.getBoundingClientRect().right - 8) / 2));
      drawn({ x: box.left - 4 - r, y: box.top + box.height / 2, r });
    }
  }
  return { code: location.pathname.slice(BASE.length + 1), title };
}

/** Everything on this page that goes across, under its name. */
function pack(way: "from" | "to", left: Left | null): Left {
  const page = $(".home");
  const about = page ? home(page, left) : gathering(left);
  // the same two buttons in the bar of every page: they stay where they are
  for (const part of ["back", "lang"]) name($(`.bar-${part}`), part);
  root.dataset.carry = `${way}-${page ? "home" : "gathering"}`;
  return about;
}

let crossing: Promise<unknown> | null = null;
let see: (carried: boolean) => void;
/** Known just before this page's first frame: whether things were carried across to it. Nothing on it makes an entrance of its own then. */
export const seen = new Promise<boolean>((resolve) => (see = resolve));
/** Once they have landed; at once when nothing was carried. */
export const landed = (): Promise<unknown> => seen.then(() => crossing);

/** Called once, before the page is drawn. */
export function carry(): void {
  // asked to make another like it: its dish goes onto the turntable, not into the list
  const another = new URLSearchParams(location.search).has("again");
  addEventListener("pageswap", (e) => {
    const to = e.activation?.entry?.url;
    if (!e.viewTransition || still() || (to && !ours(new URL(to).pathname))) return;
    const left = pack("from", null);
    try {
      sessionStorage.setItem(LEFT, JSON.stringify(left));
    } catch {
      // no storage: they cross all the same
    }
    void e.viewTransition.finished.then(letGo, letGo);
  });
  addEventListener("pagereveal", (e) => {
    letGo();
    crossing = null;
    if (!e.viewTransition || still()) return;
    let left: Left | null = null;
    try {
      left = JSON.parse(sessionStorage.getItem(LEFT) ?? "null") as Left | null;
      sessionStorage.removeItem(LEFT);
    } catch {
      // as above
    }
    if (!another) tap(listed(left?.code));
    pack("to", left);
    e.viewTransition.ready.catch(() => undefined);
    crossing = e.viewTransition.finished.then(letGo, letGo);
    see(true);
  });
  // the event comes before a page's first frame, and this after it: nothing was carried, or this browser doesn't
  requestAnimationFrame(() => see(false));
}
