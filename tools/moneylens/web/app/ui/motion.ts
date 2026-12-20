import { standalone } from "./install";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  overview: ".wallet-head > span:first-child",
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
  copy.querySelector(".nav")?.remove();
  copy.querySelectorAll("input, textarea").forEach(el => (el as HTMLInputElement).value = "");
  copy.querySelectorAll<HTMLElement>(".count-frame").forEach(el => {
    el.parentElement!.style.webkitTextFillColor = "";
    el.remove();
  });
  copy.style.top = -window.scrollY + "px";
  const css = document.querySelector('link[rel="stylesheet"]');
  if (css) shadow.append(css.cloneNode());
  shadow.append(copy);
  return layer;
}

type Stop = () => void;
const noop = () => {};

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

/** Use the same grip, release and interruption behaviour for both types of phone sheet. */
export function attachSheet(sheet: HTMLElement, back: Stop) {
  const off = "translateY(100vh)";
  function settle(sheet: HTMLElement, from: string, close = false) {
    const fade = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (fade && !close && from !== off) return;
    const style = getComputedStyle(sheet);
    const token = (name: string) => style.getPropertyValue("--" + name).trim();
    const frames = fade ? { opacity: close ? [1, 0] : [0, 1] } : { transform: [from, close ? off : "none"] };
    const motion = sheet.animate(frames, {
      duration: parseFloat(token(fade ? "dur-tab" : "dur-push")),
      easing: token(fade ? "ease-out" : "ease-settle"),
      fill: close ? "forwards" : "none",
    });
    if (!close) return;
    sheet.dataset.dismissed = "";
    motion.onfinish = () => {
      if (sheet.isConnected && sheet.hasAttribute("data-dismissed")) back();
    };
  }
  function grab(start: PointerEvent) {
    const target = start.target;
    if (start.defaultPrevented || !start.isPrimary || start.button || !matchMedia("(max-width: 899px)").matches || !(target instanceof Element) ||
        !target.closest(".sheet-handle, .hero-head, .line-menu strong") || target.closest("button")) return;

    // Catch the presentation position even while arriving or springing back.
    target.setPointerCapture(start.pointerId);
    const transform = getComputedStyle(sheet).transform;
    const held = transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const samples: PointerEvent[] = [];
    sheet.getAnimations().forEach((motion) => motion.cancel());
    delete sheet.dataset.dismissed;
    const follow = (event: PointerEvent) => {
      if (event.pointerId !== start.pointerId) return;
      const dy = event.clientY - start.clientY;
      const y = held + dy;
      // Only recent travel contributes to a flick. A fast pull followed by a pause is a hold.
      while (samples.length && event.timeStamp - samples[0]!.timeStamp > 90) samples.shift();
      if (event.type === "pointermove" || event.type === "pointerdown") {
        samples.push(event);
        if (!reduce.matches) sheet.style.transform = `translateY(${y < 0 ? y / (3 - y / 24) : y}px)`;
        return;
      }
      sheet.onpointermove = sheet.onpointercancel = sheet.onpointerup = sheet.onlostpointercapture = null;
      const last = samples[0] ?? event;
      const flick = dy > 24 && event.clientY - last.clientY > (event.timeStamp - last.timeStamp) * 0.5;
      const close = event.type === "pointerup" && dy > Math.abs(event.clientX - start.clientX) &&
        (y > sheet.offsetHeight * 0.3 || flick);
      const from = sheet.style.transform || "none";
      sheet.style.transform = "";
      settle(sheet, from, close);
    };
    follow(start);
    sheet.onpointermove = sheet.onpointercancel = sheet.onpointerup = sheet.onlostpointercapture = follow;
  }

  if (matchMedia("(max-width: 899px)").matches) settle(sheet, off);
  sheet.addEventListener("pointerdown", grab);
  return () => sheet.removeEventListener("pointerdown", grab);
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

  function listen(level: number, overview: Stop) {
    depth = level;
    active = true;
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    if (standalone()) edge = edgeBack(() => steps.get(depth - 1)?.layer, () => depth > 0 && !history.state?.lineActions, () => finish());
    // Ledger owns its native dialog and its extra history step. A pull sends
    // the same cancel event as Escape, so the row retains focus and position.
    const menus = new MutationObserver(records => {
      for (const { target } of records) {
        if (target instanceof HTMLDialogElement && target.matches(".line-menu[open]")) {
          const detach = attachSheet(target, () => target.dispatchEvent(new Event("cancel", { cancelable: true })));
          target.addEventListener("close", detach, { once: true });
        }
      }
    });
    menus.observe(document.getElementById("app")!, { subtree: true, attributeFilter: ["open"] });
    // The existing wallet chart has its own controls and scrubbing. Tapping the
    // rest of the card is a shortcut to the same Overview as "See all".
    const clicked = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      source = e.target;
      if (source.closest(".wallet-front") && !source.closest("button,a,input,select,.month-line,[role=slider],[data-open]")) overview();
      setTimeout(() => { source = null; }, 0);
    };
    document.addEventListener("click", clicked, true);
    return () => {
      active = false;
      generation++;
      finish();
      restore();
      menus.disconnect();
      edge?.dispose();
      edge = undefined;
      steps.clear();
      tabHome = false;
      history.scrollRestoration = previous;
      document.removeEventListener("click", clicked, true);
    };
  }

  function travel(to: string | null, level: number, change: Stop, tab = false, traversing = false) {
    // Dismissing the ledger action sheet traverses history without changing screens.
    if (!active || (traversing && level === depth && to === "ledger")) return change();
    const root = document.documentElement;
    const back = level < depth;
    const swiped = edge?.completed();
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
    let pair = back ? steps.get(level)?.pair : undefined;
    if (kind === "push" && main().closest('[data-at="home"]')) {
      const name = to === "ledger" ? "category" : to === "worth" || to === "overview" ? to : null;
      if (name) {
        const options = [...main().querySelectorAll(sources[name])];
        const index = options.findIndex(node => node.closest("button, .wallet-front")?.contains(source));
        if (index >= 0 || (name === "overview" && options.length)) pair = { name, index: Math.max(0, index) };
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
    const top = traversing ? steps.get(level)?.top ?? 0 : 0;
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
function edgeBack(previous: () => HTMLElement | undefined, canBack: () => boolean, interrupt: Stop) {
  let page: HTMLElement | undefined, under: HTMLElement | undefined;
  // A translated main can temporarily enlarge innerWidth on a phone.
  let width = 0;
  let startX = 0, startY = 0, offset = 0, x = 0, lastX = 0, lastTime = 0, velocity = 0;
  let tracking = false, dragging = false, committed = false;
  let slide: Animation | undefined, reveal: Animation | undefined;

  function cancel() {
    if (slide) slide.onfinish = null;
    slide?.cancel();
    reveal?.cancel();
    slide = reveal = undefined;
  }
  function clear() {
    cancel();
    if (page) {
      page.style.removeProperty("transform");
      page.classList.remove("swiping");
    }
    under?.remove();
    under = page = undefined;
    tracking = dragging = committed = false;
    window.removeEventListener("touchmove", move, true);
  }
  const front = (px: number) => ({ transform: "translateX(" + px + "px)" });
  function behind(px: number) {
    const left = width - px;
    return { ...front(-left * depth), filter: "brightness(" + (1 - dim * left / width) + ")",
      clipPath: "inset(0 " + left * (1 - depth) + "px 0 0)" };
  }
  const depth = -parseFloat(token("page-depth")) / 100;
  const dim = 1 - Number(token("page-dim"));
  function paint() {
    if (!page || reduced()) return;
    if (!under) {
      under = previous();
      if (under) document.body.append(under);
      page.classList.add("swiping");
    }
    Object.assign(page.style, front(x));
    if (under) Object.assign(under.style, behind(x));
  }
  const commit = () => { committed = true; history.back(); };
  function settle(back: boolean) {
    tracking = dragging = false;
    window.removeEventListener("touchmove", move, true);
    if (!page || !page.classList.contains("swiping") || reduced()) return back ? commit() : clear();
    const to = back ? width : 0;
    const timing = { duration: parseFloat(token("dur-push")) * (0.5 + 0.5 * Math.abs(to - x) / width),
      easing: token(back ? "ease-push" : "ease-settle"), fill: "both" as const };
    reveal = under?.animate([behind(x), behind(to)], timing);
    slide = page.animate([front(x), front(to)], timing);
    slide.onfinish = back ? commit : clear;
  }
  function start(e: TouchEvent) {
    if (committed || !canBack()) return;
    if (e.touches.length !== 1) return clear();
    const finger = e.touches[0]!;
    if (!slide && (finger.clientX > 24 || (visualViewport?.scale ?? 1) > 1 ||
      (e.target as Element).closest("input,textarea,select,.nav,.sheet-handle"))) return;
    interrupt();
    page = main();
    width = document.documentElement.clientWidth;
    offset = slide ? new DOMMatrix(getComputedStyle(page).transform).m41 : 0;
    dragging = !!slide;
    cancel();
    tracking = true;
    x = offset;
    startX = lastX = finger.clientX;
    startY = finger.clientY;
    lastTime = e.timeStamp;
    velocity = 0;
    if (dragging) paint();
    window.addEventListener("touchmove", move, { passive: false, capture: true });
  }
  function move(e: TouchEvent) {
    if (!tracking || !e.cancelable || e.touches.length !== 1) return clear();
    const finger = e.touches[0]!;
    const dx = finger.clientX - startX, dy = finger.clientY - startY;
    if (!dragging) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      if (dx <= Math.abs(dy) * 1.2) return clear();
      dragging = true;
    }
    e.preventDefault();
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
    settle(e.type === "touchend" && swipeBack(x, width, e.timeStamp - lastTime < 80 ? velocity : 0));
  }
  const events = new AbortController();
  const { signal } = events;
  window.addEventListener("touchstart", start, { capture: true, passive: true, signal });
  window.addEventListener("touchend", end, { capture: true, passive: false, signal });
  window.addEventListener("touchcancel", end, { capture: true, signal });
  window.addEventListener("resize", clear, { signal });
  return {
    completed() { const done = committed; clear(); return done; },
    dispose() { events.abort(); clear(); },
  };
}

// An amount is still a whole number of minor units, even between frames.
export function countAt(from: number | null, to: number, progress: number, reduced = false): number {
  if (from === null || reduced || progress >= 1 || Math.abs(to - from) * 100 < Math.abs(from)) return to;
  if (progress <= 0) return from;
  return Math.round(to + (from - to) * (1 - progress) ** 3);
}

// Only for painting. Preserve amountText's en-CA grouping, sign and precision,
// including when the amount is embedded in a translated budget sentence.
function figureParts(text: string) {
  const match = /^(-?)(\D*(?:\p{Sc}|[A-Z]{3})\s*)(\d+(?:,\d{3})*)(?:\.(\d+))?(.*)$/u.exec(text);
  if (!match) return;
  const digits = match[4] ?? "";
  const minor = Number(match[1]! + match[3]!.replaceAll(",", "") + digits);
  if (Number.isSafeInteger(minor)) return { minor, digits: digits.length, prefix: match[2]!, suffix: match[5]! };
}

// Observe only changes to existing text nodes. First paint, remounting a
// screen and adding a currency never count from zero. The real text remains
// the final value throughout, including for a reader focused on a budget.
export function observeAmounts(root: HTMLElement): () => void {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const running = new Map<HTMLElement, () => number>();
  const observer = new MutationObserver((changes) => {
    for (const { target, oldValue } of changes) {
      const label = target.parentElement;
      if (!label?.matches(".dashboard-amount, .overview-hero-amount, .worth-amount, .budget-summary-words .hint, .budget-row-words, .budget-words") || !root.contains(label)) continue;
      const wallet = label.classList.contains("dashboard-amount");
      const host = wallet ? label.parentElement! : label;
      const caught = running.get(host)?.();
      // Scrubbing the wallet's chart must track the finger without lag.
      if (reduced.matches || host.closest(".is-running")) continue;
      const before = figureParts(oldValue ?? ""), next = figureParts(target.nodeValue ?? "");
      if (!before || !next || before.prefix !== next.prefix || before.digits !== next.digits) continue;
      const from = caught ?? before.minor;
      if (countAt(from, next.minor, 0) === next.minor) continue;
      const duration = parseFloat(getComputedStyle(host).getPropertyValue("--dur-emphasis"));
      if (!(duration > 0)) continue;
      const format = new Intl.NumberFormat("en-CA", { minimumFractionDigits: next.digits, maximumFractionDigits: next.digits });
      const copy = document.createElement("span");
      copy.className = "count-frame";
      copy.setAttribute("aria-hidden", "true");
      const { position, webkitTextFillColor } = host.style;
      Object.assign(host.style, { position: "relative", webkitTextFillColor: "transparent" });
      Object.assign(copy.style, { position: "absolute", inset: "0", pointerEvents: "none", webkitTextFillColor: "currentColor" });
      host.append(copy);
      const start = performance.now();
      let frame = 0, shown = from;
      const stop = () => {
        cancelAnimationFrame(frame);
        running.delete(host);
        Object.assign(host.style, { position, webkitTextFillColor });
        copy.remove();
        return shown;
      };
      const draw = (now: number) => {
        if (!copy.isConnected || reduced.matches || now - start >= duration) return void stop();
        shown = countAt(from, next.minor, (now - start) / duration);
        const number = format.format(Math.abs(shown) / 10 ** next.digits);
        const whole = (shown < 0 ? "-" : "") + next.prefix + number + next.suffix;
        const point = wallet ? whole.lastIndexOf(".") : -1;
        copy.dataset.whole = point < 0 ? whole : whole.slice(0, point);
        if (point >= 0) copy.dataset.minor = whole.slice(point);
        frame = requestAnimationFrame(draw);
      };
      running.set(host, stop);
      draw(start);
    }
  });
  observer.observe(root, { subtree: true, characterData: true, characterDataOldValue: true });
  return () => {
    observer.disconnect();
    for (const stop of running.values()) stop();
  };
}
