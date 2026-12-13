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

function target(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !merchant(location.pathname)) return;
  const a = e.target instanceof Element && e.target.closest<HTMLAnchorElement>("a[href]");
  if (!a || a.hasAttribute("target") || a.hasAttribute("download")) return;
  if (a.origin === location.origin && merchant(a.pathname)) return new URL(a.href);
}

async function warm(url: URL) {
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

export function navigate(show: (path: string) => void) {
  shown = address();
  let step = 0;
  let observer: MutationObserver | undefined;
  const root = document.documentElement;
  root.dataset.merchant = "";
  const previous = history.scrollRestoration;
  history.scrollRestoration = "manual";

  function move(direction: "push" | "pop", y: number) {
    const path = address();
    shown = path;
    const id = ++step;
    observer?.disconnect();
    async function draw() {
      if (step !== id) return;
      show(path);
      await Promise.resolve();
      if (step !== id) return;
      scrollTo(0, y);
      // A cold page may still be waiting for its answer. Keep the old snapshot until
      // either the title or the delayed placeholder arrives.
      await new Promise<void>((done) => {
        let focused = false;
        function focus() {
          const title = document.querySelector("h1");
          if (!title) return;
          if (!focused) {
            title.tabIndex = -1;
            title.focus({ preventScroll: true });
            focused = true;
          }
          scrollTo(0, y);
          if (scrollY >= y - 1 || !document.querySelector("[data-waiting]")) observer?.disconnect();
          done();
        }
        observer = new MutationObserver(focus);
        observer.observe(document.getElementById("app")!, { childList: true, subtree: true });
        focus();
        setTimeout(done, 180);
      });
    }
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      delete root.dataset.flip;
      void draw();
      return;
    }
    root.dataset.flip = direction;
    const finish = () => {
      if (step === id) delete root.dataset.flip;
    };
    void document.startViewTransition(draw).finished.then(finish, finish);
  }

  function down(e: PointerEvent) {
    const url = target(e);
    if (url && session()) void warm(url).catch(() => {}); // the page handles errors
  }
  function click(e: MouseEvent) {
    const url = target(e);
    if (!url) return;
    e.preventDefault();
    history.replaceState({ ...history.state, y: scrollY }, "");
    history.pushState(null, "", url);
    move("push", 0);
  }
  function pop() {
    if (address() !== shown) move("pop", history.state?.y ?? 0);
  }
  document.addEventListener("pointerdown", down);
  document.addEventListener("click", click);
  addEventListener("popstate", pop);
  return () => {
    step++;
    observer?.disconnect();
    delete root.dataset.flip;
    delete root.dataset.merchant;
    history.scrollRestoration = previous;
    document.removeEventListener("pointerdown", down);
    document.removeEventListener("click", click);
    removeEventListener("popstate", pop);
  };
}
