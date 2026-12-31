import type { Now } from "./weather";

/**
 * What moves outside the big screen's window. By night rooms that light up and go dark, the lamps on top of the
 * towers, a plane now and then; cars on the bridge at any hour; rain and what it leaves running down the glass, snow,
 * and fireworks on the nights that have them. Drawn in the stage's own pixels, between the city and the room (Outside.tsx).
 */
export const SKY = { left: -280, top: -160, width: 2160, height: 640 };
/** Pictures a second; with only lamps, cars and a plane to move; and on a screen that can't keep up (a TV's own browser, an old laptop). */
const FPS = 24;
const CALM = 10;
const FEWER = 10;

type Dot = { x: number; y: number; r: number; at: number; every: number; tint: string };
type Flake = { x: number; y: number; r: number; v: number; sway: number; at: number; a: number };
type Drop = { x: number; y: number; long: number; v: number };
type Run = { x: number; y: number; from: number; r: number; v: number; stop: number; end: number };
type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number; tint: string; r: number };

const WARM = ["255,214,150", "255,190,110", "255,232,200", "170,214,255"];
const SHOWS = ["255,95,162", "255,184,46", "49,185,255", "75,227,143", "176,114,255", "255,240,214"];
/** the red lamps: the bridge's two towers, Harbour Centre (tv_city.py has the city's own numbers) */
const MASTS = [
  [-84, 134],
  [160, 134],
  [661, 26],
];
/** where the glass ends, behind the sofa and at the sill */
const SILL = 410;

