import { isTab, turnOf } from "./turn";
import { BASE } from "../base";
import { OFFER_RE } from "../engine/ids";
import { getOffer } from "./api";
import { seen } from "./pictures";
import { pushStep } from "./step";

/** Whether an address is a merchant's page (what those read is src/client/nav-my.ts, which a buyer never downloads). */
export const inMy = (path: string) => path === BASE + "/my" || path.startsWith(BASE + "/my/");
export const address = () => location.pathname + location.search;

// The home, order list and editor consume one-shot query parameters after mounting.
// Their sheet and wizard steps then share this cleaned address.
let shown = "";
// what's on screen: a move waiting for its page leaves the last one drawn
let drawn = "";
export function replaceAddress(url: string | URL) {
  history.replaceState(history.state, "", url);
  shown = drawn = address();
}

export function partsOf(path: string) {
  return path.slice(BASE.length).split("/").filter(Boolean).map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });
}

/** How long the page on screen waits for the next one's answer before showing its placeholder. */
const WAIT = 500;

type Turn = ReturnType<typeof turnOf>;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let running: ViewTransition | undefined;

/** Checkout and navigation share the transition, so either can interrupt the other. */
export function flip(turn: Turn, draw: () => Promise<void>, tabs = false, picture?: HTMLElement | null) {
  const root = document.documentElement;
  running?.skipTransition();
  running = undefined;
  delete root.dataset.flip;
  delete root.dataset.tabs;
  delete root.dataset.arriving;
  if (turn === "none" || !document.startViewTransition) {
    void draw();
    return;
  }
  root.dataset.flip = turn;
  if (tabs) root.dataset.tabs = "";
  if (picture) picture.style.viewTransitionName = "good-pic";
  // A captured root swallows taps until the last frame. During a crossfade only
  // the old page needs a snapshot. Fade in the live controls underneath it.
  const crossfade = turn === "fade" || turn === "tab";
  const transition = document.startViewTransition(async () => {
    await draw();
    if (running === transition && crossfade) root.dataset.arriving = "";
  });
  running = transition;
  const finish = () => {
    if (picture) picture.style.viewTransitionName = "";
    if (running !== transition) return;
    running = undefined;
    delete root.dataset.flip;
    delete root.dataset.tabs;
    delete root.dataset.arriving;
  };
  // The entering controls fade a little longer than the outgoing snapshot.
  const entering = transition.ready.then(() => {
    if (running === transition && crossfade) return Promise.all(document.getElementById("app")!.getAnimations().map(a => a.finished));
  });
  void Promise.allSettled([transition.finished, entering]).then(finish);
}

let visit: ((url: URL, replace: boolean) => void) | undefined;
export function go(url: string, { replace = false } = {}) {
  if (visit) visit(new URL(url, location.href), replace);
  else if (replace) location.replace(url);
  else location.assign(url);
}

const rows = () => document.querySelectorAll<HTMLElement>("[data-scroll-row]");
const rowsAt = () => Object.fromEntries(Array.from(rows(), (row) => [row.dataset.scrollRow!, row.scrollLeft]));

/** Where a page is: how far down, and how far its rows are along; down a merchant's list of orders, which card is the
 * first to begin in sight, and where on the screen (T139: the cards out of sight are guessed at till they're drawn,
 * content-visibility in styles.css, so the same number of pixels down can be another card). */
interface Place { y: number; rows?: Record<string, number>; card?: [id: string, top: number] }
const cards = () => [...document.querySelectorAll<HTMLElement>(".orders > .order[id]")];
function cardAt(): Place["card"] {
  if (!scrollY) return undefined;
  // (one taller than the screen: its own top, over it)
  let over: Place["card"];
  for (const card of cards()) {
    const { top, bottom } = card.getBoundingClientRect();
    if (top >= innerHeight) break;
    if (top >= 0) return [card.id, top];
    if (bottom > 0) over = [card.id, top];
  }
  return over;
}
/** Where this tab's steps were when their document went (over to the merchants' side, or reloaded): by the step's own
 * key, or by its address where the browser gives none. In this tab's own storage, the last few of them. */
