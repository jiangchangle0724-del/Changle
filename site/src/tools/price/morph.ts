import { flushSync } from "react-dom";
import { tokenMs } from "../../ui/tokenTime";
import { JAR } from "./still";

/** What still moves from the last time, ended before the next. */
let end = () => {};

/** The page's body as it looks this moment, to go from in front of the next one. */
function lookOf(body: HTMLElement): HTMLElement {
  const copy = body.cloneNode(true) as HTMLElement;
  copy.classList.add("shop-was");
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  copy.style.top = `${body.offsetTop}px`;
  // (a copy's canvas is empty)
  const canvases = copy.querySelectorAll("canvas");
  body.querySelectorAll("canvas").forEach((c, i) => c.width && canvases[i].getContext("2d")?.drawImage(c, 0, 0));
  return copy;
}
/** Rows and walls that scroll: a copy starts at the beginning, so it is told where they were. */
const SCROLLS = ".book-wall, .pad-chips, .shop-tags";
const scrolled = (el: HTMLElement) => [...el.querySelectorAll(SCROLLS)].map((x) => [x.scrollLeft, x.scrollTop]);

/** A jar's box around its glass, in a small jar's picture (still.ts). */
function glass(img: Element) {
  const r = img.getBoundingClientRect();
  const k = r.height / JAR.h;
  return { x: r.left + r.width / 2, foot: r.bottom - 8 * k, w: 78 * k, h: 92 * k };
}

/**
 * From 记价本's shelf to one thing on it (`change` shows it), and back: its small jar grows into the big one, its
 * tag into the big tag, the keypad comes up, and what was there before goes from in front of all that. The page
 * itself has changed at once, so whoever is quicker needn't wait: the keys work from the first moment. Nothing
 * moves for someone who asks for less motion, or when the browser has just shown the way back by itself (Safari's
 * swipe).
 */
export function morph(way: "in" | "out", change: () => void) {
  end();
  const swiped = (window.event as (Event & { hasUAVisualTransition?: boolean }) | undefined)?.hasUAVisualTransition;
  const shop = document.querySelector<HTMLElement>(".shop");
  const was = shop?.querySelector<HTMLElement>(".shop-body");
  if (!shop || !was || swiped || matchMedia("(prefers-reduced-motion: reduce)").matches || typeof was.animate !== "function") return change();
  const part = (here: string, there: string, root: ParentNode = shop) => root.querySelector<HTMLElement>(way === "in" ? here : there);
  const jar = part("[data-here] .book-item img", ".jar-spot");
  const tag = part("[data-here] .book-tag", ".shop-item:first-child .shop-tag");
  if (!jar || !tag) return change();
  const small = way === "in" ? glass(jar) : null;
  const from = { jar: jar.getBoundingClientRect(), tag: tag.getBoundingClientRect() };
  const old = lookOf(was);
  const at = scrolled(was);
  const flying = [jar, tag].map((el) => el.cloneNode(true) as HTMLElement);

  flushSync(change);

  const now = shop.querySelector<HTMLElement>(".shop-body");
  const jar2 = part(".jar-spot", "[data-here] .book-item img", now ?? shop);
  const tag2 = part(".shop-item:first-child .shop-tag", "[data-here] .book-tag", now ?? shop);
  if (!now || !jar2 || !tag2) return;
  const style = getComputedStyle(shop);
  const easing = style.getPropertyValue("--ease-out").trim() || "ease-out";
  const [quick, slow] = [tokenMs("--dur-enter", shop), tokenMs("--dur-emphasis", shop)];
  const moves: Animation[] = [];
  const move = (el: Element, frames: PropertyIndexedKeyframes, duration = slow, ease = easing) => moves.push(el.animate(frames, { duration, easing: ease, fill: "backwards" }));
  const gone: HTMLElement[] = [old];
  shop.append(old);
  old.querySelectorAll(SCROLLS).forEach((x, i) => ([x.scrollLeft, x.scrollTop] = at[i]));
  const fade = old.animate({ opacity: [1, 1, 0], offset: [0, 0.2, 1] }, { duration: quick, fill: "forwards" });
  moves.push(fade);

  const to = tag2.getBoundingClientRect();
  if (way === "in") {
    const big = jar2.getBoundingClientRect();
    // the small jar takes the big one's shape on the way, and is gone when it is there
    const [img, label] = flying;
    for (const [el, r] of [[img, from.jar], [label, from.tag]] as const) {
      el.classList.add("shop-flies");
      Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      shop.append(el);
      gone.push(el);
    }
    img.style.transformOrigin = `50% ${((small!.foot - from.jar.top) / from.jar.height) * 100}%`;
    move(img, { transform: ["none", `translate(${big.left + big.width / 2 - small!.x}px, ${big.bottom - small!.foot}px) scale(${big.width / small!.w}, ${big.height / small!.h})`] });
    img.animate({ opacity: [1, 0] }, { duration: quick, fill: "forwards" });
    move(label, { transform: ["none", `translate(${to.left - from.tag.left}px, ${to.top - from.tag.top}px) scale(${to.width / from.tag.width})`] });
    label.animate({ opacity: [1, 0] }, { duration: quick, fill: "forwards" });
    old.querySelector("[data-here]")?.setAttribute("style", "visibility: hidden");
    move(tag2, { transform: [`translate(${from.tag.left - to.left}px, ${from.tag.top - to.top}px) scale(${from.tag.width / to.width})`, "none"], transformOrigin: ["0 0", "0 0"] });
    now.dataset.coming = "";
    const pad = now.querySelector(".shop-pad");
    if (pad && getComputedStyle(pad).translate === "none") move(pad, { translate: ["0 100%", "0 0"] });
  } else {
    // (they come from in front of the page that goes)
    const here = tag2.closest("li")!;
    here.dataset.coming = "";
    old.querySelector(".shop-item:first-child .shop-tag")?.setAttribute("style", "visibility: hidden");
    const g = glass(jar2);
    const r = jar2.getBoundingClientRect();
    move(jar2, { transform: [`translate(${from.jar.left + from.jar.width / 2 - g.x}px, ${from.jar.bottom - g.foot}px) scale(${from.jar.width / g.w}, ${from.jar.height / g.h})`, "none"], transformOrigin: [`50% ${((g.foot - r.top) / r.height) * 100}%`, `50% ${((g.foot - r.top) / r.height) * 100}%`] });
    move(tag2, { transform: [`translate(${from.tag.left - to.left}px, ${from.tag.top - to.top}px) scale(${from.tag.width / to.width})`, "none"], transformOrigin: ["0 0", "0 0"] });
    const pad = old.querySelector(".shop-pad");
    if (pad && getComputedStyle(pad).translate === "none") move(pad, { translate: ["0 0", "0 100%"] }, slow);
  }
  end = () => {
    end = () => {};
    for (const m of moves) m.cancel();
    for (const el of gone) el.remove();
    for (const el of shop.querySelectorAll("[data-coming]")) el.removeAttribute("data-coming");
  };
  const mine = end;
  void Promise.allSettled(moves.map((m) => m.finished)).then(() => end === mine && end());
}