/** Start it on a canvas; the answer stops it. `read`: what it is like out there, asked at every picture. `slow`: this screen can't keep up. */
export function startSky(canvas: HTMLCanvasElement, read: () => Pick<Now, "hour" | "out" | "fireworks">, slow: () => void = () => {}, rnd: () => number = Math.random): () => void {
  const g = canvas.getContext("2d");
  if (!g) return () => {};
  const half = 0.5;
  canvas.width = SKY.width * half;
  canvas.height = SKY.height * half;
  const X = (x: number) => (x - SKY.left) * half;
  const Y = (y: number) => (y - SKY.top) * half;
  const between = (a: number, b: number) => a + rnd() * (b - a);
  const across = () => between(SKY.left, SKY.left + SKY.width);

  const rooms: Dot[] = Array.from({ length: 34 }, () => ({ x: between(330, 1860), y: between(205, 300), r: between(1.6, 2.6), at: rnd() * 40, every: between(14, 40), tint: WARM[Math.floor(rnd() * WARM.length)] }));
  const cars: Dot[] = Array.from({ length: 9 }, (_, i) => ({ x: rnd(), y: i % 2 ? 247 : 249.5, r: 1.7, at: rnd(), every: between(15, 24) * (i % 2 ? 1 : -1), tint: i % 2 ? "255,244,220" : "255,86,86" }));
  const flakes: Flake[] = Array.from({ length: 230 }, () => ({ x: across(), y: between(SKY.top, 470), r: 0.9 + rnd() ** 2 * 2.9, v: 0, sway: between(6, 22), at: rnd() * 9, a: between(0.35, 0.95) }));
  for (const f of flakes) f.v = 13 + f.r * 17;
  const drops: Drop[] = Array.from({ length: 190 }, () => ({ x: across(), y: between(SKY.top, 480), long: between(15, 34), v: between(820, 1250) }));
  const runs: Run[] = [];
  let sparks: Spark[] = [];
  let next = 1;
  const rockets: { x: number; y: number; from: number; born: number; tint: string }[] = [];

  let raf = 0;
  let timer = 0;
  let last = -1;
  let weak = false;
  let before = 0;
  let due = 0;
  let late = 0;
  const t0 = performance.now();
  const burst = (x: number, y: number, tint: string, t: number) => {
    const n = 46 + Math.floor(rnd() * 26);
    const speed = between(74, 128);
    const two = rnd() < 0.4 ? SHOWS[Math.floor(rnd() * SHOWS.length)] : tint;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.12;
      const v = speed * (rnd() < 0.3 ? between(0.35, 0.7) : between(0.9, 1.06));
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, born: t, life: between(1.3, 2.3), tint: i % 3 ? tint : two, r: between(1.5, 2.7) });
    }
  };

  const frame = (ms: number) => {
    const { hour, out, fireworks } = read();
    const t = (ms - t0) / 1000;
    late = Math.max(0, late + (before && ms - before > due + 25 ? 1 : -0.25));
    before = ms;
    if (late > 40 && !weak) {
      weak = true;
      slow();
    }
    // (a timer between two pictures, not a frame asked for sixty times a second and mostly let go by: the people on the
    // sofa breathe and blink without this page, and every frame asked for has it look at all sixty of those again. With
    // twenty of them that was a sixth of the big screen's time, for nothing.)
    due = 1000 / (weak ? FEWER : out.snow > 0 || out.rain > 0 || fireworks ? FPS : CALM);
    timer = window.setTimeout(() => (raf = requestAnimationFrame(frame)), due - 12);
    if (document.hidden) return;
    const dt = last < 0 ? 0 : Math.min(0.1, t - last);
    last = t;
    /** how dark it is: 1 until the day begins to break */
    const dark = Math.max(0, Math.min(1, 2 - hour));
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (dark > 0.05)
      for (const d of rooms) {
        const p = ((t + d.at) % d.every) / d.every;
        const a = p < 0.5 ? Math.min(1, p * 9) : Math.max(0, 1 - (p - 0.5) * 9);
        if (a <= 0) continue;
        g.fillStyle = `rgba(${d.tint},${(a * 0.85 * dark).toFixed(3)})`;
        g.fillRect(X(d.x), Y(d.y), d.r * half * 1.5, d.r * half * 2);
      }
    for (const c of cars) {
      const p = (((t / c.every + c.at) % 1) + 1) % 1;
      g.fillStyle = `rgba(${c.tint},0.95)`;
      g.beginPath();
      g.arc(X(-300 + p * 590), Y(c.y), c.r * half * 1.3, 0, 7);
      g.fill();
    }
    MASTS.forEach(([x, y], i) => {
      const on = Math.max(0, Math.sin(t * 2.1 + i * 1.9)) ** 3 * (0.35 + 0.65 * dark);
      const r = 13 * half;
      const glow = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r);
      glow.addColorStop(0, `rgba(255,96,110,${(0.95 * on).toFixed(3)})`);
      glow.addColorStop(1, "rgba(255,60,90,0)");
      g.fillStyle = glow;
      g.fillRect(X(x) - r, Y(y) - r, r * 2, r * 2);
    });
    // a plane, once a minute (by day it is a seaplane: Outside.tsx)
    const p = (t % 64) / 26;
    if (p < 1 && dark > 0.5 && !out.fog) {
      const x = 1900 - p * 2200;
      const y = 40 - p * 105;
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.fillRect(X(x), Y(y), 1.4, 1.4);
      if (t % 1.2 < 0.12) {
        g.fillStyle = "rgba(255,110,110,1)";
        g.fillRect(X(x) - 1, Y(y) - 1, 3, 3);
      }
    }
    if (out.snow > 0) {
      const n = Math.round(flakes.length * Math.min(1, 0.35 + out.snow * 0.65));
      for (let i = 0; i < n; i++) {
        const f = flakes[i];
        f.y += f.v * dt;
        if (f.y > 470) {
          f.y = SKY.top - 6;
          f.x = across();
        }
        g.fillStyle = `rgba(240,244,255,${f.a.toFixed(2)})`;
        g.beginPath();
        g.arc(X(f.x + Math.sin(t * 0.7 + f.at) * f.sway), Y(f.y), f.r * half, 0, 7);
        g.fill();
      }
    }
    if (out.rain > 0) {
      const n = Math.round(drops.length * (0.25 + out.rain * 0.75));
      g.strokeStyle = dark > 0.5 ? "rgba(196,206,255,0.3)" : "rgba(238,244,255,0.5)";
      g.lineWidth = 0.8;
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const d = drops[i];
        d.y += d.v * dt;
        if (d.y > 480) {
          d.y = SKY.top - between(0, 80);
          d.x = across();
        }
        g.moveTo(X(d.x), Y(d.y));
        g.lineTo(X(d.x + d.long * 0.13), Y(d.y - d.long));
      }
      g.stroke();
      // on the glass: a drop that has grown too heavy, on its way down in fits and starts
      if (runs.length < 4 + out.rain * 9 && rnd() < dt * (0.5 + out.rain * 2.4)) {
        const y = between(-120, 210);
        runs.push({ x: across(), y, from: y, r: between(2.6, 4.6), v: 0, stop: t, end: between(260, SILL + 40) });
      }
      for (let i = runs.length - 1; i >= 0; i--) {
        const r = runs[i];
        if (t > r.stop) {
          r.v = rnd() < 0.3 ? 0 : between(60, 210);
          r.stop = t + between(0.12, 0.6);
        }
        r.y += r.v * dt;
        r.x += r.v * dt * between(-0.05, 0.05);
        // (the wet streak it leaves dries from the top)
        r.from = Math.max(r.from, r.y - 130);
        if (r.y > r.end) {
          runs.splice(i, 1);
          continue;
        }
        const wet = g.createLinearGradient(0, Y(r.from), 0, Y(r.y));
        wet.addColorStop(0, "rgba(255,255,255,0)");
        wet.addColorStop(1, "rgba(255,255,255,0.3)");
        g.fillStyle = wet;
        g.fillRect(X(r.x - r.r * 0.55), Y(r.from), r.r * 1.1 * half, (r.y - r.from) * half);
        bead(g, X(r.x), Y(r.y), r.r * half * 1.15, 1.35);
      }
    } else runs.length = 0;
    if (fireworks) {
      if (t > next) {
        rockets.push({ x: between(180, 1700), y: between(-70, 95), from: 330, born: t, tint: SHOWS[Math.floor(rnd() * SHOWS.length)] });
        next = t + (rnd() < 0.3 ? 0.28 : between(0.8, 2.4));
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        const q = (t - r.born) / 0.85;
        if (q >= 1) {
          burst(r.x, r.y, r.tint, t);
          rockets.splice(i, 1);
          continue;
        }
        const y = r.from + (r.y - r.from) * (1 - (1 - q) ** 2);
        g.fillStyle = `rgba(${r.tint},0.9)`;
        g.fillRect(X(r.x), Y(y), 1.5, 6);
      }
      sparks = sparks.filter((s) => t - s.born < s.life);
      g.globalCompositeOperation = "lighter";
      for (const s of sparks) {
        const age = t - s.born;
        const fall = (1 - Math.exp(-1.7 * age)) / 1.7;
        const a = Math.max(0, 1 - age / s.life);
        g.fillStyle = `rgba(${s.tint},${(a * (age > s.life * 0.6 && rnd() < 0.4 ? 0.3 : 1)).toFixed(3)})`;
        g.beginPath();
        g.arc(X(s.x + s.vx * fall), Y(s.y + s.vy * fall + 17 * age * age), s.r * half, 0, 7);
        g.fill();
      }
      g.globalCompositeOperation = "source-over";
    }
  };
  raf = requestAnimationFrame(frame);
  return () => {
    window.clearTimeout(timer);
    cancelAnimationFrame(raf);
  };
}

