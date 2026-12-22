/**
 * What moves outside the big screen's window: rooms that light up and go dark, the lamps on top of the
 * towers, cars on the bridge, a plane now and then; snow in December, fireworks on the nights that have
 * them. Drawn in the stage's own pixels (Room.tsx puts it between the city and the room).
 */
export const SKY = { left: -280, top: -160, width: 2160, height: 640 };
/** Pictures a second; and on a screen that can't keep up with that (a TV's own browser, an old laptop). */
const FPS = 30;
const FEWER = 10;

export type Weather = "clear" | "snow" | "fireworks";

/** What the night outside is doing. `now` in the screen's own time. */
export function weatherOn(now: Date): Weather {
  const day = (now.getMonth() + 1) * 100 + now.getDate();
  const hour = now.getHours();
  const late = hour < 5;
  // (after midnight it is still the evening before)
  const eve = (d: number, next: number) => (day === d && hour >= 17) || (day === next && late);
  // New Year's Eve; Lunar New Year 2027 (its eve is 5 February) and the Lantern Festival; Canada Day
  if (eve(1231, 101) || (day === 101 && hour >= 17)) return "fireworks";
  if (now.getFullYear() === 2027 && (eve(205, 206) || eve(206, 207) || eve(220, 221))) return "fireworks";
  if (eve(701, 702)) return "fireworks";
  return day >= 1201 || day <= 105 ? "snow" : "clear";
}

type Dot = { x: number; y: number; r: number; at: number; every: number; tint: string };
type Flake = { x: number; y: number; r: number; v: number; sway: number; at: number; a: number };
type Spark = { x: number; y: number; vx: number; vy: number; born: number; life: number; tint: string; r: number };

const WARM = ["255,214,150", "255,190,110", "255,232,200", "170,214,255"];
const SHOWS = ["255,95,162", "255,184,46", "49,185,255", "75,227,143", "176,114,255", "255,240,214"];
/** the red lamps: the bridge's two towers, Harbour Centre (tv_city.py has the city's own numbers) */
const MASTS = [
  [-84, 134],
  [160, 134],
  [661, 26],
];

/** Start it on a canvas; the answer stops it. */
export function startSky(canvas: HTMLCanvasElement, weather: Weather, rnd: () => number = Math.random): () => void {
  const g = canvas.getContext("2d");
  if (!g) return () => {};
  const half = 0.5;
  canvas.width = SKY.width * half;
  canvas.height = SKY.height * half;
  const X = (x: number) => (x - SKY.left) * half;
  const Y = (y: number) => (y - SKY.top) * half;
  const between = (a: number, b: number) => a + rnd() * (b - a);

  const rooms: Dot[] = Array.from({ length: 34 }, () => ({ x: between(330, 1860), y: between(205, 300), r: between(1.6, 2.6), at: rnd() * 40, every: between(14, 40), tint: WARM[Math.floor(rnd() * WARM.length)] }));
  const cars: Dot[] = Array.from({ length: 9 }, (_, i) => ({ x: rnd(), y: i % 2 ? 247 : 249.5, r: 1.7, at: rnd(), every: between(15, 24) * (i % 2 ? 1 : -1), tint: i % 2 ? "255,244,220" : "255,86,86" }));
  const flakes: Flake[] = weather === "snow" ? Array.from({ length: 150 }, () => ({ x: between(SKY.left, SKY.left + SKY.width), y: between(SKY.top, 470), r: 0.9 + rnd() ** 2 * 2.6, v: 0, sway: between(6, 22), at: rnd() * 9, a: between(0.35, 0.95) })) : [];
  for (const f of flakes) f.v = 13 + f.r * 17;
  let sparks: Spark[] = [];
  let next = 1;
  const rockets: { x: number; y: number; from: number; born: number; tint: string }[] = [];

  let raf = 0;
  let last = -1;
  let fps = FPS;
  let before = 0;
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
    raf = requestAnimationFrame(frame);
    const t = (ms - t0) / 1000;
    late = Math.max(0, late + (before && ms - before > 50 ? 1 : -0.25));
    before = ms;
    if (late > 40) fps = FEWER;
    if (document.hidden || t - last < 1 / fps) return;
    const dt = last < 0 ? 0 : Math.min(0.1, t - last);
    last = t;
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const d of rooms) {
      const p = ((t + d.at) % d.every) / d.every;
      const a = p < 0.5 ? Math.min(1, p * 9) : Math.max(0, 1 - (p - 0.5) * 9);
      if (a <= 0) continue;
      g.fillStyle = `rgba(${d.tint},${(a * 0.85).toFixed(3)})`;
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
      const on = Math.max(0, Math.sin(t * 2.1 + i * 1.9)) ** 3;
      const r = 13 * half;
      const glow = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r);
      glow.addColorStop(0, `rgba(255,96,110,${(0.95 * on).toFixed(3)})`);
      glow.addColorStop(1, "rgba(255,60,90,0)");
      g.fillStyle = glow;
      g.fillRect(X(x) - r, Y(y) - r, r * 2, r * 2);
    });
    // a plane, once a minute
    const p = (t % 64) / 26;
    if (p < 1) {
      const x = 1900 - p * 2200;
      const y = 40 - p * 105;
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.fillRect(X(x), Y(y), 1.4, 1.4);
      if (t % 1.2 < 0.12) {
        g.fillStyle = "rgba(255,110,110,1)";
        g.fillRect(X(x) - 1, Y(y) - 1, 3, 3);
      }
    }
    for (const f of flakes) {
      f.y += f.v * dt;
      if (f.y > 470) {
        f.y = SKY.top - 6;
        f.x = between(SKY.left, SKY.left + SKY.width);
      }
      g.fillStyle = `rgba(240,244,255,${f.a.toFixed(2)})`;
      g.beginPath();
      g.arc(X(f.x + Math.sin(t * 0.7 + f.at) * f.sway), Y(f.y), f.r * half, 0, 7);
      g.fill();
    }
    if (weather === "fireworks") {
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
        const slow = (1 - Math.exp(-1.7 * age)) / 1.7;
        const a = Math.max(0, 1 - age / s.life);
        g.fillStyle = `rgba(${s.tint},${(a * (age > s.life * 0.6 && rnd() < 0.4 ? 0.3 : 1)).toFixed(3)})`;
        g.beginPath();
        g.arc(X(s.x + s.vx * slow), Y(s.y + s.vy * slow + 17 * age * age), s.r * half, 0, 7);
        g.fill();
      }
      g.globalCompositeOperation = "source-over";
    }
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
