// A sheet: rises over the page, follows the finger down, goes where it's thrown, and can be caught on
// the way. It's a <dialog>, so the page behind is out of reach and Esc closes it; the phone's back
// button does too (each open sheet is a step in the browser's history).
import { X } from "../view/icons";
import { rubber, spring, still, thrown, Trail, type Spring } from "./spring";

export interface SheetOptions {
  id: string;
  html: string;
  close: string;
  /** As tall as the screen, whatever is in it. */
  full?: boolean;
  /** The whole screen, with nothing to drag: the map. */
  cover?: boolean;
  /** The address while it's open. */
  url?: string;
  /** The picture it was opened from: it flies to the sheet's own. */
  from?: HTMLElement | null;
  onClose?: () => void;
}

const stack: Sheet[] = [];
/** Steps back in the history that are this file's own doing, still on their way; and who waits for them. */
let skip = 0;
const waiting: (() => void)[] = [];
/** Once the address is the page's again: after a sheet was closed, the browser takes a moment to step back. */
export const settled = (then: () => void) => void (skip ? waiting.push(then) : then());

export class Sheet {
  readonly el: HTMLDialogElement;
  readonly panel: HTMLElement;
  readonly body: HTMLElement;
  private scrim: HTMLElement;
  private y = 0;
  private tall = 1;
  private move: Spring | null = null;
  private closing = false;
  private pushed = false;
  private opener: Element | null = document.activeElement;
  onClose?: () => void;

  constructor(el: HTMLDialogElement) {
    this.el = el;
    this.panel = el.querySelector(".panel")!;
    this.body = el.querySelector(".panel-in")!;
    this.scrim = el.querySelector(".scrim")!;
    el.addEventListener("cancel", (e) => {
      e.preventDefault();
      this.close();
    });
    el.addEventListener("click", (e) => {
      const t = (e.target as Element).closest?.("[data-close]");
      if (t && el.contains(t)) {
        e.preventDefault();
        this.close();
      }
    });
    if (!el.classList.contains("mapsheet")) this.drag();
  }

  /** A new sheet, rising. */
  static open(o: SheetOptions): Sheet {
    const el = document.createElement("dialog");
    el.className = `sheet${o.cover ? " mapsheet" : ""}`;
    el.id = o.id;
    el.innerHTML = `<div class="scrim" data-close></div><div class="panel${o.full ? " full" : ""}">${o.cover ? "" : '<span class="grab"></span>'}<button type="button" class="x" data-close aria-label="${o.close}">${X}</button><div class="panel-in">${o.html}</div></div>`;
    document.body.append(el);
    const s = new Sheet(el);
    s.onClose = o.onClose;
    el.showModal();
    // the first button would be ringed as if it had been tabbed to
    s.panel.tabIndex = -1;
    s.panel.focus({ preventScroll: true });
    s.panel.style.outline = "none";
    s.tall = s.panel.offsetHeight || innerHeight;
    if (o.from) s.fly(o.from);
    s.place(s.tall);
    s.move = spring({ from: s.tall, to: 0, response: o.full || o.cover ? 0.42 : 0.38, step: (y) => s.place(y) });
    if (still()) s.panel.animate({ opacity: [0, 1] }, 160);
    history.pushState({ ...(history.state ?? {}), sheets: stack.length + 1 }, "", o.url ?? location.href);
    s.pushed = true;
    stack.push(s);
    return s;
  }

  /** One that came open with the page (an event's address, a search): the same from here on. */
  static adopt(el: HTMLDialogElement): Sheet {
    el.removeAttribute("open");
    const s = new Sheet(el);
    el.showModal();
    s.panel.tabIndex = -1;
    s.panel.focus({ preventScroll: true });
    s.panel.style.outline = "none";
    s.tall = s.panel.offsetHeight || innerHeight;
    s.place(0);
    stack.push(s);
    return s;
  }

  static get top(): Sheet | undefined {
    return stack[stack.length - 1];
  }

  private place(y: number) {
    this.y = y;
    this.panel.style.transform = y ? `translate3d(0,${y.toFixed(1)}px,0)` : "none";
    this.scrim.style.opacity = String(Math.min(1, Math.max(0, 1 - y / this.tall)));
  }

  /** Down and away; `back`: the browser has already gone back. */
  close(v = 0, back = false) {
    if (this.closing) return;
    this.closing = true;
    const at = stack.indexOf(this);
    if (at >= 0) stack.splice(at, 1);
    if (!back) {
      if (this.pushed) {
        skip++;
        history.back();
      } else {
        const a = this.el.querySelector<HTMLAnchorElement>("a[data-close]");
        history.replaceState({}, "", a?.getAttribute("href") || "/go/");
      }
    }
    this.onClose?.();
    const from = this.y;
    this.move?.stop();
    this.tall = this.panel.offsetHeight || this.tall;
    const end = () => {
      if (this.el.open) this.el.close();
      this.el.remove();
      if (this.opener instanceof HTMLElement && this.opener.isConnected) this.opener.focus({ preventScroll: true });
    };
    this.move = spring({ from, to: this.tall + 30, v, response: 0.3, near: 6, step: (y) => this.place(y), done: end });
  }

