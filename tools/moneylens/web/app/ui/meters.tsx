// What a budget or a savings goal has come to, drawn the same way wherever it is shown: the home, the budgets page, the
// goals page. Every figure is also said in words beside its picture, so the pictures themselves are hidden from screen
// readers.
import { useLayoutEffect, useRef } from "preact/hooks";
import { daysBetween, type Day } from "../../../src/core/dates";
import { getLang } from "../first-words";
import { spaced } from "./common";
import { categoryClass } from "./category";

export { goalShare, percent } from "./shares";

// The production stylesheet can shorten 200ms to .2s. Both animation APIs take milliseconds.
export function milliseconds(css: CSSStyleDeclaration, token: "--dur-enter" | "--dur-emphasis" | "--dur-exit"): number {
  const value = css.getPropertyValue(token).trim();
  return parseFloat(value) * (value.endsWith("ms") ? 1 : 1000);
}

/** Animate only the ink. The budget's overrun starts at its own notch, just as the colour settles. */
function reveal(target: Element, order: number) {
  target.setAttribute("data-grow", "done");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !target.animate) return;
  const css = getComputedStyle(target);
  const delay = Math.min(order, 6) * milliseconds(css, "--dur-enter") / 5;
  const settle = delay + milliseconds(css, "--dur-exit");
  const timing: KeyframeAnimationOptions = { id: "meter-growth", duration: milliseconds(css, "--dur-emphasis"), easing: css.getPropertyValue("--ease-out").trim(), fill: "backwards" };
  const warning = target.closest(".budget-over, .ring-over");
  for (const ink of target.querySelectorAll(".spend-fill, .budget-bar rect, .ring-fill")) {
    const dash = ink.getAttribute("stroke-dasharray");
    if (dash) ink.animate({ strokeDasharray: ["0 100", dash] }, { ...timing, delay });
    else ink.animate({ transform: ["scaleX(0)", "scaleX(1)"] }, { ...timing, delay: ink.matches(".budget-past") ? settle : delay });
    if (warning && !ink.matches(".budget-past")) {
      const colour = [dash ? css.getPropertyValue("--cobalt").trim() : css.color, css.getPropertyValue("--color-danger").trim()];
      ink.animate(dash ? { stroke: colour } : { fill: colour }, { ...timing, delay: settle, duration: milliseconds(css, "--dur-enter") });
    }
  }
}

// One observer so that a group that comes into view together fills from the top down. Start each new batch
// immediately, even if the person has skipped a long way down the list. Keep the track and its tick marks still.
let observer: IntersectionObserver | undefined;
function grow(items: Element[]) {
  if (!items.length || typeof IntersectionObserver !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!observer) {
    // CSS follows changes to reduced motion automatically. A running or
    // staggered Web Animation needs cancelling to uncover its final value.
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", ({ matches }) => {
      if (matches) for (const animation of document.getAnimations()) {
        if (animation.id === "meter-growth") animation.cancel();
      }
    });
    // The phone's fixed tabs can cover a whole row. Wait until the bar clears them.
    const bottom = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0;
    observer = new IntersectionObserver((entries, watch) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      visible.forEach(({ target }, i) => {
        watch.unobserve(target);
        reveal(target, i);
      });
    }, { rootMargin: `0px 0px ${-bottom}px` });
  }
  for (const item of items) {
    if (item.getAttribute("data-grow") === "done") continue;
    item.setAttribute("data-grow", "waiting");
    observer.observe(item);
  }
  return () => {
    for (const item of items) {
      observer?.unobserve(item);
      if (item.getAttribute("data-grow") === "waiting") item.removeAttribute("data-grow");
    }
  };
}

export function useMeter<T extends Element>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    if (ref.current) return grow([ref.current]);
  }, []);
  return ref;
}

/** Spend owns the category bars. Include new rows when the home receives a changed ledger. */
export function useSpendBars(home: { current: Element | null }) {
  useLayoutEffect(() => {
    if (home.current) return grow([...home.current.querySelectorAll(".spend-bar")]);
  });
}

/** Days nearer than this need no year: "January 3" said on December 21 can only be the next one. */
const NEAR_DAYS = 120;

/** A day as the person's language writes it, with its year only when it is neither this year's nor near. */
export function dayText(day: Day, today: Day): string {
  const [y, m, d] = [Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10))];
  const year = day.slice(0, 4) !== today.slice(0, 4) && Math.abs(daysBetween(today, day)) > NEAR_DAYS;
  if (getLang() === "zh") return spaced(`${year ? `${y}年` : ""}${m}月${d}日`);
  return new Intl.DateTimeFormat("en-CA", { ...(year ? { year: "numeric" } : {}), month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d))).replace(" ", "\u00a0");
}

/**
 * The ring's radius in a box of 48: wide enough inside for its share in figures ("123%"), which are drawn in the box's
 * own measure (12 of 48) and so grow with the ring, and the ring with the person's letters. The filled circle is measured as 100 long (`pathLength`), so a share is its own dash.
 */
export const R = 19;

/** A ring round a sign: how much of a whole, in the category's own ink until the budget is passed. */
export function Dial({ share, tone, category, sign }: { share: number; tone: string; category?: string; sign: string }) {
  const filled = Math.max(0, Math.min(100, share));
  return (
    <svg class={`ring dial dial-${tone}${category === undefined ? "" : ` ${categoryClass(category)}`}`} ref={useMeter<SVGSVGElement>()} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <circle class="ring-track" cx={24} cy={24} r={R} />
      {filled > 0 && <circle class="ring-fill" cx={24} cy={24} r={R} pathLength={100} stroke-dasharray={`${filled} ${100 - filled}`} stroke-dashoffset={25} />}
      <path class="dial-sign" d={sign} transform="translate(15 15) scale(0.75)" />
    </svg>
  );
}
