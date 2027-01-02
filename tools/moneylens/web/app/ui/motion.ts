import { standalone } from "./install";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The place the person is at already, pressed again: the page goes to its top, as in every app on a phone. A screen whose work
 * is done begins again (a statement is saved, and the next one is to be chosen: Import.tsx); it is told by "again".
 */
export function toTop(): void {
  dispatchEvent(new Event("again"));
  // (from far down, only the last of the way is seen)
  const near = innerHeight * 2;
  if (scrollY > near) scrollTo({ top: near, behavior: "instant" });
  scrollTo({ top: 0, behavior: reduced() ? "instant" : "smooth" });
}
const main = () => document.querySelector<HTMLElement>(".page > main")!;
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim();

/** Distances in CSS pixels, velocity over the most recent part of the drag in px/ms. */
export function swipeBack(distance: number, width: number, velocity: number): boolean {
  return distance > width / 3 || (distance > 8 && velocity > 0.5);
}

type Pair = { name: "category" | "worth" | "overview"; index: number };
const sources = {
  category: ".spend-pick .spend-name",
  worth: ".worth-card .sub > span:first-child",
  overview: ".month-more > span:first-child",
};
function endpoint(pair: Pair, home: boolean) {
  if (home) return main().querySelectorAll<HTMLElement>(sources[pair.name])[pair.index];
  return main().querySelector<HTMLElement>(pair.name === "category" ? ".ledger-only-head .chart-category" : "h1");
}

// A visual copy only, never a second Preact tree or a second reader of the store.
// Isolate IDs and controls from the live page. Nothing is saved in history or on disk.
function preview() {
  const layer = document.createElement("div");
  layer.className = "previous-screen";
  Object.assign(layer.style, {
    position: "fixed", inset: "0", overflow: "hidden", pointerEvents: "none",
    background: "var(--color-bg)", zIndex: "2",
  });
  layer.inert = true;
  layer.setAttribute("aria-hidden", "true");
  const shadow = layer.attachShadow({ mode: "closed" });
  const copy = main().parentElement!.cloneNode(true) as HTMLElement;
  // (a canvas is copied without its picture)
  const from = main().querySelectorAll("canvas");
  copy.querySelectorAll("canvas").forEach((to, i) => {
    from[i]!.dispatchEvent(new Event("redraw"));
    to.getContext("2d")!.drawImage(from[i]!, 0, 0);
  });
  copy.querySelector(".nav")?.remove();
  // (a rule that starts at <html> does not reach in here: the way back that the page itself does not show is taken out)
  if (!main().querySelector<HTMLElement>(".back-btn")?.offsetParent) copy.querySelector(".back-btn")?.remove();
  copy.querySelectorAll("input, textarea").forEach(el => (el as HTMLInputElement).value = "");
  copy.querySelectorAll<HTMLElement>(".count-frame").forEach(el => {
    el.parentElement!.style.webkitTextFillColor = "";
    el.remove();
  });
  copy.style.top = -window.scrollY + "px";
  // A previously opened screen may have loaded a sheet of its own.
  for (const css of document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))
    if (css.sheet) shadow.append(css.cloneNode());
  shadow.append(copy);
  return layer;
}

type Stop = () => void;
const noop = () => {};

// Only code is shared across vaults. In particular the amount observer belongs
// to one open vault and is never attached by a late import after sign-out.
export let gestures: typeof import("./gestures") | undefined;
export async function loadGestures() {
  return gestures ??= await import("./gestures");
}

// Wait only for local rendering, never a network round trip. On Back the wallet can
// still be opening the device cache. Keep restoring while it grows, until user input.
function landing(top: number, target: () => HTMLElement | null | undefined) {
  const events = new AbortController();
  let ready: Stop;
  const drawn = new Promise<void>(resolve => { ready = resolve; });
  const stop = () => { ready(); events.abort(); observer.disconnect(); changed.disconnect(); clearTimeout(expire); };
  const place = () => {
    if (events.signal.aborted) return;
    const title = main().querySelector("h1");
    if (title && document.activeElement !== title && !main().contains(document.activeElement)) title.focus({ preventScroll: true });
    if (scrollY !== top) scrollTo(0, top);
    // A later sync can change the height above the row even after the first
    // successful scroll. End the paint hold, but keep watching until input.
    if (Math.abs(scrollY - top) < 1 && title && target() && !main().querySelector(".screen-loading")) ready();
  };
  const observer = new ResizeObserver(place);
  const changed = new MutationObserver(place);
  changed.observe(main(), { childList: true, subtree: true });
  const expire = setTimeout(stop, top ? 3000 : 1200);
  for (const type of ["pointerdown", "keydown", "wheel", "touchstart"])
    window.addEventListener(type, stop, { signal: events.signal, capture: true, passive: true });
  observer.observe(main());
  if (top) window.addEventListener("scroll", place, { signal: events.signal, passive: true });
  place();
  setTimeout(() => ready(), 100);
  return { drawn, stop };
}