  private drag() {
    const trail = new Trail();
    let y0 = 0;
    let x0 = 0;
    let at = 0;
    let on = false;
    let ours: boolean | null = null;
    const p = this.panel;
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      y0 = t.clientY;
      x0 = t.clientX;
      on = true;
      ours = null;
      trail.clear();
      // caught on its way: it stops under the finger
      if (this.move?.on && !this.closing) {
        at = this.move.stop().x;
        ours = true;
      } else at = this.y;
    };
    const go = (e: TouchEvent) => {
      if (!on || this.closing) return;
      const t = e.touches[0];
      const dy = t.clientY - y0;
      if (ours === null) {
        if (Math.abs(dy) < 6 && Math.abs(t.clientX - x0) < 6) return;
        // sideways is for what's in it; down is the sheet's when what's in it is at its top
        const inner = (e.target as Element).closest?.(".panel-in") as HTMLElement | null;
        const top = !inner || inner.scrollTop <= 0;
        const scrolls = !!inner && inner.scrollHeight > inner.clientHeight + 1;
        ours = Math.abs(dy) > Math.abs(t.clientX - x0) && ((dy > 0 && top) || !scrolls);
        if (!ours) return;
        y0 = t.clientY;
      }
      if (!ours) return;
      if (e.cancelable) e.preventDefault();
      trail.add(t.clientY, e.timeStamp);
      const y = at + t.clientY - y0;
      this.place(y < 0 ? rubber(y, 260) : y);
    };
    const end = (e: TouchEvent) => {
      if (!on) return;
      on = false;
      if (!ours || this.closing) return;
      const v = trail.speed(e.timeStamp);
      if (v > 550 || this.y + thrown(v) > this.tall * 0.42) return this.close(v);
      this.move = spring({ from: this.y, to: 0, v, response: 0.32, damping: Math.abs(v) > 200 ? 0.86 : 1, step: (y) => this.place(y) });
    };
    p.addEventListener("touchstart", start, { passive: true });
    p.addEventListener("touchmove", go, { passive: false });
    p.addEventListener("touchend", end);
    p.addEventListener("touchcancel", end);
    this.scrim.addEventListener("touchmove", (e) => e.cancelable && e.preventDefault(), { passive: false });
    // a mouse can take it by the handle
    p.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.clientY - p.getBoundingClientRect().top > 26 || (e.target as Element).closest("a,button,input")) return;
      const from = e.clientY - this.y;
      p.setPointerCapture(e.pointerId);
      const m = (ev: PointerEvent) => {
        trail.add(ev.clientY, ev.timeStamp);
        this.place(Math.max(-20, ev.clientY - from));
      };
      const u = (ev: PointerEvent) => {
        p.removeEventListener("pointermove", m);
        const v = trail.speed(ev.timeStamp);
        if (v > 550 || this.y > this.tall * 0.4) this.close(v);
        else this.move = spring({ from: this.y, to: 0, v, step: (y) => this.place(y) });
      };
      p.addEventListener("pointermove", m);
      p.addEventListener("pointerup", u, { once: true });
    });
  }

  /** The picture tapped goes to its place in the sheet. */
  private fly(from: HTMLElement) {
    const src = from.querySelector("img") ?? (from as HTMLImageElement);
    const to = this.el.querySelector<HTMLImageElement>(".hero-i");
    const a = src.getBoundingClientRect();
    if (still() || !to || !(src instanceof HTMLImageElement) || !src.naturalWidth || a.width < 20) return;
    const box = to.getBoundingClientRect();
    const k = Math.min(box.width / src.naturalWidth, box.height / src.naturalHeight);
    const w = src.naturalWidth * k;
    const h = src.naturalHeight * k;
    const ghost = src.cloneNode() as HTMLImageElement;
    ghost.className = "";
    ghost.removeAttribute("loading");
    ghost.style.cssText = `position:fixed;z-index:9;margin:0;object-fit:cover;pointer-events:none;left:0;top:0`;
    this.el.append(ghost);
    to.style.opacity = "0";
    const frame = (l: number, t: number, ww: number, hh: number, r: string) => ({ left: `${l}px`, top: `${t}px`, width: `${ww}px`, height: `${hh}px`, borderRadius: r });
    ghost
      .animate([frame(a.left, a.top, a.width, a.height, "14px"), frame(box.left + (box.width - w) / 2, box.top + (box.height - h) / 2, w, h, w >= box.width - 1 ? "28px 28px 0 0" : "0px")], { duration: 380, easing: "cubic-bezier(.2,.9,.25,1)", fill: "forwards" })
      .finished.catch(() => undefined)
      .then(() => {
        to.style.opacity = "";
        ghost.remove();
      });
  }
}

addEventListener("popstate", () => {
  if (skip) {
    if (!--skip) for (const then of waiting.splice(0)) then();
    return;
  }
  const n = (history.state as { sheets?: number } | null)?.sheets ?? 0;
  while (stack.length > n) stack[stack.length - 1].close(0, true);
});
