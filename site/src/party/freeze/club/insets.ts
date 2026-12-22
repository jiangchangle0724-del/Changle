/**
 * 木头人蹦迪 · how much of the club the page covers (Dec 21): the top bar and the controls below, or, on
 * a phone lying on its side, the controls on the right. Everyone stands in the part that's left free.
 */
export type Insets = { top: number; bottom: number; side: number; right: number };

/** What of the club's box (`el`) the page covers, in its own pixels (a TV's stage is scaled to fit); `free` is the part the floor may fill. */
export function insetsOf(el: HTMLElement, free: HTMLElement | null | undefined, wide: boolean): Insets {
  const w = el.clientWidth || window.innerWidth;
  const o = el.getBoundingClientRect();
  const k = o.width > 0 ? w / o.width : 1;
  const r = free?.getBoundingClientRect();
  const side = wide ? 60 : 12;
  if (!r) return wide ? { top: 150, bottom: 96, side, right: 0 } : { top: 64, bottom: 96, side, right: 0 };
  // (names hang under their feet; on a computer the page's column stands in the middle: as much covered on
  // either side is only a margin)
  const right = (o.right - r.right - (r.left - o.left)) * k;
  return { top: Math.max(0, (r.top - o.top) * k), bottom: Math.max(0, (o.bottom - r.bottom) * k) + (wide ? 34 : 20), side, right: !wide && right > w * 0.2 ? right : 0 };
}
