/**
 * The whole page in a box: it scrolls inside <body>, and the window stands still.
 *
 * An iPhone can go on thinking its keyboard is up once it has gone (lib/unstick.ts, which says when a page needs this),
 * and scrolled down it then draws whatever is pinned to the screen that much too high: the player of 打碟 (Steve, Dec 22,
 * 2026), 两清's two buttons, twice, and the bar of the front page, in the middle of the games (Dec 25). No page can put
 * that right. But a window that never moves leaves Safari nothing to be wrong about: in here whatever is pinned stays where
 * it is, on every page there is and every one to come, and no page has to do anything for it.
 *
 * So nothing on a page knows of the box: what asks the window how far down it is, moves it or listens to it scroll means the
 * box in here (`scrollY`, `scrollTo`, `scrollBy`, "scroll", `document.scrollingElement`, <html>'s `scrollTop` and
 * `scrollHeight`), and the phone's back button finds a page where it was left. Two things to know when writing one:
 *  - a finger's `pageY` is its place on the screen here. Its `clientY` always is: use that one;
 *  - what is laid into the top layer by numbers (an open <dialog>) goes by the screen, not by the page: ui/screenAnchor.ts.
 * Only an iPhone's page is ever in it. (site/tests/visual/pinned.spec.ts opens every page in it.)
 */
const CLASS = "is-boxed";
/** where the page was left, for when it is opened again by the back button or a reload */
const LEFT = "changle.box";

// (.box-more: at its top a page is always a pixel more than the screen, or with nothing to scroll a finger would move the
// window instead. Further down it has plenty; with the pixel there as well, a page that got shorter would stop one down. .box-top: under the phone's clock the page fades out, as an iPhone has it where the window scrolls.
// A page 林波舞 has turned back upright is in a box already: styles/limbo.css. The overflow gives way to anybody's own: a
// page under an open sheet is held still by it, `html.has-sheet body` in 跟一单 and 约时间)
const STYLE = `
html.${CLASS} { overflow: hidden; }
html.${CLASS}:not([data-turned]) > body { position: fixed; inset: 0; width: auto; height: auto; min-height: 0; overscroll-behavior-y: none; }
:where(html.${CLASS}:not([data-turned])) > body { overflow: hidden auto; }
html.${CLASS}.is-near > body { overscroll-behavior-y: auto; }
.box-more { position: absolute; top: 0; left: 0; width: 1px; height: calc(100% + 1px); visibility: hidden; pointer-events: none; }
html.is-down .box-more { height: 100%; }
.box-top { position: fixed; inset: 0 0 auto; z-index: 2; height: env(safe-area-inset-top, 0px); background: inherit; -webkit-mask-image: linear-gradient(black 60%, transparent); mask-image: linear-gradient(black 60%, transparent); opacity: 0; transition: opacity var(--dur-press, 0.15s); pointer-events: none; }
html.is-under .box-top { opacity: 1; }
`;

type Entry = { key: string };
type Navigation = EventTarget & { currentEntry: Entry | null };

/** the window's own ways, from before anything stood in for them */
let own: { y: () => number; to: (y: number) => void } | undefined;

/** Is the page in its box? */
export const boxed = () => !!own;
/** How far down the window itself is. In a boxed page nothing moves it but a keyboard coming up. */
export const windowY = () => (own ? own.y() : window.scrollY);
export const windowTo = (y: number) => (own ? own.to(y) : window.scrollTo({ top: y, left: 0, behavior: "instant" }));

/** How far down the page is, wherever it scrolls. */
export const pageY = () => window.scrollY;
// (nothing comes back from these two: Chrome's own answer with a promise by now, and an effect that returned one broke as its page was left)
/** `smooth`: it is seen going there (never with less motion asked for: the caller's to know). */
export const scrollPage = (y: number, smooth = false) => void window.scrollTo({ top: y, left: 0, behavior: smooth ? "smooth" : "auto" });
export const scrollPageBy = (y: number) => void window.scrollBy(0, y);
/** Is the page no taller than the screen? */
export const pageFits = () => {
  const page = document.scrollingElement;
  return !page || page.scrollHeight <= window.innerHeight + (own ? 2 : 1);
};

function wayOf(of: object, name: string): PropertyDescriptor | undefined {
  for (let at: object | null = of; at; at = Object.getPrototypeOf(at)) {
    const d = Object.getOwnPropertyDescriptor(at, name);
    if (d) return d;
  }
}

