// The stage: Vancouver on the lazy Susan. Turning the table turns the day. It shows any hour from
// 07:00 to 01:48 out of 48 pictures (src/view/sky.ts): small ones while it moves, two at a time mixed
// by how far between them it is, and the large one of the picture it rests on. The sky, the sun, the
// clouds, the rain and 骰子团子's walk are drawn here, from the same hour.
import { ART, ASPECT, clamp, cityAt, dullness, frameAt, FRAMES, FROM, HOUR, hourOfFrame, isNight, lightWords, moonAt, onTable, project, skyAt, spotOf, STEP, sunAt, TO } from "../view/sky";
import { rubber, spring, still, thrown, tick, Trail, type Spring } from "./spring";

const $ = <T extends HTMLElement>(html: string) => {
  const t = document.createElement("template");
  t.innerHTML = html;
  return t.content.firstElementChild as T;
};

/** The city's pictures as they're needed: the small ones all fetched while nothing else is going on, only those near by kept unpacked. */
class Film {
  private blobs = new Map<number, Blob>();
  private asked = new Set<number>();
  private ready = new Map<number, ImageBitmap>();
  private opening = new Set<number>();
  constructor(private onReady: () => void) {}

  /** Fetches a picture (once). */
  async fetch(i: number): Promise<void> {
    if (this.asked.has(i)) return;
    this.asked.add(i);
    try {
      const res = await fetch(cityAt(i, "m"));
      if (!res.ok) throw new Error(String(res.status));
      this.blobs.set(i, await res.blob());
    } catch {
      // no network, say: asked for again a while later, not on every step
      setTimeout(() => this.asked.delete(i), 8000);
    }
  }

  /** All of them, a few at a time: every eighth first, so the whole day can be turned through early. */
  async fill(from: number, thrifty: boolean) {
    const order: number[] = [from, from - 1, from + 1];
    for (const gap of thrifty ? [6] : [8, 4, 2, 1]) for (let i = 0; i < FRAMES; i += gap) order.push(i);
    const queue = [...new Set(order)].filter((i) => i >= 0 && i < FRAMES);
    const next = async (): Promise<void> => {
      const i = queue.shift();
      if (i === undefined) return;
      await this.fetch(i);
      if (Math.abs(i - from) < 3) this.open(i);
      return next();
    };
    await Promise.all([next(), next(), next(), next()]);
    this.filled = true;
  }
  private filled = false;

  private async open(i: number) {
    const blob = this.blobs.get(i);
    if (!blob || this.ready.has(i) || this.opening.has(i)) return;
    this.opening.add(i);
    try {
      this.ready.set(i, await createImageBitmap(blob));
      this.onReady();
    } catch {
      // a picture that can't be read: its neighbours stand in
    }
    this.opening.delete(i);
  }

  /** Unpacks those round an hour (further ahead the way it's turning), and lets go of the rest. On a slow connection, fetches those it's about to need. */
  near(i: number, way: number) {
    const on = way < 0 ? -1 : 1;
    for (let d = 0; d < 7; d++) {
      const ahead = clamp(i + d * on, 0, FRAMES - 1);
      if (this.filled && d < 4 && !this.asked.has(ahead)) void this.fetch(ahead).then(() => this.open(ahead));
      this.open(ahead);
      if (d < 4) this.open(clamp(i - d * on, 0, FRAMES - 1));
    }
    if (this.ready.size > 26)
      for (const [k, bmp] of this.ready)
        if (Math.abs(k - i) > 12 && k % 8) {
          bmp.close();
          this.ready.delete(k);
        }
  }

  /** The picture of a frame, or the nearest there is. */
  get(i: number): ImageBitmap | null {
    for (let d = 0; d < FRAMES; d++) {
      const hit = this.ready.get(i - d) ?? this.ready.get(i + d);
      if (hit) return hit;
    }
    return null;
  }
  has(i: number) {
    return this.ready.has(i);
  }
  get size() {
    return this.ready.size;
  }
}

export interface StageHooks {
  /** The hour under the hand changed; `by`: who turned it. */
  onHour(h: number, by: "hand" | "own"): void;
  /** Let go: where the table should come to rest from here, and how fast it's going (hours a second). */
  onRelease(h: number, v: number): void;
  /** Turned past the last hour, or before the first: far enough to go to the next day (1) or the one before (-1). */
  onEdge(way: 1 | -1): void;
  /** What the edge says there, or null when there's no such day. */
  edge(way: 1 | -1): string | null;
  /** The table was tapped (not turned). */
  onTap(): void;
}