/** A drop on the glass: it turns what is behind it upside down, so it is dark above and light below, with the lamp in it. */
function bead(g: CanvasRenderingContext2D, x: number, y: number, r: number, long: number) {
  const body = g.createLinearGradient(0, y - r * long, 0, y + r * long);
  body.addColorStop(0, "rgba(14,12,48,0.42)");
  body.addColorStop(0.5, "rgba(120,130,190,0.16)");
  body.addColorStop(1, "rgba(250,252,255,0.72)");
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(x, y, r, r * long, 0, 0, 7);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.9)";
  g.beginPath();
  g.arc(x - r * 0.32, y - r * long * 0.42, Math.max(0.5, r * 0.2), 0, 7);
  g.fill();
}

/** The drops that stay where they are, drawn once: small ones everywhere, a few that will run any moment now. */
export function wetGlass(canvas: HTMLCanvasElement, rnd: () => number = Math.random) {
  const g = canvas.getContext("2d");
  if (!g) return;
  canvas.width = SKY.width;
  canvas.height = SKY.height;
  for (let i = 0; i < 520; i++) {
    const r = 0.9 + rnd() ** 4 * 5.2;
    bead(g, rnd() * SKY.width, rnd() * (SILL - SKY.top), r, 1 + rnd() * 0.3);
  }
}