const LEFT = "tuan.left";
const stepKey = () => (window as { navigation?: { currentEntry?: { key?: string } | null } }).navigation?.currentEntry?.key || address();
function placesLeft(): [string, Place][] {
  try {
    const all: unknown = JSON.parse(sessionStorage.getItem(LEFT) ?? "[]");
    return Array.isArray(all) ? all.filter((one) => Array.isArray(one) && typeof one[1]?.y === "number") : [];
  } catch {
    return [];
  }
}
function leaveMark() {
  const key = stepKey();
  try {
    sessionStorage.setItem(LEFT, JSON.stringify([...placesLeft().filter(([one]) => one !== key), [key, { y: scrollY, rows: rowsAt(), card: cardAt() }]].slice(-20)));
  } catch {
    // (no storage: the page starts at its top)
  }
}
const leftAt = () => placesLeft().find(([key]) => key === stepKey())?.[1];
function inSight(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  return rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
}

/** The pictures in sight on the page being left, kept in memory (and decoded) for the way back to it: three pages'
 * worth, the newest last. Without them the phone may have to read them again from its disk, too late for the
 * first frame of the slide back. */
const held = new Map<string, HTMLImageElement[]>();
const MOST_HELD = 12;
const SETTLE = 150;
function picturesInSight(): string[] {
  const srcs = new Set<string>();
  for (const img of document.querySelectorAll<HTMLImageElement>("#app img")) {
    const src = img.currentSrc || img.src;
    if (src && img.complete && img.naturalWidth > 0 && inSight(img)) srcs.add(src);
    if (srcs.size >= MOST_HELD) break;
  }
  return [...srcs];
}
function hold(page: string, srcs: string[]) {
  held.delete(page);
  held.set(page, srcs.map((src) => {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    img.decode().catch(() => {});
    return img;
  }));
  while (held.size > 3) held.delete(held.keys().next().value!);
}
/**
 * A sheet comes over the page (common.tsx), with a step of its own: where the page is, written in the page's step now. A
 * link in the sheet takes the sheet's step (`open`), so back from there is this one.
 */
export const markPlace = () => history.replaceState({ ...history.state, y: scrollY, rows: rowsAt(), card: cardAt(), pics: picturesInSight() }, "");
/** Back to a page: the pictures it showed decoded before it slides in (a moment at most, while the page on
 * screen holds still), so none slides in blank. */
function pictures(page: string, srcs: unknown): Promise<unknown> | null {
  if (!Array.isArray(srcs) || !srcs.length) return null;
  if (!held.has(page)) hold(page, srcs.filter((src): src is string => typeof src === "string").slice(0, MOST_HELD));
  return Promise.race([
    Promise.all(held.get(page)!.map((img) => img.decode().catch(() => {}))),
    new Promise((done) => setTimeout(done, SETTLE)),
  ]);
}

/** A page drawn again (going back, or from what was kept) paints the pictures in sight that this phone already
 * has with its first frame. Left lazy, or to decode on their own, they'd be blank cards for a few frames: a
 * white flash while the page slides in, or right after the phone's own swipe back. */
function sharpen() {
  for (const img of document.querySelectorAll<HTMLImageElement>("#app img")) {
    if (img.decoding === "sync" || !(img.complete || seen(img.src)) || !inSight(img)) continue;
    if (img.loading === "lazy") img.loading = "eager";
    img.decoding = "sync";
  }
}

