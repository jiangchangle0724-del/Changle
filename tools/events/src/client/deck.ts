// The deck of tickets, tied to the stage: swiping the tickets turns the city to their hour, turning
// the city brings the tickets along. The swipe is the browser's own scrolling, so it feels like every
// other one on the phone; only while the stage is what's being turned is it moved from here.
import { clamp, FROM, onTable, TO } from "../view/sky";

export interface Stop {
  /** Its hour as the table has it, its day in the view, where it rests (px), its element. */
  h: number;
  day: number;
  x: number;
  el: HTMLElement;
  /** How large it's drawn now. */
  k?: number;
}

/** A day on the table, end to end, in hours. */
export const LONG = TO - FROM + 0.4;

export class Deck {
  readonly ol: HTMLElement;
  private box: HTMLElement;
  stops: Stop[] = [];
  /** The ticket in the middle. */
  at = 0;
  private led = false;
  private raf = 0;
  private idle = 0;
  private days: string[] = [];
  private wide = 332;
  /** The hour shown before the first ticket is swiped away: the clock's own, today. */
  from: number | null = null;
  constructor(
    el: HTMLElement,
    private hooks: { onMove: (s: number) => void; onRest: (i: number) => void; onPass: (i: number) => void; onTouch: () => void },
  ) {
    this.box = el;
    this.ol = el.querySelector("ol")!;
    this.ol.addEventListener("scroll", () => {
      if (this.raf) return;
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        this.lean();
        if (!this.led) this.hooks.onMove(this.spanAt(this.ol.scrollLeft));
      });
      clearTimeout(this.idle);
      this.idle = window.setTimeout(() => this.rested(), 110);
    }, { passive: true });
    this.ol.addEventListener("pointerdown", () => this.hooks.onTouch(), { passive: true });
    new ResizeObserver(() => this.measure()).observe(this.ol);
  }

  measure() {
    const half = this.ol.clientWidth / 2;
    this.wide = ((this.ol.firstElementChild as HTMLElement | null)?.offsetWidth ?? 320) + 12;
    this.days = [];
    this.stops = [...this.ol.children].map((c) => {
      const el = c as HTMLElement;
      const day = el.dataset.day ?? "";
      if (this.days[this.days.length - 1] !== day) this.days.push(day);
      return { h: onTable(+(el.dataset.h ?? 12)), day: this.days.length - 1, x: el.offsetLeft + el.offsetWidth / 2 - half, el };
    });
    this.lean();
  }

  /** Hours along the whole view, its days end to end: a ticket's place on it. */
  span(i: number): number {
    const s = this.stops[i];
    if (!s) return 0;
    if (i === 0 && this.from !== null && s.day === 0) return Math.min(this.from, s.h) - FROM;
    return s.day * LONG + s.h - FROM;
  }
  private spanAt(x: number): number {
    const s = this.stops;
    if (!s.length) return 0;
    let i = 0;
    while (i < s.length - 1 && s[i + 1].x <= x) i++;
    if (x <= s[0].x || i === s.length - 1) return this.span(i);
    const k = clamp((x - s[i].x) / (s[i + 1].x - s[i].x), 0, 1);
    return this.span(i) + (this.span(i + 1) - this.span(i)) * k;
  }

  /** The tickets go where the stage is turned to. */
  follow(span: number) {
    const s = this.stops;
    if (!s.length) return;
    this.lead(true);
    let i = 0;
    while (i < s.length - 1 && this.span(i + 1) <= span) i++;
    const a = this.span(i);
    const b = i < s.length - 1 ? this.span(i + 1) : a;
    const k = b > a ? clamp((span - a) / (b - a), 0, 1) : 0;
    this.ol.scrollLeft = i < s.length - 1 ? s[i].x + (s[i + 1].x - s[i].x) * k : s[i].x;
  }
  /** While something else moves it, it doesn't snap. */
  lead(on: boolean) {
    if (this.led === on) return;
    this.led = on;
    this.box.classList.toggle("loose", on);
  }
  /** The ticket nearest a place on the view's hours. */
  nearest(span: number): number {
    let best = 0;
    this.stops.forEach((_, i) => {
      if (Math.abs(this.span(i) - span) < Math.abs(this.span(best) - span) - 1e-6) best = i;
    });
    return best;
  }
  go(i: number, smooth = false) {
    const s = this.stops[i];
    if (s) this.ol.scrollTo({ left: s.x, behavior: smooth ? "smooth" : "auto" });
  }

  /** The one in the middle stands a little forward of its neighbours. */
  private lean() {
    const x = this.ol.scrollLeft;
    const w = this.stops[0] ? this.wide : 1;
    let near = 0;
    let least = Infinity;
    this.stops.forEach((s, i) => {
      const off = Math.abs(s.x - x);
      if (off < least) (least = off), (near = i);
      const k = Math.round((1 - Math.min(1, off / w) * 0.05) * 1000) / 1000;
      if (k === s.k) return;
      s.k = k;
      s.el.style.scale = k === 1 ? "" : String(k);
    });
    if (near === this.at) return;
    this.at = near;
    this.hooks.onPass(near);
  }
  private rested() {
    if (this.led) return;
    this.hooks.onRest(this.at);
  }
}
