/**
 * The windows on the page: a canvas each, drawn again as the time moves. Only the ones in sight are
 * drawn; on a phone that can't keep up while a finger drags, they go a little coarser until it rests.
 */
import { offsetAt, type City } from "../tz";
import { paintWindow, viewOf } from "./paint";

type Pane = { canvas: HTMLCanvasElement; city: City; w: number; h: number; seen: boolean };

export class Panes {
  private panes = new Map<HTMLCanvasElement, Pane>();
  private ms = Date.now();
  private coarse = false;
  private slow = 0;
  private last = 0;
  private sizes = new ResizeObserver((seen) => {
    for (const e of seen) {
      const p = this.panes.get(e.target as HTMLCanvasElement);
      if (!p) continue;
      [p.w, p.h] = [e.contentRect.width, e.contentRect.height];
      this.draw(p);
    }
  });
  private sight = new IntersectionObserver(
    (seen) => {
      for (const e of seen) {
        const p = this.panes.get(e.target as HTMLCanvasElement);
        if (!p) continue;
        const was = p.seen;
        p.seen = e.isIntersecting;
        if (p.seen && !was) this.draw(p);
      }
    },
    { rootMargin: "120px 0px" },
  );

  /** Take a window on; gives back how to let it go. */
  add(canvas: HTMLCanvasElement, city: City) {
    const box = canvas.getBoundingClientRect();
    const p: Pane = { canvas, city, w: box.width, h: box.height, seen: true };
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
    if (!p.w || !p.h) return;
    const k = Math.min(window.devicePixelRatio || 1, this.coarse ? 1.25 : 3);
    const [w, h] = [Math.round(p.w * k), Math.round(p.h * k)];
    if (p.canvas.width !== w) p.canvas.width = w;
    if (p.canvas.height !== h) p.canvas.height = h;
    const ctx = p.canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    ctx.setTransform(w / p.w, 0, 0, h / p.h, 0, 0);
    paintWindow(ctx, p.w, p.h, viewOf(p.city, this.ms, offsetAt(p.city.tz, this.ms)));
  }

  end() {
    this.sizes.disconnect();
    this.sight.disconnect();
    this.panes.clear();
  }
}