export function navigate(
  show: (path: string) => void,
  inApp: (path: string) => boolean,
  warm: (url: URL) => Promise<unknown>,
  drawable: (url: URL) => boolean,
) {
  const buyer = inApp !== inMy;
  // These entries start on the form. The usual offer warm-up also fetches the catalog pictures.
  function warmPage(url: URL) {
    const parts = partsOf(url.pathname);
    const entry = url.searchParams.get("go");
    if (buyer && parts.length === 2 && parts[0] === "t" && OFFER_RE.test(parts[1]) &&
        (entry === "checkout" || entry === "again") && !url.searchParams.has("change") && !url.searchParams.has("item")) {
      return getOffer.warm(parts[1]);
    }
    return warm(url);
  }
  shown = drawn = address();
  let step = 0;
  let stopWaiting: (() => void) | undefined;
  let busy: HTMLAnchorElement | undefined;
  const idle = () => {
    busy?.removeAttribute("aria-busy");
    busy = undefined;
  };
  const root = document.documentElement;
  if (!buyer) root.dataset.merchant = "";
  // (step.ts: a step is "manual" only while it's arrived at; one kept from an older version may still be)
  history.scrollRestoration = "auto";

  /** Puts the page where it was left: its scroll, its rows that slide sideways, and what's in sight sharp. A page still
   * coming (slow network), or drawn from what was kept and still a part short of where it was left (a part that comes
   * a moment later), gets there once it can. Never against the reader: a touch, a wheel or a key and it's theirs. */
  function settle(id: number, at: Place, { hash = "", focus = false } = {}) {
    let focused = !focus;
    const card = () => (at.card ? document.getElementById(at.card[0]) : null);
    const off = (el: HTMLElement) => el.getBoundingClientRect().top - at.card![1];
    const place = () => {
      const title = document.querySelector("h1");
      if (title && !focused) {
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
        focused = true;
      }
      scrollTo(0, at.y);
      const by = card();
      if (by) {
        // (the ones just over it are drawn at once, each as tall as it is, so nothing moves a frame later)
        const all = cards();
        const nth = all.indexOf(by);
        for (const one of all.slice(Math.max(0, nth - 8), nth)) one.style.setProperty("content-visibility", "visible");
        scrollBy(0, off(by));
      }
      if (buyer && at.rows) {
        for (const row of rows()) row.scrollLeft = at.rows[row.dataset.scrollRow!] ?? 0;
      }
      if (buyer && hash && !at.y) document.getElementById(hash.slice(1))?.scrollIntoView();
      sharpen();
      return title && (by ? Math.abs(off(by)) < 2 : scrollY >= at.y - 1);
    };
    const there = place();
    if (there && !card()) return;
    const late = !!document.querySelector("h1") && !document.querySelector("[data-waiting]");
    // (and held there for a moment, whatever over it still comes)
    let frames = 10;
    const hold = () => {
      const by = card();
      if (step !== id || stopWaiting !== stop || !by || !frames--) return stop();
      if (Math.abs(off(by)) >= 1) scrollBy(0, off(by));
      requestAnimationFrame(hold);
    };
    const look = () => {
      if (step !== id || stopWaiting !== stop) return stop();
      if (!place()) return;
      observer.disconnect();
      grew.disconnect();
      requestAnimationFrame(hold);
    };
    const observer = new MutationObserver(look);
    const grew = new ResizeObserver(look);
    const theirs = ["touchstart", "wheel", "keydown", "pointerdown"] as const;
    const stop = () => {
      observer.disconnect();
      grew.disconnect();
      clearTimeout(timer);
      for (const kind of theirs) removeEventListener(kind, stop);
      if (stopWaiting === stop) stopWaiting = undefined;
    };
    const timer = setTimeout(stop, late ? 1_500 : 10_000);
    stopWaiting = stop;
    for (const kind of theirs) addEventListener(kind, stop, { passive: true });
    if (there) return void requestAnimationFrame(hold);
    observer.observe(document.getElementById("app")!, { childList: true, subtree: true });
    grew.observe(document.body);
  }

  // Back from the merchants' side (or from it), or reloaded: the page is a new document, at the place its last one left.
  const came = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const left = came?.type === "back_forward" || came?.type === "reload" ? leftAt() : undefined;
  if (left) settle(step, left);

  function move(back: boolean, y: number, uaDidIt = false, tile?: HTMLElement | null, link?: HTMLAnchorElement) {
    const path = shown = address();
    const hash = location.hash;
    const saved = history.state;
    const id = ++step;
    stopWaiting?.();
    idle();
    // Back before the page was drawn: the one on screen is the one wanted.
    if (path === drawn) return;
    const url = new URL(location.href);
    // The page underneath stays, live, until the next one's answer is in (it's usually on its way since
    // pointer down), so what slides in is the page and never its placeholder. A view transition is only
    // started once there's nothing left to wait for: WebKit paints the page while its update runs. Going
    // back waits the same way, unless the phone's own swipe already showed the page: then it's drawn at once.
    const data = uaDidIt || drawable(url) ? null : Promise.race([warmPage(url).catch(() => {}), new Promise((done) => setTimeout(done, WAIT))]);
    const shots = back && !uaDidIt ? pictures(path, saved?.pics) : null;
    const ready = data || shots ? Promise.all([data, shots]) : null;
    if (data && link) {
      busy = link;
      link.setAttribute("aria-busy", "true");
    }
    void (ready ?? Promise.resolve()).then(() => {
      if (step !== id) return;
      idle();
      const from = drawn;
      // (a merchant's places along the bottom turn as a buyer's do, T81)
      const across = isTab(from) && isTab(path);
      const turn = buyer || across ? turnOf(from, path, { back, uaDidIt, reduced: reduced() })
        : reduced() ? "none" : back ? "pop" : "push";
      const grow = turn === "push" && tile && inSight(tile);
      const shrink = turn === "pop" && saved?.tile === from.split("?")[0]
        ? document.querySelector<HTMLElement>(".page-good .detail-media") : null;
      const picture = grow ? tile : shrink && inSight(shrink) ? shrink : null;
      async function draw() {
        if (step !== id) return;
        drawn = path;
        if (buyer) root.dataset.buyerMoved = "";
        show(path + (buyer ? hash : ""));
        // Preact draws in a microtask: let it (and what its first layout effects set) finish, in this task.
        for (let i = 0; i < 4; i++) await Promise.resolve();
        if (step !== id) return;
        settle(id, { y, rows: saved?.rows, card: back ? saved?.card : undefined }, { hash, focus: true });
        if (!picture || !running) return;
        const target = grow ? document.querySelector<HTMLElement>(".detail-slide:first-child .picture-small")
          ?? document.querySelector<HTMLElement>(".page-good .detail-media, .ghost-cover")
          : Array.from(document.querySelectorAll<HTMLElement>("a.good .good-pic")).find(el =>
              el.closest("a")?.pathname === saved.tile && inSight(el));
        if (!target) return;
        target.style.viewTransitionName = "good-pic";
        const clear = () => { target.style.viewTransitionName = ""; };
        void running.finished.then(clear, clear);
      }
      flip(turn, draw, across, picture);
    });
  }

  function target(e: MouseEvent) {
    if (e.defaultPrevented || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !inApp(location.pathname)) return;
    const a = e.target instanceof Element && e.target.closest<HTMLAnchorElement>("a[href]");
    if (!a || a.hasAttribute("target") || a.hasAttribute("download") || a.origin !== location.origin || !inApp(a.pathname)) return;
    if (buyer && a.pathname + a.search === address() && (a.hash || location.hash || a.href.endsWith("#"))) return;
    return a;
  }
  function down(e: PointerEvent) {
    const a = target(e);
    if (a && !a.matches('.tabbar-tab[aria-current="page"]')) void warmPage(new URL(a.href)).catch(() => {});
  }
  function open(url: URL, replace: boolean, link?: HTMLAnchorElement) {
    if (url.origin !== location.origin || !inApp(url.pathname)) {
      if (replace) location.replace(url);
      else location.assign(url);
      return;
    }
    const to = url.pathname + url.search;
    if (buyer && to === address()) return; // two taps before the snapshot
    const back = !!link?.matches(".bar-back, [data-back]");
    if (back && history.state?.previous === to) {
      history.back();
      return;
    }
    const tile = buyer && link ? link.closest(".good-cell")?.querySelector<HTMLElement>(".good-pic") : null;
    // (a tap while the last move still waits for its page takes that move's place in history)
    if (replace || shown !== drawn) {
      history.replaceState({ previous: history.state?.previous }, "", url);
    } else if (history.state?.sheet) {
      // From a sheet: its step is the next page's, or back from there would stop at it first, where nothing seems to happen.
      hold(address(), history.state.pics ?? []);
      history.replaceState({ previous: address() }, "", url);
    } else {
      const state = { ...history.state, y: scrollY, card: cardAt(), pics: picturesInSight() };
      hold(address(), state.pics);
      if (buyer) {
        state.rows = rowsAt();
        state.tile = tile && inSight(tile) ? url.pathname : undefined;
      }
      history.replaceState(state, "");
      pushStep({ previous: address() }, url);
    }
    move(back, 0, false, tile, link);
  }
  if (buyer) visit = open;
  function click(e: MouseEvent) {
    const a = target(e);
    if (!a) return;
    e.preventDefault();
    if (a.matches('.tabbar-tab[aria-current="page"]')) {
      scrollTo({ top: 0, behavior: reduced() ? "instant" : "smooth" });
      return;
    }
    open(new URL(a.href), false, a);
  }
  function pop(event: PopStateEvent) {
    if (address() !== shown) move(true, history.state?.y ?? 0, event.hasUAVisualTransition === true);
  }
  document.addEventListener("pointerdown", down);
  document.addEventListener("click", click);
  addEventListener("popstate", pop);
  addEventListener("pagehide", leaveMark);
  return () => {
    step++;
    stopWaiting?.();
    idle();
    visit = undefined;
    running?.skipTransition();
    delete root.dataset.flip;
    delete root.dataset.tabs;
    delete root.dataset.arriving;
    delete root.dataset.merchant;
    delete root.dataset.buyerMoved;
    document.removeEventListener("pointerdown", down);
    document.removeEventListener("click", click);
    removeEventListener("popstate", pop);
    removeEventListener("pagehide", leaveMark);
  };
}
