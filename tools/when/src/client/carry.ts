// From one of the tool's pages to the next, without a cut (2026-12-22). They are separate pages:
// WeChat's own share sends the address a page was opened with, so a gathering has to be opened, not
// drawn over the home page. So things are carried across: the dish flies to where it stands on the
// next page, its title with it, and the turntable's amber draws in under it, into the round table,
// into the plate beside the title, or out over the page where the ticket lies; and back again. The
// browser does the carrying (view transitions between pages: Chrome 126, Safari 18.2); one that
// can't changes pages as pages always have.
// It carries things to where they stand in the page's very first frame, so that has to be whole:
// the server writes the gathering into its page (given.ts), and lets a page come to from here wait
// for its script (src/server/worker.ts, fromHere).
import { BASE, ours } from "../base";
import { activityOf } from "../engine";
import { DISH_R, TABLE_R, VIEW } from "./seats";

/** A place on the page: a circle, by its middle. */
type Spot = { x: number; y: number; r: number };

const still = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = <E extends HTMLElement | SVGElement = HTMLElement>(what: string, within: Document | HTMLElement = document) => within.querySelector<E>(what);
const root = document.documentElement;

/** Everything named for this one crossing, to be let go of after it. */
const named = new Set<HTMLElement | SVGElement>();
const ghosts = new Set<HTMLElement>();
/** The name the browser knows something by, on this page and the next: `dish`, `title`, `disc`, the bar's `back` and `lang`; and what comes or goes on its own. One picture is taken of each, so there are few. */
function name(el: Element | null | undefined, as: string): void {
  if (!el) return;
  (el as HTMLElement).style.setProperty("view-transition-name", as);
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
  for (const el of named) el.style.removeProperty("view-transition-name");
  for (const el of ghosts) el.remove();
  named.clear();
  ghosts.clear();
  tap(null);
  $(".home-table")?.style.removeProperty("clip-path");
  for (const what of ["data-carry", "data-drawn", "data-amber"]) root.removeAttribute(what);
  for (const what of ["--from-table", "--table-at"]) root.style.removeProperty(what);
}

const spotOf = (el: Element, share = 1): Spot => {
  const box = el.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, r: (box.width / 2) * share };
};
/** On one line, words can shrink and grow into each other; over two they'd be squeezed. */
const oneLine = (el: Element | null): Element | null => (el && el.getBoundingClientRect().height < parseFloat(getComputedStyle(el).fontSize) * 2 ? el : null);

/**
 * What the page left was about, for the next to know whether the same thing stands there: a dish
 * turns into itself, words into the same words. A gathering's: which it was, and where its table
 * stood; `amber`: the whole page was the table.
 */
type Left = { code?: string; title: string; table?: Spot; amber?: boolean };
const LEFT = "when.left";
/** Twice what a crossing takes and more. */
const LONGEST_MS = 1200;
const sameDish = (left: Left | null, title: string): boolean => !left || activityOf(left.title) === activityOf(title);
const sameWords = (left: Left | null, title: string): boolean => !left || left.title === title;

/** The gathering tapped in the home page's list: its own small dish and title go across, not the turntable's. */
let tapped: HTMLElement | null = null;
export const tap = (el: HTMLElement | null): void => void (tapped = el);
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
  // (coming, the plate itself: Safari on an iPhone doesn't draw a new picture of what has `will-change`, as the turntable's dishes do)
  if (sameDish(left, title)) name($(tapped ? ".plate" : `.wheel-dish:is([aria-pressed="true"], [data-front])${left ? " .plate" : ""}`, tapped ?? page), "dish");
  if (sameWords(left, title)) name(tapped ? $("b", tapped) : field, "title");
  const top = $(".wheel-top", page)!;
  name(top, "disc");
  // the other dishes go with it: round the edge of the table that grows out of the gathering's
  const wheel = $(".wheel", page)!;
  name(wheel, "dishes");
  if (left?.table) {
    const [there, box] = [spotOf(top), wheel.getBoundingClientRect()];
    root.style.setProperty("--table-at", `${there.x - box.left}px ${there.y - box.top}px`);
    root.style.setProperty("--from-table", `translate(${left.table.x - there.x}px, ${left.table.y - there.y}px) scale(${left.table.r / there.r})`);
  }
  root.toggleAttribute("data-amber", !!left?.amber);
  const [words, days, go] = [".home-name", ".home-table", ".home-go"].map((part) => $(part, page)!);
  name(words, "words");
  name(days, "days");
  name(go, "go");
  // the days are cut off where the button's part covers them: the two come and go each on their own
  const under = days.getBoundingClientRect().bottom - go.getBoundingClientRect().top - parseFloat(getComputedStyle(go).paddingTop);
  if (getComputedStyle(go).position === "sticky" && under > 0) days.style.clipPath = `inset(0 0 ${under}px 0)`;
  return { title };
}

/** A gathering's page, being left or come to. The amber is its table, or the plate beside its title, or, once the time is set, all of the page. */
function gathering(left: Left | null): Left {
  const title = ($("h1") ?? $(".bar-title"))?.textContent?.trim() ?? "";
  const ticket = $(".ticket-plate");
  const plate = $(".head-plate") ?? ticket;
  const round = $<SVGSVGElement>(".hero .table");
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
  let table: Spot;
  if (ticket) {
    // the amber comes up over the whole page, and the ticket is laid on it
    name($(".ticket"), "ticket");
    table = { x: innerWidth / 2, y: innerHeight / 2, r: Math.hypot(innerWidth, innerHeight) / 2 };
  } else if (round) {
    table = spotOf(round, (2 * TABLE_R) / VIEW.w);
    // the dish in the middle of the table is a part of the drawing
    drawn({ ...table, r: (table.r * DISH_R) / TABLE_R });
  } else if (plate) table = spotOf(plate);
  else {
    // a low screen has room for neither: the table goes down out of the page, and its dish up into the bar with the words
    const r = innerWidth * 0.8;
    table = { x: innerWidth / 2, y: innerHeight + r + 8, r };
    const box = words?.getBoundingClientRect();
    if (box) {
      // before them, as large as a long title leaves room for
      const room = Math.max(1, Math.min(14, (box.left - $(".bar-back")!.getBoundingClientRect().right - 8) / 2));
      drawn({ x: box.left - 4 - room, y: box.top + box.height / 2, r: room });
    }
  }
  ghost(table, "disc");
  return { code: location.pathname.slice(BASE.length + 1), title, table, amber: !!ticket };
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
/** Once they have landed; at once when nothing was carried, and in any case before long: what comes after mustn't hang on a browser. */
export const landed = (): Promise<unknown> => seen.then(() => crossing && Promise.race([crossing, new Promise((late) => setTimeout(late, LONGEST_MS))]));

/** Called once, before the page is drawn. */
export function carry(): void {
  // asked to make another like it: its dish goes onto the turntable, not into the list
  const another = new URLSearchParams(location.search).has("again");
  addEventListener("pageswap", (e) => {
    const to = e.activation?.entry?.url;
    if (!e.viewTransition) return;
    // (off to a page that takes no part in it, 两清 or 大厅: the browser calls it off, and that is no trouble of ours)
    e.viewTransition.ready.catch(() => undefined);
    e.viewTransition.finished.catch(() => undefined);
    if (still() || (to && !ours(new URL(to).pathname))) return;
    // (someone quick: what flew here may not have landed yet)
    const chosen = tapped;
    letGo();
    tap(chosen);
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
