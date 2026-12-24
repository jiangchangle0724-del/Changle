// Two motions that carry a picture from one place to another, on copies over the page: the page
// itself has changed already, so nothing waits on them. Only where motion is welcome.
//
// What's added to the cart flies there: a small round copy of its picture (or an ink dot) leaves the
// button that added it, rises a little and drops along an arc into the cart bar, or into 购物车 among the
// app's places where there's no bar (home, T130), which gives a small bump. An item's picture opened grows from its row into its place in the details sheet.
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A token of the page's own (a duration, an easing), read from the stylesheet. */
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** A duration token in ms (the built stylesheet writes 400ms as .4s). */
const ms = (name: string) => {
  const value = token(name);
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return 300;
  return value.endsWith("ms") ? n : n * 1000;
};

/** Where the cart is on this page: its bar, else 购物车 among the app's places (along the bottom, or in the header on a computer: the one that's drawn). */
const cartHere = () => document.querySelector<HTMLElement>(".dock-cart") ?? [...document.querySelectorAll<HTMLElement>("[data-cart]")].find((el) => el.offsetParent !== null);

export function flyToCart(from: Element, picture: string | null): void {
  if (reduced() || typeof Element.prototype.animate !== "function") return;
  const start = from.getBoundingClientRect();
  // (the bar may only now be appearing: look for it once the page has drawn it)
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const bar = cartHere();
      if (!bar) return;
      const small = bar.hasAttribute("data-cart");
      const end = bar.getBoundingClientRect();
      const size = 44;
      const x0 = start.left + start.width / 2 - size / 2;
      const y0 = start.top + start.height / 2 - size / 2;
      const x1 = small ? end.left + end.width / 2 - size / 2 : end.left + size / 2;
      const y1 = end.top + end.height / 2 - size / 2;
      // two boxes: one goes sideways evenly, the other up a little then down, quickening: an arc
      const across = document.createElement("div");
      across.className = "fly";
      const drop = document.createElement("div");
      drop.className = "fly-dot";
      if (picture) {
        drop.className = "fly-dot fly-pic";
        drop.style.backgroundImage = `url("${picture}")`;
      }
      across.append(drop);
      document.body.append(across);
      const time = ms("--dur-emphasis") * 1.5;
      across.animate([{ transform: `translateX(${x0}px)` }, { transform: `translateX(${x1}px)` }], { duration: time, easing: "cubic-bezier(0.3, 0, 0.7, 1)", fill: "forwards" });
      const flight = drop.animate(
        [
          { transform: `translateY(${y0}px) scale(1)`, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
          { transform: `translateY(${Math.min(y0, y1) - 56}px) scale(0.85)`, offset: 0.32, easing: "cubic-bezier(0.55, 0, 0.85, 0.35)" },
          { transform: `translateY(${y1}px) scale(0.4)`, opacity: 0.6 },
        ],
        { duration: time, fill: "forwards" },
      );
      void flight.finished.then(() => {
        across.remove();
        bar.animate([{ transform: "scale(1)" }, { transform: `scale(${small ? 1.3 : 1.08})` }, { transform: "scale(1)" }], { duration: ms("--dur-emphasis"), easing: token("--ease-pop") || "ease-out" });
      });
    }),
  );
}

/**
 * What was just tapped stays in sight: where the cart bar that comes up would lie over it, the page
 * moves up by as much. `from` is asked for its place now, before the page draws over it.
 */
export function clearOfDock(from: Element): void {
  const { bottom } = from.getBoundingClientRect();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const bar = document.querySelector<HTMLElement>(".dock");
      if (!bar) return;
      // (where it will stand: it may still be on its way up)
      const over = bottom + 12 - (bar.offsetParent === null ? innerHeight - bar.offsetHeight - 12 : bar.getBoundingClientRect().top);
      if (over > 0) scrollBy({ top: over, behavior: reduced() ? "auto" : "smooth" });
    }),
  );
}

/**
 * A picture grows from where it was tapped (`from`) into `target`, its place in a sheet that has just
 * opened: a copy of it (the small picture, `picture`) flies there over everything while the place is
 * held empty, then hands over and fades.
 */
export function growInto(target: HTMLElement, from: DOMRect, picture: string): void {
  if (reduced() || typeof target.animate !== "function") return;
  const end = target.getBoundingClientRect();
  if (!end.width || !end.height) return;
  const copy = document.createElement("div");
  copy.className = "grow-copy";
  copy.style.backgroundImage = `url("${picture}")`;
  document.body.append(copy);
  target.style.visibility = "hidden";
  const box = (rect: DOMRect, round: string) => ({ left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, borderRadius: round });
  const growing = copy.animate([box(from, token("--r-panel")), box(end, "0px")], { duration: ms("--dur-emphasis"), easing: token("--ease-out") || "ease-out", fill: "forwards" });
  const landed = () => {
    target.style.visibility = "";
    void copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms("--dur-exit"), fill: "forwards" }).finished.finally(() => copy.remove());
  };
  void growing.finished.then(landed, landed);
}