export class Stage {
  h: number;
  /** The clock's own hour is shown: nobody has turned the table yet. */
  live = false;
  private el: HTMLElement;
  private table: HTMLElement;
  private stillImg: HTMLImageElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sky: HTMLElement;
  private stars: HTMLElement;
  private words: HTMLElement;
  private sun: HTMLElement;
  private moon: HTMLElement;
  private clouds: { el: HTMLElement; x: number; y: number; k: number }[] = [];
  private walker: HTMLElement;
  private feet: HTMLElement;
  private edges: Record<1 | -1, HTMLElement>;
  private pin: HTMLElement | null = null;
  private spot: { x: number; y: number } | null = null;
  private film: Film;
  private dirty = false;
  private spring: Spring | null = null;
  private rest = 0;
  private walked = 0;
  private facing = 1;
  private pose = 6;
  private poseUntil = 0;
  private outfit = "";
  private kind = "";
  private fall: Fall;
  private seen = true;
  private w = 0;
  /** The stage's own size, asked for only when it changes: asking on every step would lay the page out again each time. */
  private box = { w: 390, h: 320 };
  private hpx = 20;
  /** Which hours of the day have how much on: lights along the table's edge. */
  private busy: { h: number; n: number }[] = [];
  private bigShown = -1;

  constructor(el: HTMLElement, h: number, private hooks: StageHooks) {
    this.el = el;
    this.h = onTable(h);
    this.table = el.querySelector(".table")!;
    this.stillImg = this.table.querySelector("img.still")!;
    this.sky = el.querySelector(".sky-in")!;
    this.stars = el.querySelector(".stars")!;
    this.words = el.querySelector(".hour")!;
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d")!;
    this.table.append(this.canvas);
    this.sun = $(`<div class="orb"><img src="${ART}/sky/sun.webp" width="92" height="92" alt=""></div>`);
    this.moon = $(`<div class="orb"><img src="${ART}/sky/moon.webp" width="92" height="92" alt=""></div>`);
    this.sky.append(this.sun, this.moon);
    this.walker = $('<div class="walker"><i></i></div>');
    this.feet = this.walker.firstElementChild as HTMLElement;
    this.table.append(this.walker);
    this.edges = { 1: $('<div class="edge next"></div>'), [-1]: $('<div class="edge prev"></div>') } as Record<1 | -1, HTMLElement>;
    el.append(this.edges[1], this.edges[-1]);
    const fall = document.createElement("canvas");
    fall.className = "fall";
    el.append(fall);
    this.fall = new Fall(fall);
    this.film = new Film(() => this.paint());
    new ResizeObserver(() => this.measure()).observe(this.table);
    new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      this.fall.run(this.seen);
    }).observe(el);
    this.measure();
    this.gestures();
    this.blinks();
  }

  /** The small pictures, once the page has settled. */
  load() {
    const c = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const thrifty = !!c?.saveData || /2g|3g/.test(c?.effectiveType ?? "");
    return this.film.fill(frameAt(this.h), thrifty);
  }

  private measure() {
    const w = this.table.clientWidth;
    if (!w) return;
    this.w = w;
    this.box = { w: this.el.clientWidth, h: this.el.clientHeight };
    // as large as the pictures drawn on it are: at rest the large one shows instead
    const cw = Math.min(760, Math.round(w * (devicePixelRatio || 1)));
    this.canvas.width = cw;
    this.canvas.height = Math.round(cw * ASPECT);
    // how far the table's edge moves in an hour, in front of us: what a finger drags
    const edge = project(0, -2.14, 0.1, null);
    this.hpx = ((HOUR * Math.PI) / 180) * 2.14 * edge.k * w;
    this.fall.size(this.box.w, this.box.h);
    this.paint();
  }

  get pxPerHour() {
    return this.hpx;
  }

  /** The day's weather: how grey the sky is, how many clouds, what falls, what 团子 wears. */
  weather(kind: string | undefined, hi: number | undefined, party: boolean) {
    const k = kind ?? "partly";
    const outfit = party ? "party" : /rain|drizzle|storm/.test(k) ? "rain" : k === "snow" || (hi ?? 10) <= 11 ? "scarf" : k === "clear" || k === "partly" ? "sun" : "scarf";
    if (outfit !== this.outfit) {
      this.outfit = outfit;
      this.feet.style.backgroundImage = `url(${ART}/mascot/walk-${outfit}.webp)`;
      this.stand(6);
    }
    if (k === this.kind) return this.paint();
    this.kind = k;
    const many = { clear: 1, partly: 3, cloudy: 5, fog: 5, drizzle: 5, rain: 5, snow: 5, storm: 6 }[k] ?? 3;
    const places = [
      [0.76, 0.17, 0.92],
      [0.13, 0.33, 0.62],
      [0.52, 0.12, 0.5],
      [0.95, 0.4, 0.72],
      [0.34, 0.2, 0.74],
      [0.62, 0.3, 0.6],
    ];
    for (const c of this.clouds) c.el.remove();
    this.clouds = places.slice(0, many).map(([x, y, s], i) => {
      const el = $(`<div class="cloud"><img src="${ART}/sky/cloud${(i % 3) + 1}.webp" width="150" height="100" alt="" style="width:${Math.round(170 * s)}px;height:auto"></div>`);
      this.sky.append(el);
      return { el, x, y, k: s };
    });
    this.fall.kind(k);
    this.paint();
  }

  /** Lights along the table's edge at the hours that have most on. */
  busyHours(b: { h: number; n: number }[]) {
    this.busy = b;
    this.paint();
  }

  /** Turns the table to an hour, as a hand would. */
  turn(h: number, o: { v?: number; quick?: boolean; done?: () => void } = {}) {
    const to = onTable(h);
    this.spring?.stop();
    if (Math.abs(to - this.h) < 0.01) {
      this.set(to, "own");
      return o.done?.();
    }
    this.spring = spring({ from: this.h, to, v: o.v ?? 0, response: o.quick ? 0.42 : 0.42 + Math.min(0.5, Math.abs(to - this.h) * 0.035), near: 0.01, step: (x) => this.set(x, "own"), done: o.done });
  }
  get turning() {
    return !!this.spring?.on || this.held;
  }
  halt() {
    this.spring?.stop();
  }

  /** Shows an hour now (the deck's scroll, or a step of a turn). */
  set(h: number, by: "hand" | "own" | "deck") {
    h = clamp(h, FROM - 0.4, TO + 0.4);
    const moved = h - this.h;
    this.h = h;
    if (moved) {
      this.walked += moved;
      if (Math.abs(moved) > 0.002) this.facing = moved > 0 ? 1 : -1;
      this.pose = -1;
      this.table.classList.add("moving");
    }
    if (by !== "deck") this.hooks.onHour(clamp(h, FROM, TO), by);
    this.paint();
    clearTimeout(this.rest);
    this.rest = window.setTimeout(() => this.settle(), 130);
  }

  /** At rest: exactly one picture, the large one; 团子 stands still. */
  private settle() {
    if (this.held || this.spring?.on) return;
    this.table.classList.remove("moving");
    if (this.pose === -1) this.stand(6);
    this.big();
    this.paint();
  }

  private big() {
    const i = frameAt(this.h);
    if (this.bigShown === i) return;
    this.bigShown = i;
    const src = cityAt(i, "s");
    const img = new Image();
    img.src = src;
    img
      .decode()
      .then(() => {
        if (this.bigShown !== i || this.table.classList.contains("moving")) return void (this.bigShown = this.bigShown === i ? -1 : this.bigShown);
        this.stillImg.src = src;
        // the large one over the small one it's the same as; the canvas goes on with the lights on the edge
        this.table.classList.add("rested");
        this.paint();
      })
      .catch(() => (this.bigShown = -1));
  }

  /** Puts a kind's toy on the city where the event is; null takes it off. */
  drop(at: { lat: number; lon: number; toy: string } | null) {
    const old = this.pin;
    if (old) {
      this.pin = null;
      if (still()) old.remove();
      else old.firstElementChild!.animate({ transform: ["scale(1)", "scale(0)"], opacity: [1, 0] }, { duration: 140, easing: "ease-in", fill: "forwards" }).finished.then(() => old.remove(), () => old.remove());
    }
    this.spot = at ? spotOf(at.lat, at.lon) : null;
    if (!at) return;
    const el = $(`<div class="pinned"><img src="${ART}/toy/${at.toy}-s.webp" width="52" height="52" alt=""></div>`);
    this.table.append(el);
    this.pin = el;
    this.placePin();
    if (!still()) el.firstElementChild!.animate({ transform: ["translateY(-54px) scale(.5)", "translateY(0) scale(1.08,.9)", "translateY(-5px) scale(.97,1.05)", "none"], opacity: [0, 1, 1, 1], offset: [0, 0.55, 0.78, 1] }, { duration: 460, easing: "cubic-bezier(.3,0,.4,1)" });
  }

  private placePin() {
    if (!this.pin || !this.spot) return;
    const p = project(this.spot.x, this.spot.y, 0.44, this.h);
    this.pin.style.transform = `translate(${(p.u * this.w).toFixed(1)}px,${(p.v * this.w * ASPECT).toFixed(1)}px)`;
  }

  /** 团子's pose out of its ten: 0–5 walking, 6 standing, 7 blinking, 8 happy, 9 surprised. */
  private stand(i: number) {
    this.pose = i;
    this.drawWalker();
  }
  cheer(ms = 900, pose = 8) {
    this.poseUntil = performance.now() + ms;
    this.stand(pose);
    if (!still()) this.feet.animate({ transform: ["none", "translateY(-16%)", "none", "translateY(-7%)", "none"] }, { duration: 520, easing: "ease-out" });
    setTimeout(() => {
      if (performance.now() >= this.poseUntil - 20 && this.pose === pose) this.stand(6);
    }, ms);
  }
  private blinks() {
    const again = () =>
      setTimeout(() => {
        if (this.pose === 6 && this.seen && !document.hidden) {
          this.stand(7);
          setTimeout(() => this.pose === 7 && this.stand(6), 130);
        }
        again();
      }, 2600 + Math.random() * 3400);
    again();
  }
  private drawWalker() {
    const i = this.pose >= 0 ? this.pose : still() ? 6 : (Math.floor((Math.abs(this.walked) * this.hpx) / 11) % 6 + 6) % 6;
    this.feet.style.backgroundPosition = `${(i / 9) * 100}% 0`;
    this.feet.style.transform = this.pose === -1 && this.facing < 0 ? "scaleX(-1)" : "none";
  }

  private paint() {
    if (this.dirty) return;
    this.dirty = true;
    requestAnimationFrame(() => {
      this.dirty = false;
      this.draw();
    });
  }

  private draw() {
    const h = clamp(this.h, FROM, TO);
    const dull = dullness(this.kind);
    const [top, mid, low] = skyAt(h, dull);
    this.sky.style.background = `linear-gradient(${top},${mid} 52%,${low} 88%)`;
    if (top !== this.top) this.words.style.setProperty("--sky-top", top);
    this.top = top;
    const { w: W, h: Hh } = this.box;
    const night = clamp((h - 17.7) / 1.1, 0, 1) || clamp((8.3 - h) / 0.8, 0, 1);
    this.stars.style.opacity = String(night * (1 - dull * 0.9));
    this.orb(this.sun, sunAt(h), W, Hh, 1 - dull * 0.95);
    this.orb(this.moon, moonAt(h), W, Hh, 1 - dull * 0.6);
    // clouds drift past as the table turns, the near ones more; dim at night
    for (const c of this.clouds) {
      const x = (((c.x - (h - 14) * 0.028 * c.k) % 1.3) + 1.3) % 1.3;
      c.el.style.transform = `translate(${((x - 0.15) * W - 60).toFixed(1)}px,${(c.y * Hh * 0.62).toFixed(1)}px)`;
      c.el.style.opacity = String(0.95 - night * 0.62);
    }
    this.city(h);
    this.placePin();
    this.drawWalker();
    this.walker.style.filter = night > 0.3 ? `brightness(${(1 - night * 0.2).toFixed(2)}) saturate(1.08)` : "";
    this.fall.night = night;
    const light = lightWords(h);
    if (light !== this.light) {
      this.light = light;
      this.el.style.setProperty("--on-sky", light ? "var(--moon)" : "var(--night)");
    }
  }
  private light: boolean | null = null;
  /** The sky's colour at the top, for the status bar and what shows past the page's top. (Not a variable on <html>: every element would be worked out again on every step.) */
  top = "";

  private orb(el: HTMLElement, at: { x: number; y: number } | null, W: number, H: number, o: number) {
    if (!at) return void (el.style.opacity = "0");
    el.style.opacity = String(clamp(o, 0, 1));
    el.style.transform = `translate(${(at.x * W).toFixed(1)}px,${((0.56 - at.y * 0.4) * H).toFixed(1)}px)`;
  }

  private city(h: number) {
    const c = this.canvas;
    const x = this.ctx;
    const f = (h - FROM) / STEP;
    const moving = this.table.classList.contains("moving");
    const i = moving ? Math.floor(f) : Math.round(f);
    const k = moving ? f - i : 0;
    this.film.near(Math.round(f), this.facing);
    const a = this.film.get(clamp(i, 0, FRAMES - 1));
    if (!a) return;
    const rested = !moving && this.table.classList.contains("rested") && this.bigShown === Math.round(f);
    if (!rested) this.table.classList.remove("rested");
    x.clearRect(0, 0, c.width, c.height);
    if (!rested) {
      const b = k > 0.02 ? this.film.get(clamp(i + 1, 0, FRAMES - 1)) : null;
      if (b && b !== a) {
        // two pictures mixed by how far between them the hour is: added up, not laid over each other,
        // or both would show round the edges
        x.globalAlpha = 1 - k;
        x.drawImage(a, 0, 0, c.width, c.height);
        x.globalCompositeOperation = "lighter";
        x.globalAlpha = k;
        x.drawImage(b, 0, 0, c.width, c.height);
        x.globalCompositeOperation = "source-over";
        x.globalAlpha = 1;
      } else x.drawImage(a, 0, 0, c.width, c.height);
    }
    this.lights(x, c.width, h);
    this.table.classList.add("live");
  }

  /** The busy hours: a light each on the table's brass line, brighter the more there's on. */
  private lights(x: CanvasRenderingContext2D, W: number, h: number) {
    for (const { h: at, n } of this.busy) {
      const a = ((at - h) * HOUR * Math.PI) / 180;
      if (Math.abs(a) > 1.1) continue;
      const p = project(2.02 * Math.sin(a), -2.02 * Math.cos(a), 0.275, null);
      const r = (0.012 + 0.03 * n) * p.k * W;
      const px = p.u * W;
      const py = p.v * W * ASPECT;
      const g = x.createRadialGradient(px, py, 0, px, py, r * 2.6);
      g.addColorStop(0, "rgba(255,150,40,.95)");
      g.addColorStop(0.36, "rgba(255,168,46,.9)");
      g.addColorStop(0.42, "rgba(255,184,46,.36)");
      g.addColorStop(1, "rgba(255,184,46,0)");
      x.fillStyle = g;
      x.beginPath();
      x.ellipse(px, py, r * 2.6, r * 2.1, 0, 0, 7);
      x.fill();
    }
  }

  // ---- the hand
  held = false;
  private gestures() {
    const el = this.el;
    const trail = new Trail();
    let id = -1;
    let x0 = 0;
    let y0 = 0;
    let h0 = 0;
    let started = false;
    let lastHour = 0;
    let edge: 1 | -1 | 0 = 0;
    const end = (e: PointerEvent, cancel = false) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (!started) {
        if (!cancel && Math.hypot(e.clientX - x0, e.clientY - y0) < 10) this.hooks.onTap();
        return;
      }
      started = this.held = false;
      el.classList.remove("held");
      this.showEdge(1, 0);
      this.showEdge(-1, 0);
      if (edge && !cancel) {
        const way = edge;
        edge = 0;
        return this.hooks.onEdge(way);
      }
      edge = 0;
      const v = cancel ? 0 : -trail.speed() / this.hpx;
      this.hooks.onRelease(clamp(this.h + thrown(v * this.hpx) / this.hpx, FROM, TO), v);
    };
    el.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || id !== -1 || (e.target as Element).closest("a,button")) return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      trail.clear();
      trail.add(e.clientX, e.timeStamp);
      // caught while it turns: it stops under the finger
      if (this.spring?.on) {
        this.spring.stop();
        started = this.held = true;
        h0 = this.h;
      }
    });
    el.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0;
      if (!started) {
        if (Math.abs(dx) < 7) return;
        started = this.held = true;
        // from here on, not from where it was put down: no jump
        x0 = e.clientX;
        h0 = this.h;
        lastHour = Math.round(this.h);
        el.setPointerCapture(id);
        el.classList.add("held");
        return;
      }
      trail.add(e.clientX, e.timeStamp);
      let h = h0 - (e.clientX - x0) / this.hpx;
      const over = h > TO ? h - TO : h < FROM ? h - FROM : 0;
      if (over) {
        const way = over > 0 ? 1 : -1;
        const said = this.hooks.edge(way);
        const px = Math.abs(over) * this.hpx;
        h = (way > 0 ? TO : FROM) + rubber(over, 5);
        const was = edge;
        edge = said && px > 64 ? way : 0;
        if (edge && !was) tick(12);
        this.showEdge(way, said ? clamp(px / 64, 0, 1) : 0, said ?? "", !!edge);
      } else {
        edge = 0;
        this.showEdge(1, 0);
        this.showEdge(-1, 0);
      }
      if (Math.round(h) !== lastHour) {
        lastHour = Math.round(h);
        tick(3);
      }
      this.set(h, "hand");
    });
    el.addEventListener("pointerup", (e) => end(e));
    el.addEventListener("pointercancel", (e) => end(e, true));
  }

  private showEdge(way: 1 | -1, k: number, words = "", ready = false) {
    const el = this.edges[way];
    if (words) el.textContent = words;
    el.style.opacity = String(k);
    el.style.transform = `translateX(${(1 - k) * 24 * way}px) scale(${ready ? 1.06 : 1})`;
  }
}

