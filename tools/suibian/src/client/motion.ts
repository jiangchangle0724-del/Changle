import { options } from "preact";

/** Small, disposable moves. The server's state and the voting rules never depend on motion. */
export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function duration(token: "enter" | "exit" | "emphasis"): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--dur-${token}`).trim();
  return parseFloat(value) * (value.endsWith("ms") ? 1 : 1000);
}

/**
 * A buzz where the phone allows it (Android; it needs a tap on the page first). iPhones have no
 * vibrate(): the iOS 18 switch trick was tried on 2026-12-02 and left out, since Apple closed it in
 * iOS 26.5 and it could take the focus from a text field (ChatGPT's review).
 */
export function buzz(pattern: number | number[]) {
  if (navigator.userActivation?.hasBeenActive === false) return;
  try { navigator.vibrate?.(pattern); } catch { /* Unsupported or blocked by the phone. */ }
}

const running = new WeakMap<HTMLElement, () => void>();

/** Remove the trigger at the end, so another state message cannot replay a finished move. */
export function play(el: HTMLElement, move: string, end?: (name: string) => void, finish?: string) {
  const restarting = running.has(el);
  running.get(el)?.();
  if (restarting) void el.offsetWidth;
  el.dataset.anim = move;
  const clean = () => {
    el.removeEventListener("animationend", done);
    el.removeEventListener("animationcancel", cancel);
    delete el.dataset.anim;
    running.delete(el);
  };
  const done = (event: AnimationEvent) => {
    if (event.target !== el) return;
    end?.(event.animationName);
    if (!finish || event.animationName === finish || event.animationName === "fade") clean();
  };
  const cancel = (event: AnimationEvent) => {
    // A quick second tap cancels the old move. Its queued event must not clear the new one.
    if (event.target === el && !el.getAnimations().some((animation) => animation.pending || animation.playState === "running")) clean();
  };
  el.addEventListener("animationend", done);
  el.addEventListener("animationcancel", cancel);
  running.set(el, clean);
  return clean;
}

/** What `change` sets is on the page when this returns, not a moment later. */
export function drawNow(change: () => void) {
  const later = options.debounceRendering;
  options.debounceRendering = (render) => render();
  try {
    change();
  } finally {
    options.debounceRendering = later;
  }
}

/** Which slide is the latest: an older one's timer or end must not touch a newer one. */
let slides = 0;

/**
 * `change` draws another screen, which slides in the way an iPhone pushes one, or, going back, slides
 * away (Steve, 2026-12-02: Apple's style); "found": it comes up in place of the search. The View
 * Transitions API where the browser has it, never with reduced motion. The bar and the dock stay where they are (their own view-transition-name in styles.css).
 */
export function slide(way: "forward" | "back" | "found", change: () => void) {
  const doc = document as Document & { startViewTransition?: (update: () => void) => { finished: Promise<void>; ready: Promise<void> } };
  if (!doc.startViewTransition || reduced() || document.hidden) return drawNow(change);
  const root = document.documentElement;
  const mine = ++slides;
  root.dataset.nav = way;
  let drawn = false;
  let timer = 0;
  const draw = () => {
    clearTimeout(timer);
    if (drawn) return;
    drawn = true;
    // The browser takes its picture of the new screen right after this.
    drawNow(change);
  };
  const clear = () => {
    if (mine === slides) delete root.dataset.nav;
  };
  try {
    const move = doc.startViewTransition(draw);
    // A transition the browser drops (the window resized, the phone turned) still shows the new screen.
    move.ready.catch(() => {});
    move.finished.then(clear, clear);
  } catch {
    draw();
    clear();
  }
  // Never hold the page back, whatever the browser does.
  timer = window.setTimeout(draw, 1000);
  if (drawn) clearTimeout(timer);
}

/** Only the first six blocks travel; subsequent arrivals are quiet fades. */
export function enter(el: HTMLElement, index: number, first = true) {
  el.style.setProperty("--enter-order", String(first && index < 6 ? index : 0));
  return play(el, first && index < 6 ? "rise" : "fade");
}

export function moodTap(el: HTMLElement, next: "like" | "ban" | "none") {
  play(el, `mood-${next}`);
  if (next !== "none") buzz(next === "like" ? 8 : [6, 30, 6]);
}

/** The fill lives below the label. Keyboard activation spreads from the button's centre. */
export function fillFrom(el: HTMLButtonElement, event: MouseEvent) {
  const fill = el.querySelector<HTMLElement>(".approve-fill");
  if (!fill) return;
  fill.getAnimations().forEach((animation) => animation.cancel());
  if (reduced()) { play(fill, "fade"); return; }
  const rect = el.getBoundingClientRect();
  const x = event.detail ? event.clientX - rect.left : rect.width / 2;
  const y = event.detail ? event.clientY - rect.top : rect.height / 2;
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim();
  const animation = fill.animate([
    { clipPath: `circle(0% at ${x}px ${y}px)` },
    { clipPath: `circle(150% at ${x}px ${y}px)` },
  ], { duration: duration("emphasis"), easing });
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const change = () => { if (media.matches) { animation.cancel(); play(fill, "fade"); } };
  const clean = () => media.removeEventListener("change", change);
  media.addEventListener("change", change);
  animation.onfinish = clean;
  animation.oncancel = clean;
}

/**
 * Elements that moved slide from where they were (a FLIP). Only those on screen before or after
 * move, and from no further than one screen away, so a long list stays quick.
 */
export function slideFrom(before: Map<string, DOMRect>, els: HTMLElement[]) {
  if (reduced() || !before.size) return;
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim();
  const height = innerHeight;
  const seen = (r: DOMRect) => r.bottom > 0 && r.top < height;
  for (const el of els) {
    const from = before.get(el.dataset.place ?? "");
    if (!from) continue;
    const to = el.getBoundingClientRect();
    const dy = Math.max(-height, Math.min(height, from.top - to.top));
    if (Math.abs(dy) < 1 || !(seen(from) || seen(to))) continue;
    el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: duration("emphasis"), easing });
  }
}

/**
 * A copy of `from` flies to `to` and is gone: where a pick went (2026-12-21). It says nothing the
 * page doesn't say already, so with less motion there's no flight, only the button's little nod.
 */
export function flyTo(from: Element, to: HTMLElement | null) {
  if (!to) return;
  const nod = () => { if (to.isConnected) play(to, "nod"); };
  if (reduced()) return nod();
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const copy = document.createElement("span");
  copy.className = "flying";
  copy.setAttribute("aria-hidden", "true");
  copy.appendChild(from.cloneNode(true));
  copy.style.left = `${a.left}px`;
  copy.style.top = `${a.top}px`;
  document.body.appendChild(copy);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  // Up a little and over, then down into the button: thrown, not dragged.
  const steps = Array.from({ length: 9 }, (_, i) => {
    const k = i / 8;
    return { transform: `translate(${dx * k}px, ${dy * k * k - 46 * k * (1 - k) * 4 * 0.6}px) scale(${1.25 - 0.55 * k})`, opacity: k > 0.9 ? 0.4 : 1 };
  });
  const flight = copy.animate(steps, { duration: duration("emphasis") * 1.2, easing: "cubic-bezier(0.4, 0.1, 0.6, 1)" });
  flight.onfinish = () => (copy.remove(), nod());
  flight.oncancel = () => copy.remove();
}
