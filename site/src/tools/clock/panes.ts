/**
 * The windows on the page: a canvas each, drawn again as the time moves. Only the ones in sight are
 * drawn; on a phone that can't keep up while a finger drags, they go a little coarser until it rests.
 */
import type { Fall, Sky } from "../../shared/sky";
import { offsetAt, type City } from "../tz";
import { dress } from "./fall";
import { paintWindow, viewOf } from "./paint";

type Pane = { canvas: HTMLCanvasElement; /** what comes down over it, a layer of its own */ air: HTMLElement | null; fall: Fall; city: City; w: number; h: number; seen: boolean; /** there are fireworks over it */ lit: boolean; /** it has another size since it was drawn */ stale: boolean };
/** thirty pictures a second are plenty for fireworks */
const BEAT = 1000 / 31;

export class Panes {
  private panes = new Map<HTMLCanvasElement, Pane>();
  private ms = Date.now();
  private skies: Record<string, Sky> = {};
  private coarse = false;
  private slow = 0;
  private last = 0;
  /** the fireworks' own loop, while there are any in sight */
  private party = 0;
  private burst = 0;
  /** how often they came late; past a few, those windows are drawn coarser too */
  private late = 0;
  private sizes = new ResizeObserver((seen) => {
    for (const e of seen) {
      const p = this.panes.get(e.target as HTMLCanvasElement);
      if (!p) continue;
      const [w, h] = [e.contentRect.width, e.contentRect.height];
      if (w === p.w && h === p.h) continue;
      [p.w, p.h, p.stale] = [w, h, true];
      // (with the next frame, and only if the time's own movement hasn't drawn it by then)
      this.fit ||= requestAnimationFrame(() => {
        this.fit = 0;
        for (const q of this.panes.values()) if (q.stale) this.draw(q);
      });
    }
  });
  private fit = 0;
  private sight = new IntersectionObserver(
    (seen) => {
      for (const e of seen) {
        const p = this.panes.get(e.target as HTMLCanvasElement);
        if (!p) continue;
        const was = p.seen;
        p.seen = e.isIntersecting;
        if (p.air) p.air.hidden = !p.seen;
        if (p.seen && !was) this.draw(p);
      }
    },
    { rootMargin: "120px 0px" },
  );

  /** `calm`: nothing moves by itself (the phone asks for less motion) */
  constructor(private calm: () => boolean) {}

  /** Take a window on; gives back how to let it go. */
  add(canvas: HTMLCanvasElement, air: HTMLElement | null, city: City) {
    const box = canvas.getBoundingClientRect();
    const p: Pane = { canvas, air, fall: "", city, w: box.width, h: box.height, seen: true, lit: false, stale: false };
    this.panes.set(canvas, p);
    this.sizes.observe(canvas);
    this.sight.observe(canvas);
    this.draw(p);
    return () => {
      this.panes.delete(canvas);
      this.sizes.unobserve(canvas);
      this.sight.unobserve(canvas);
    };
  }

  /** The forecasts have come, or changed. */
  weather(skies: Record<string, Sky>) {
    this.skies = skies;
    for (const p of this.panes.values()) this.draw(p);
  }

  paint(ms: number, moving = false) {
    this.ms = ms;
    if (moving) {
      const t = performance.now();
      const gap = t - this.last;
      this.last = t;
      // eight frames in a row or so that took too long
      if (gap < 200) this.slow = Math.max(0, this.slow + (gap > 26 ? 1 : -0.5));
      if (this.slow > 8) this.coarse = true;
    } else {
      this.coarse = false;
      this.slow = 0;
    }
    for (const p of this.panes.values()) if (p.seen) this.draw(p);
  }

  private draw(p: Pane) {
    p.stale = false;
    if (!p.w || !p.h) return;
    const k = Math.min(window.devicePixelRatio || 1, this.coarse ? 1.25 : p.lit && this.late > 5 ? 1.5 : 3);
    const [w, h] = [Math.round(p.w * k), Math.round(p.h * k)];
    if (p.canvas.width !== w) p.canvas.width = w;
    if (p.canvas.height !== h) p.canvas.height = h;
    const ctx = p.canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    ctx.setTransform(w / p.w, 0, 0, h / p.h, 0, 0);
    const view = viewOf(p.city, this.ms, offsetAt(p.city.tz, this.ms), this.skies[p.city.id]);
    const fall = view.weather && view.weather.sure > 0.5 ? view.weather.fall : "";
    if (p.air && fall !== p.fall) dress(p.air, (p.fall = fall));
    p.lit = !!view.feast;
    if (!p.lit || this.calm()) return paintWindow(ctx, p.w, p.h, view);
    paintWindow(ctx, p.w, p.h, view, { beat: performance.now() / 1000 });
    this.party ||= requestAnimationFrame(this.revel);
  }

  /** Fireworks go on by themselves, by the real clock, however fast or slowly the time on show moves. */
  private revel = (t: number) => {
    this.party = 0;
    const lit = [...this.panes.values()].filter((p) => p.seen && p.lit);
    if (!lit.length) return;
    // (a finger dragging draws every frame as it is)
    if (t - this.burst >= BEAT && performance.now() - this.last > 40) {
      const gap = t - this.burst;
      if (gap < 400) this.late = gap > 60 ? this.late + 1 : this.late > 5 ? this.late : Math.max(0, this.late - 0.5);
      this.burst = t;
      for (const p of lit) this.draw(p);
    }
    this.party ||= requestAnimationFrame(this.revel);
  };

  end() {
    cancelAnimationFrame(this.party);
    cancelAnimationFrame(this.fit);
    this.sizes.disconnect();
    this.sight.disconnect();
    this.panes.clear();
  }
}
