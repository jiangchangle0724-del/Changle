// A round is played sideways, and many phones never turn their page: locked upright, as a lot of people keep theirs,
// or in WeChat, whose pages don't turn until its settings say they may. A screen asking to turn the phone led nowhere
// on those. So the picture turns itself (2026-12-23, as 抓紧了 does): `is-turned` on the page lays the round on its
// side, a quarter clockwise, and whoever plays turns the phone in their hand. A phone that turns its page by itself
// needs none of it, and goes on as before.
//
// What a finger or an element's box says is in the page's terms. The round's own (which way the stick is pushed,
// how far something is from its edge) are the picture's: ask here.

export interface At {
  x: number;
  y: number;
}
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

const TURNED = "is-turned";
const root = () => (typeof document === "undefined" ? null : document.documentElement);

/** Is the round's picture turned in the page now? */
export const turned = (): boolean => !!root()?.classList.contains(TURNED);
export const turnPicture = (on: boolean): void => void root()?.classList.toggle(TURNED, on);

/** A point on the glass, in the picture: its top left corner is the page's top right one. */
export const inPicture = (x: number, y: number): At => (turned() ? { x: y, y: window.innerWidth - x } : { x, y });

/** An element's box, in the picture. */
export function boxOf(el: Element): Box {
  const box = el.getBoundingClientRect();
  if (!turned()) return box;
  const across = window.innerWidth;
  return { left: box.top, right: box.bottom, top: across - box.right, bottom: across - box.left, width: box.height, height: box.width };
}

/** The picture is wider than it's high (a round's always is, on a phone). */
export const wide = (): boolean => turned() || window.innerWidth > window.innerHeight;