/** Rain and snow over the city, as many drops as a phone doesn't notice; nothing moves with reduced motion. */
class Fall {
  night = 0;
  private x: CanvasRenderingContext2D;
  private bits: { x: number; y: number; z: number; s: number }[] = [];
  private what: "" | "rain" | "snow" = "";
  private going = false;
  private seen = true;
  private last = 0;
  private w = 1;
  private h = 1;
  constructor(private c: HTMLCanvasElement) {
    this.x = c.getContext("2d")!;
    document.addEventListener("visibilitychange", () => this.run(this.seen));
  }
  size(w: number, h: number) {
    if (!w || (w === this.w && h === this.h)) return;
    this.w = w;
    this.h = h;
    this.c.width = w;
    this.c.height = h;
  }
  kind(k: string) {
    this.what = /rain|drizzle|storm/.test(k) ? "rain" : k === "snow" ? "snow" : "";
    const n = this.what === "snow" ? 46 : k === "drizzle" ? 26 : this.what === "rain" ? 54 : 0;
    this.bits = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.6, s: Math.random() * 6.3 }));
    this.x.clearRect(0, 0, this.w, this.h);
    this.run(this.seen);
  }
  run(seen: boolean) {
    this.seen = seen;
    const on = seen && !document.hidden && !!this.bits.length && !still();
    if (on && !this.going) {
      this.going = true;
      this.last = 0;
      requestAnimationFrame((t) => this.step(t));
    } else if (!on) this.going = false;
  }
  private step(t: number) {
    if (!this.going) return;
    requestAnimationFrame((n) => this.step(n));
    // thirty times a second is plenty for weather
    if (this.last && t - this.last < 30) return;
    const dt = this.last ? Math.min(0.06, (t - this.last) / 1000) : 0.03;
    this.last = t;
    const { x, w, h } = this;
    x.clearRect(0, 0, w, h);
    if (this.what === "rain") {
      x.strokeStyle = this.night > 0.4 ? "rgba(190,205,255,.5)" : "rgba(255,255,255,.72)";
      x.lineWidth = 1.2;
      x.lineCap = "round";
      x.beginPath();
      for (const b of this.bits) {
        b.y += dt * (1.15 + b.z);
        b.x -= dt * 0.08;
        if (b.y > 1) (b.y = -0.05), (b.x = Math.random() * 1.1);
        const px = b.x * w;
        const py = b.y * h;
        x.moveTo(px, py);
        x.lineTo(px - 1.6 * b.z, py + 13 * b.z);
      }
      x.stroke();
    } else {
      x.fillStyle = "rgba(255,255,255,.92)";
      for (const b of this.bits) {
        b.y += dt * (0.07 + b.z * 0.09);
        b.s += dt * 1.4;
        if (b.y > 1.02) (b.y = -0.03), (b.x = Math.random());
        x.beginPath();
        x.arc(b.x * w + Math.sin(b.s) * 9 * b.z, b.y * h, 1 + 1.9 * b.z, 0, 7);
        x.fill();
      }
    }
  }
}

export { hourOfFrame, isNight };