type Kind = "push" | "pop" | "tab" | "sheet";
type Entry = { top: number; pair?: Pair; layer?: HTMLElement };

/** One coordinator per open vault. History remains the sole authority for changing screens. */
export function navigation() {
  const steps = new Map<number, Entry>();
  let depth = 0;
  let active = false;
  let tabHome = false;
  let source: Element | null = null;
  let finish = noop;
  let restore = noop;
  let edge: ReturnType<typeof edgeBack> | undefined;
  let generation = 0;

  function listen(level: number) {
    depth = level;
    active = true;
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    // (a step of the screen's own, as a statement looked at in the import's list: the screen behind it is the same one)
    const own = () => (history.state as { looking?: number } | null)?.looking !== undefined;
    if (standalone()) edge = edgeBack(() => own() ? undefined : steps.get(depth - 1)?.layer, () => depth > 0 && !document.querySelector("dialog[open]"), () => finish());
    edge?.watch(level > 0);
    const events = new AbortController();
    let amounts: Stop | undefined;
    const preload = async () => {
      await Promise.all([edge?.preload(), loadGestures().then(({ observeAmounts }) => {
        if (!events.signal.aborted) amounts ??= observeAmounts(document.getElementById("app")!);
      })]);
    };
    const first = () => void preload().catch(noop);
    for (const type of ["pointerdown", "keydown"])
      window.addEventListener(type, first, { capture: true, once: true, signal: events.signal });
    // (what was pressed, for the turn of its click: the words on it may be the next screen's heading)
    const clicked = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      source = e.target;
      setTimeout(() => { source = null; }, 0);
    };
    document.addEventListener("click", clicked, true);
    function stop() {
      active = false;
      generation++;
      finish();
      restore();
      events.abort();
      amounts?.();
      edge?.dispose();
      edge = undefined;
      steps.clear();
      tabHome = false;
      history.scrollRestoration = previous;
      document.removeEventListener("click", clicked, true);
    }
    return { preload, stop };
  }

  function travel(to: string | null, level: number, change: Stop, tab = false, traversing = false) {
    // Dismissing the ledger action sheet traverses history without changing screens.
    if (!active || (traversing && level === depth && to === "ledger")) return change();
    const root = document.documentElement;
    const back = level < depth;
    // (by the app's own swipe from the edge, or the browser's, which Safari and Android have outside an installed app: the page
    // has been seen to move already, and is not moved again)
    const swiped = edge?.completed() || (traversing && (window.event as PopStateEvent | undefined)?.hasUAVisualTransition);
    const sheet = matchMedia("(max-width: 899px)").matches;
    const fromSheet = sheet && main().querySelector(".sheet");
    const leavingSheet = back && fromSheet;
    const id = ++generation;
    finish();
    restore();
    const fade = reduced();
    const kind: Kind = fade || tab || tabHome ? "tab" : leavingSheet ? "sheet" : back ? "pop" : "push";
    tabHome = false;
    const old = depth;
    depth = level;
    edge?.watch(level > 0);
    let pair = back ? steps.get(level)?.pair : undefined;
    if (kind === "push" && main().closest('[data-at="home"]')) {
      const name = to === "ledger" ? "category" : to === "worth" || to === "overview" ? to : null;
      if (name) {
        const options = [...main().querySelectorAll(sources[name])];
        const index = options.findIndex(node => node.closest("button")?.contains(source));
        if (index >= 0) pair = { name, index };
      }
    }
    if (level !== old) {
      steps.set(old, { top: scrollY, pair: back ? undefined : pair, layer: edge && !back ? preview() : undefined });
      // Bound detached DOM even if someone keeps drilling into further reports and ledgers.
      for (const [key, entry] of steps) if (key < level - 3 || key >= level) delete entry.layer;
    }
    if (!traversing) {
      for (const key of steps.keys()) if (key >= level) steps.delete(key);
      // Tab replacement does not add a step or change its parent's scroll.
      if (level === old && steps.has(level - 1)) steps.get(level - 1)!.pair = undefined;
    }
    // (opened anew since, the page has only what the browser's history kept: the report writes its place there)
    const written: unknown = (history.state as { report?: { top?: unknown } } | null)?.report?.top;
    const top = traversing ? steps.get(level)?.top ?? (typeof written === "number" ? written : 0) : 0;
    const morph = !fade && (kind === "push" || kind === "pop") ? pair : undefined;
    const mark = (home: boolean) => {
      const el = morph && (endpoint(morph, home) ?? (!home ? main().querySelector("h1") : null));
      if (el && morph) { el.dataset.morph = morph.name; el.style.viewTransitionName = morph.name; }
      return el;
    };
    const unmark = (el: HTMLElement) => { delete el.dataset.morph; el.style.viewTransitionName = ""; };
    let applied = false;
    const apply = () => {
      if (applied || id !== generation) return;
      applied = true;
      change();
      return Promise.resolve().then(() => {
        if (id !== generation) return;
        const landed = landing(top, () => morph ? endpoint(morph, back) : main());
        restore = landed.stop;
        return landed.drawn;
      });
    };
    if (swiped || leavingSheet && leavingSheet.hasAttribute("data-dismissed") || (sheet && to === "more")) {
      void apply();
      return;
    }

    const css = "moving-" + kind;
    // Reuse the same named CSS keyframes on the two native snapshots or on
    // a live main and an inert copy. No per-frame layout during a transition.
    const [outgoing, incoming] = {
      push: ["recess", "push"], pop: ["pop", "reveal"],
      tab: ["vanish", "arrive-fade"], sheet: ["lower", "arrive-fade"],
    }[kind];
    const time = kind === "tab" ? "dur-tab" : "dur-push";
    const curve = kind === "sheet" ? "ease-settle" : "ease-push";
    const timing = " var(--" + time + ") var(--" + curve + ") both";
    root.style.setProperty("--old", outgoing + timing);
    root.style.setProperty("--new", incoming + timing);
    root.classList.add("moving", css);
    let transition: ViewTransition | undefined;
    let copy: HTMLElement | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const clean = () => {
      if (finish !== cancel) return;
      finish = noop;
      clearTimeout(timer);
      copy?.remove();
      root.classList.remove("moving", css, "moving-css");
      root.style.removeProperty("--old");
      root.style.removeProperty("--new");
      document.querySelectorAll<HTMLElement>("[data-morph]").forEach(unmark);
      window.removeEventListener("pointerdown", cancel, true);
      window.removeEventListener("keydown", cancel, true);
    };
    const cancel = () => {
      // skipTransition still schedules its update. Commit a pending destination
      // now, before the next click, and never replay it over the next route.
      transition?.skipTransition();
      clean();
      void apply();
    };
    finish = cancel;
    window.addEventListener("pointerdown", cancel, true);
    window.addEventListener("keydown", cancel, true);
    // A sheet is also a menu. Retire its buttons in the same turn as the
    // selection. Only the inert copy may remain while the next screen enters.
    if (!fromSheet && typeof document.startViewTransition === "function") {
      const from = mark(!back);
      try {
        transition = document.startViewTransition(async () => {
          if (finish !== cancel) return;
          if (from) unmark(from);
          await apply();
          if (finish === cancel && from) mark(back);
        });
        void transition.ready.catch(noop);
        void transition.finished.then(clean, clean);
        return;
      } catch {
        if (from) unmark(from);
      }
    }
    copy = preview();
    root.classList.add("moving-css");
    document.body.append(copy);
    void apply();
    timer = setTimeout(clean, parseFloat(token(time)));
  }
  return { travel, listen, home: () => { tabHome = true; } };
}

