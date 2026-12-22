import { isTab, turnOf } from "./turn";
import { BASE } from "../base";
import { OFFER_RE, SLUG_RE } from "../engine/ids";
import { boardPath, deskPath, getBoard, getBookSetup, getDesk, getOffer, getGrowth, getHelpers, getMy, getMyCustomers, getMyDoc, getMyOffer, getMyPayments, getMyReport, getMyShop, session, shopShown } from "./api";
import type { MyHome } from "../api";
import { kept } from "./kept";
import { seen } from "./pictures";
import { pushStep } from "./step";

const merchant = (path: string) => path === BASE + "/my" || path.startsWith(BASE + "/my/");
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

async function warmMerchant(url: URL) {
  if (!session()) return;
  const [, kind, id, sub] = partsOf(url.pathname);
  if (kind === "new") {
    const from = url.searchParams.get("from");
    return from && OFFER_RE.test(from) ? Promise.all([getMy(), getMyDoc(from)]) : getMy();
  }
  if (kind === "orders") {
    const home = await getMy();
    const shop = shopShown(home.shops, url.searchParams.get("shop") ?? "");
    return shop && getDesk(shop.slug);
  }
  if (!kind || kind === "apply" || kind === "goods" || kind === "shop" || (kind === "owner" && id !== "growth")) return getMy();
  if (kind === "owner") return getGrowth("week");
  if (kind === "t" && OFFER_RE.test(id)) return sub === "edit" ? getMyDoc(id) : getMyOffer(id);
  if (kind !== "s" || !SLUG_RE.test(id)) return;
  if (sub === "customers") return getMyCustomers(id);
  if (sub === "report") return getMyReport(id, "week");
  if (sub === "pay") return getMyPayments(id);
  if (sub === "bookings") return url.searchParams.has("see") ? undefined : getBoard(id, url.searchParams.get("day") ?? "");
  if (sub === "booking") return getBookSetup(id);
  return url.searchParams.get("helpers") === "1" ? getHelpers(id) : getMyShop(id);
}

/** How long the page on screen waits for the next one's answer before showing its placeholder. */
const WAIT = 500;

/** The merchant's reads behind an address (as warmMerchant asks for them). */
function merchantReads(url: URL): string[] {
  const [, kind, id, sub] = partsOf(url.pathname);
  if (kind === "new") {
    const from = url.searchParams.get("from");
    return from && OFFER_RE.test(from) ? ["/my", `/my/offers/${from}/doc`] : ["/my"];
  }
  if (kind === "orders") {
    const shop = shopShown(kept<MyHome>("/my")?.shops ?? [], url.searchParams.get("shop") ?? "");
    return ["/my", ...(shop ? [deskPath(shop.slug)] : [])];
  }
  if (!kind || kind === "apply" || kind === "goods" || kind === "shop" || (kind === "owner" && id !== "growth")) return ["/my"];
  if (kind === "owner") return ["/owner/growth?by=week"];
  if (kind === "t" && OFFER_RE.test(id)) return [sub === "edit" ? `/my/offers/${id}/doc` : `/my/offers/${id}`];
  if (kind !== "s" || !SLUG_RE.test(id)) return [];
  if (sub === "customers") return [`/my/shops/${id}/customers`];
  if (sub === "report") return [`/my/shops/${id}/report?by=week`];
  if (sub === "pay") return [`/my/shops/${id}/payments`];
  if (sub === "bookings") return [boardPath(id, url.searchParams.get("day") ?? "")];
  if (sub === "booking") return [`/my/shops/${id}/booking`];
  return [url.searchParams.get("helpers") === "1" ? `/my/shops/${id}/helpers` : `/my/shops/${id}`];
}
/** A merchant page draws whole at once from what this phone kept of it. */
const merchantDrawable = (url: URL) => !session() || merchantReads(url).every((path) => kept(path) !== null);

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
  inApp = merchant,
  warm: (url: URL) => Promise<unknown> = warmMerchant,
  drawable: (url: URL) => boolean = merchantDrawable,
) {
  const buyer = inApp !== merchant;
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
  const previous = history.scrollRestoration;
  history.scrollRestoration = "manual";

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
        let focused = false;
        const place = () => {
          const title = document.querySelector("h1");
          if (title && !focused) {
            title.tabIndex = -1;
            title.focus({ preventScroll: true });
            focused = true;
          }
          scrollTo(0, y);
          if (buyer && saved?.rows) {
            for (const row of rows()) row.scrollLeft = saved.rows[row.dataset.scrollRow!] ?? 0;
          }
          if (buyer && hash && !y) document.getElementById(hash.slice(1))?.scrollIntoView();
          sharpen();
          return title && scrollY >= y - 1;
        };
        if (!place()) {
          // A page still coming (slow network), or drawn from what was kept and still a part short of
          // where it was left (a part that comes a moment later): its title and scroll once they're
          // there. Never against the reader: a touch, a wheel or a key and it's theirs.
          const late = !!document.querySelector("h1") && !document.querySelector("[data-waiting]");
          const observer = new MutationObserver(() => {
            if (step !== id || place()) stop();
          });
          const grew = new ResizeObserver(() => {
            if (step !== id || place()) stop();
          });
          const theirs = ["touchstart", "wheel", "keydown", "pointerdown"] as const;
          const stop = () => {
            observer.disconnect();
            grew.disconnect();
            clearTimeout(timer);
            for (const kind of theirs) removeEventListener(kind, stop);
            stopWaiting = undefined;
          };
          const timer = setTimeout(stop, late ? 1_500 : 10_000);
          stopWaiting = stop;
          for (const kind of theirs) addEventListener(kind, stop, { passive: true });
          observer.observe(document.getElementById("app")!, { childList: true, subtree: true });
          grew.observe(document.body);
        }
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
    } else {
      const state = { ...history.state, y: scrollY, pics: picturesInSight() };
      hold(address(), state.pics);
      if (buyer) {
        state.rows = Object.fromEntries(Array.from(rows(), row => [row.dataset.scrollRow, row.scrollLeft]));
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
    history.scrollRestoration = previous;
    document.removeEventListener("pointerdown", down);
    document.removeEventListener("click", click);
    removeEventListener("popstate", pop);
  };
}
