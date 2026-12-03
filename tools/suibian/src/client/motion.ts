/** Small, disposable moves. The server's state and the voting rules never depend on motion. */
export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function duration(token: "enter" | "exit" | "emphasis"): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--dur-${token}`).trim();
  return parseFloat(value) * (value.endsWith("ms") ? 1 : 1000);
}

let tapper: HTMLLabelElement | null = null;

/**
 * iPhones have no vibrate(); since iOS 18, flipping a switch (<input type=checkbox switch>) taps
 * the Taptic Engine, so a hidden one is flipped (Steve, 2026-12-02: feel like an Apple app).
 * Elsewhere it does nothing, and nothing depends on it.
 */
function tapIphone() {
  if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
  if (!tapper) {
    tapper = document.createElement("label");
    tapper.setAttribute("aria-hidden", "true");
    tapper.className = "tapper";
    const flip = document.createElement("input");
    flip.type = "checkbox";
    flip.setAttribute("switch", "");
    flip.tabIndex = -1;
    tapper.appendChild(flip);
    document.body.appendChild(tapper);
  }
  const active = document.activeElement as HTMLElement | null;
  tapper.click();
  if (document.activeElement !== active) active?.focus?.({ preventScroll: true });
}

export function buzz(pattern: number | number[]) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
    else tapIphone();
  } catch { /* Unsupported or blocked by the phone. */ }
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

/** Only the first six blocks travel; subsequent arrivals are quiet fades. */
export function enter(el: HTMLElement, index: number, first = true) {
  el.style.setProperty("--enter-order", String(first && index < 6 ? index : 0));
  return play(el, first && index < 6 ? "rise" : "fade");
}

export function moodTap(el: HTMLButtonElement, next: "like" | "ban" | "none") {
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