/** Puts the page in its box, where it is, before the next frame is drawn: nobody sees it. It stays there for as long as it is open. */
export function boxPage() {
  const html = document.documentElement;
  const { body } = document;
  // (an iPhone too old for this has none of the trouble either)
  if (own || !body || !("adoptedStyleSheets" in document)) return;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLE);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  for (const name of ["box-more", "box-top"]) {
    const el = document.createElement("i");
    el.className = name;
    el.setAttribute("aria-hidden", "true");
    body.appendChild(el);
  }

  const y = window.scrollY;
  const asked = wayOf(window, "scrollY")?.get;
  const to = window.scrollTo;
  own = { y: () => (asked ? (asked.call(window) as number) : 0), to: (top) => Reflect.apply(to, window, [{ top, left: 0, behavior: "instant" }]) };
  html.classList.add(CLASS);
  /** until when a hand moves the page: a finger on the glass and the throw after it, a trackpad */
  let hand = 0;
  const mark = () => {
    // (on that pixel, whatever took it there, the page is at its top. A finger may pull at it, and a throw has to begin somewhere)
    const bare = hand !== Infinity && body.scrollHeight - body.clientHeight <= 1;
    if (body.scrollTop > 0 && body.scrollTop <= 1 && (bare || performance.now() > hand)) body.scrollTop = 0;
    html.classList.toggle("is-under", body.scrollTop > 4);
    html.classList.toggle("is-down", body.scrollTop > 1);
  };
  body.scrollTop = y;
  own.to(0);

  // ---------- what the window is asked, and told ----------
  const stand = (on: object, name: string, get: () => unknown, set?: (v: number) => void) => Object.defineProperty(on, name, { configurable: true, enumerable: true, get, set });
  for (const name of ["scrollY", "pageYOffset"]) stand(window, name, () => (body.scrollTop > 1 ? body.scrollTop : 0));
  stand(document, "scrollingElement", () => body);
  stand(html, "scrollTop", () => body.scrollTop, (v) => (body.scrollTop = v));
  stand(html, "scrollHeight", () => body.scrollHeight);
  const move = (how: "scrollTo" | "scrollBy") => ((...a: [ScrollToOptions]) => body[how](...a)) as typeof window.scrollTo;
  window.scrollTo = window.scroll = move("scrollTo");
  window.scrollBy = move("scrollBy");
  const moved = (e: Event) => {
    if (e.target !== body) return;
    mark();
    document.dispatchEvent(new Event(e.type, { bubbles: true }));
  };
  for (const what of ["scroll", "scrollend"]) body.addEventListener(what, moved, { passive: true });
  const touch = (e: TouchEvent) => {
    hand = e.touches.length ? Infinity : performance.now() + 1000;
    if (!e.touches.length) mark();
  };
  for (const what of ["touchstart", "touchend", "touchcancel"] as const) window.addEventListener(what, touch, { passive: true, capture: true });
  window.addEventListener("wheel", () => (hand = Math.max(hand, performance.now() + 300)), { passive: true });
  mark();
  // (zoomed in with two fingers, the edge of the page hands a finger on to the window, or the bar at its foot could never be reached)
  const v = window.visualViewport;
  v?.addEventListener("resize", () => html.classList.toggle("is-near", v.scale > 1.01));

  // ---------- back where it was left, as Safari has it for a page the window scrolls ----------
  const { navigation } = window as unknown as { navigation?: Navigation };
  const here = () => navigation?.currentEntry?.key;
  const left = new Map<string, number>();
  let turn = 0;
  const putBack = (to: number) => {
    const mine = ++turn;
    const from = performance.now();
    let since = 0;
    const step = () => {
      if (mine !== turn) return;
      const now = performance.now();
      if (Math.abs(body.scrollTop - to) > 1) body.scrollTop = to;
      // (the page that was here goes, the new one takes its place and its files come: till then it may not be that tall, or be it
      // for a moment only. It is back once it has stood there for a while; a page that has got shorter is let go at its end)
      if (Math.abs(body.scrollTop - to) > 1) since = 0;
      else since ||= now;
      if (now - from < 4000 && !(since && now - since > 600)) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  // (whoever moves the page meanwhile has it)
  for (const what of ["touchstart", "wheel", "keydown"]) window.addEventListener(what, () => void turn++, { passive: true, capture: true });
  navigation?.addEventListener("currententrychange", (e) => {
    turn++;
    const { from } = e as Event & { from?: Entry };
    if (from) left.set(from.key, body.scrollTop);
  });
  window.addEventListener("popstate", () => {
    const at = left.get(here() ?? "");
    if (at !== undefined && history.scrollRestoration === "auto") putBack(at);
  });
  window.addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem(LEFT, JSON.stringify([here(), body.scrollTop]));
    } catch {
      /* no storage: it opens at its top */
    }
  });
  try {
    const [key, at] = JSON.parse(sessionStorage.getItem(LEFT) ?? "[]") as [string?, number?];
    const came = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
    if (key && key === here() && at && !y && came !== "navigate" && history.scrollRestoration === "auto") putBack(at);
  } catch {
    /* nothing kept */
  }
}