// Only installed windows own the edge. Claim a single horizontal touch after
// direction lock. The rest of the page (including pinch zoom) stays native.
//
// An iPhone asks a page about a finger's moves only where the page was listening for them before the finger came down, and
// goes by the answer to the first of them (found with a real finger: scripts/ios/plays/app.mjs). So wherever there is a way
// back the page listens all the time, and a first move to the right is kept. Should a move not be the page's all the same,
// it is followed all the same: to the right there is nothing for the phone to scroll.
function edgeBack(previous: () => HTMLElement | undefined, canBack: () => boolean, interrupt: Stop) {
  let width = 0;
  let startX = 0, startY = 0, offset = 0, x = 0, lastX = 0, lastTime = 0, velocity = 0;
  let tracking = false, dragging = false, committed = false;
  let preview: ReturnType<typeof import("./edge").edgePreview> | undefined;
  const paint = () => { if (!reduced()) preview?.paint(main(), x, width); };
  async function preload() {
    if (preview) return;
    const { edgePreview } = await import("./edge");
    if (signal.aborted || preview) return;
    preview = edgePreview(previous, token);
    // Pick up the same touch, even if the finger has stopped moving.
    if (dragging) paint();
  }
  function clear() {
    preview?.clear();
    tracking = dragging = committed = false;
  }
  function start(e: TouchEvent) {
    if (committed || !canBack()) return;
    if (e.touches.length !== 1) return clear();
    const finger = e.touches[0]!;
    if (!preview?.settling() && (finger.clientX > 24 || (visualViewport?.scale ?? 1) > 1 ||
      (e.target as Element).closest("input,textarea,select,.nav,.sheet-handle"))) return;
    interrupt();
    void preload().catch(noop);
    // A translated main can temporarily enlarge innerWidth on a phone.
    width = document.documentElement.clientWidth;
    const caught = preview?.catchSlide();
    offset = caught ?? 0;
    dragging = caught !== undefined;
    tracking = true;
    x = offset;
    startX = lastX = finger.clientX;
    startY = finger.clientY;
    lastTime = e.timeStamp;
    velocity = 0;
    if (dragging) paint();
    // (what the finger lies on is asked too, should that be taken away under it: nobody else is then told that the finger is up)
    for (const what of ["touchend", "touchcancel"] as const) (e.target as HTMLElement).addEventListener(what, end);
  }
  function move(e: TouchEvent) {
    if (!tracking) return;
    if (e.touches.length !== 1) return clear();
    const finger = e.touches[0]!;
    const dx = finger.clientX - startX, dy = finger.clientY - startY;
    if (e.cancelable && (dragging || dx > Math.abs(dy))) e.preventDefault();
    if (!dragging) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      if (dx <= Math.abs(dy) * 1.2) return clear();
      dragging = true;
    }
    const dt = e.timeStamp - lastTime;
    velocity = dt > 0 && dt < 100 ? (finger.clientX - lastX) / dt : 0;
    lastTime = e.timeStamp;
    lastX = finger.clientX;
    x = Math.max(0, Math.min(width, offset + dx));
    paint();
  }
  function end(e: TouchEvent) {
    if (!tracking) return;
    if (!dragging) return clear();
    if (e.cancelable) e.preventDefault();
    tracking = dragging = false;
    const back = e.type === "touchend" && swipeBack(x, width, e.timeStamp - lastTime < 80 ? velocity : 0);
    const done = back ? () => { committed = true; history.back(); } : clear;
    // With no preview yet (or reduced motion), a complete swipe is plain Back.
    if (!preview || reduced()) done();
    else preview.settle(back, done);
  }
  const events = new AbortController();
  const { signal } = events;
  window.addEventListener("touchstart", start, { capture: true, passive: true, signal });
  window.addEventListener("touchend", end, { capture: true, passive: false, signal });
  window.addEventListener("touchcancel", end, { capture: true, signal });
  window.addEventListener("resize", clear, { signal });
  // (gone back within a screen, which says so: no screen gives way to another, so the page is put back here)
  window.addEventListener("stayed", () => { if (committed) clear(); }, { signal });
  /** There is a way back, or none (on the home, which is scrolled most, no touch has to wait for the page's word). */
  function watch(back: boolean) {
    if (back) window.addEventListener("touchmove", move, { passive: false, capture: true });
    else window.removeEventListener("touchmove", move, true);
  }
  return {
    preload, watch,
    completed() { const done = committed; clear(); return done; },
    dispose() { events.abort(); watch(false); clear(); },
  };
}
