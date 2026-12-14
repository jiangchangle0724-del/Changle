import { isTab, turnOf } from "./turn";
import { BASE } from "../base";
import { OFFER_RE, SLUG_RE } from "../engine/ids";
import { getGrowth, getHelpers, getMy, getMyCustomers, getMyDoc, getMyOffer, getMyPayments, getMyReport, getMyShop, session } from "./api";

const merchant = (path: string) => path === BASE + "/my" || path.startsWith(BASE + "/my/");
export const address = () => location.pathname + location.search;

// The home, order list and editor consume one-shot query parameters after mounting.
// Their sheet and wizard steps then share this cleaned address.
let shown = "";
export function replaceAddress(url: string | URL) {
  history.replaceState(history.state, "", url);
  shown = address();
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
  if (!kind || kind === "apply" || (kind === "owner" && id === "weekly")) return getMy();
  if (kind === "owner" && id === "growth") return getGrowth("week");
  if (kind === "t" && OFFER_RE.test(id)) return sub === "edit" ? getMyDoc(id) : getMyOffer(id);
  if (kind !== "s" || !SLUG_RE.test(id)) return;
  if (sub === "customers") return getMyCustomers(id);
  if (sub === "report") return getMyReport(id, "week");
  if (sub === "pay") return getMyPayments(id);
  return url.searchParams.get("helpers") === "1" ? getHelpers(id) : getMyShop(id);
}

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

export function navigate(show: (path: string) => void, inApp = merchant, warm: (url: URL) => Promise<unknown> = warmMerchant) {
  const buyer = inApp !== merchant;
  shown = address();
  let step = 0;
  let stopWaiting: (() => void) | undefined;
  const root = document.documentElement;
  if (!buyer) root.dataset.merchant = "";
  const previous = history.scrollRestoration;
  history.scrollRestoration = "manual";

  function move(back: boolean, y: number, uaDidIt = false, tile?: HTMLElement | null) {
    const from = shown;
    const path = shown = address();
    const hash = location.hash;
    const saved = history.state;
    const turn = buyer ? turnOf(from, path, { back, uaDidIt, reduced: reduced() })
      : reduced() ? "none" : back ? "pop" : "push";
    const id = ++step;
    stopWaiting?.();
    const grow = turn === "push" && tile && inSight(tile);
    const shrink = turn === "pop" && saved?.tile === from.split("?")[0]
      ? document.querySelector<HTMLElement>(".page-good .detail-media") : null;
    const picture = grow ? tile : shrink && inSight(shrink) ? shrink : null;
    async function draw() {
      if (step !== id) return;
      if (buyer) root.dataset.buyerMoved = "";
      show(path + (buyer ? hash : ""));
      await Promise.resolve();
      if (step !== id) return;
      // Hold the old picture until the title or placeholder arrives. If data is
      // slower, focus the eventual title without disturbing the reader's scroll.
      await new Promise<void>((done) => {
        const observer = new MutationObserver(focus);
        // A buyer push shares one deadline between the read and the first
        // picture. Keep looking for a late title for focus, as before.
        let waitForPicture = buyer && turn === "push";
        const timer = setTimeout(() => {
          waitForPicture = false;
          done();
          if (buyer && turn === "push" && focused) focus();
        }, 180);
        const stop = () => {
          observer.disconnect();
          stopWaiting = undefined;
          clearTimeout(timer);
          done();
        };
        stopWaiting = stop;
        let focused = false;
        function focus() {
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
          // Give a fast in-flight read the same short grace period as the merchant
          // skeleton. At the deadline the buyer's page already has its shapes.
          if (title && waitForPicture) {
            const first = document.querySelector(".cover img, .detail-media img");
            if (first && !first.hasAttribute("data-in")) return;
          }
          if (title) done();
          if (buyer && !title && document.querySelector(".empty")) stop();
          if (title && (scrollY >= y - 1 || !document.querySelector("[data-waiting]"))) stop();
        }
        observer.observe(document.getElementById("app")!, {
          childList: true, subtree: true, ...(waitForPicture && { attributeFilter: ["data-in"] }),
        });
        focus();
      });
      if (step !== id || !picture || !running) return;
      const target = grow ? document.querySelector<HTMLElement>(".detail-slide:first-child .picture-small")
        ?? document.querySelector<HTMLElement>(".page-good .detail-media, .ghost-cover")
        : Array.from(document.querySelectorAll<HTMLElement>("a.good .good-pic")).find(el =>
            el.closest("a")?.pathname === saved.tile && inSight(el));
      if (!target) return;
      target.style.viewTransitionName = "good-pic";
      const clear = () => { target.style.viewTransitionName = ""; };
      void running.finished.then(clear, clear);
    }
    flip(turn, draw, buyer && isTab(from) && isTab(path), picture);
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
    if (a && !(buyer && a.matches('.tabbar-tab[aria-current="page"]'))) void warm(new URL(a.href)).catch(() => {});
  }
  function open(url: URL, replace: boolean, link?: HTMLAnchorElement) {
    if (url.origin !== location.origin || !inApp(url.pathname)) {
      if (replace) location.replace(url);
      else location.assign(url);
      return;
    }
    const to = url.pathname + url.search;
    if (buyer && to === address()) return; // two taps before the snapshot
    const back = buyer && !!link?.matches(".bar-back, [data-back]");
    if (back && history.state?.previous === to) {
      history.back();
      return;
    }
    const tile = buyer && link ? link.closest(".good-cell")?.querySelector<HTMLElement>(".good-pic") : null;
    if (replace) {
      history.replaceState({ previous: history.state?.previous }, "", url);
    } else {
      const state = { ...history.state, y: scrollY };
      if (buyer) {
        state.rows = Object.fromEntries(Array.from(rows(), row => [row.dataset.scrollRow, row.scrollLeft]));
        state.tile = tile && inSight(tile) ? url.pathname : undefined;
      }
      history.replaceState(state, "");
      history.pushState(buyer ? { previous: address() } : null, "", url);
    }
    move(back, 0, false, tile);
  }
  if (buyer) visit = open;
  function click(e: MouseEvent) {
    const a = target(e);
    if (!a) return;
    e.preventDefault();
    if (buyer && a.matches('.tabbar-tab[aria-current="page"]')) {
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
