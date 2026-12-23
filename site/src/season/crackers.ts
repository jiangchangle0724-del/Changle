import { bus, burst, tone } from "../lib/audio/engine";
import { art as picture } from "./cnyArt";

/**
 * Strings of firecrackers, hung in front of Chinatown's gate (CnyStreet.tsx). Each is a rope that swings and can be
 * pushed; lit, it burns from the bottom up, every bang kicks what still hangs, and the red paper stays where it falls,
 * as it should on New Year's Day. Envelopes come down after a string, and a lot of them at midnight. The pictures are
 * 3D toys of the site's own (scripts/art/cny.py); this only throws them about.
 */
export type Street = {
  /** a finger came down here, in the canvas's own CSS px */
  tap: (x: number, y: number) => "lit" | "caught" | null;
  /** a finger went by with this speed (px a second): what hangs there swings */
  push: (x: number, y: number, vx: number) => void;
  /** light the next one that hangs, or all */
  light: (all?: boolean) => boolean;
  rain: (n: number) => void;
  resize: () => void;
  stop: () => void;
};
export type StreetOptions = {
  /** where they hang, as shares of the width */
  at: number[];
  /** how far down they reach, as a share of the height */
  reach: number;
  /** where the pavement begins, as a share of the height: paper lies from here down */
  ground: number;
  light?: boolean;
  sound: () => boolean;
  /** a string has burnt to its end */
  onSpent?: () => void;
};

const KNOTS = 15;
const G = 2300;
const STEP = 1 / 120;
const PAPER = ["#e0192f", "#c1142a", "#f0374a", "#a90f22", "#ffc24a"];
const rand = (a: number, b: number) => a + Math.random() * (b - a);

type Knot = { x: number; y: number; px: number; py: number };
type Cracker = { knot: number; side: number; turn: number; gone: boolean };
type Rope = { x: number; knots: Knot[]; crackers: Cracker[]; state: "hangs" | "fuse" | "burns" | "spent"; next: number; left: number; lift: number };
type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; pale: boolean };
type Scrap = { x: number; y: number; vx: number; vy: number; turn: number; spin: number; w: number; h: number; color: string; lands: number; flutter: number };
type Puff = { x: number; y: number; age: number; size: number };
type Flash = { x: number; y: number; age: number; size: number };
type Packet = { x: number; y: number; vy: number; sway: number; phase: number; spin: number; size: number; caught: number };

/** a dry crack with a little chest to it; one after another, never two on top of each other */
let cracked = 0;
function crack(near: number) {
  const b = bus();
  const now = performance.now();
  if (!b || now - cracked < 26) return;
  cracked = now;
  burst(b, { type: "bandpass", f: rand(1500, 4200), q: 0.7, dur: 0.035, decay: rand(0.035, 0.07), peak: rand(0.16, 0.3) * near, wet: 0.4 });
  tone(b, { f: rand(170, 250), f2: 62, glide: 0.045, decay: 0.07, peak: 0.2 * near, wet: 0.2 });
}
const hiss = () => {
  const b = bus();
  if (b) burst(b, { type: "highpass", f: 5200, dur: 0.5, decay: 0.5, attack: 0.08, peak: 0.035, wet: 0.2 });
};
const rustle = () => {
  const b = bus();
  if (!b) return;
  burst(b, { type: "bandpass", f: 5200, f2: 7600, q: 1.2, dur: 0.09, decay: 0.12, peak: 0.06, wet: 0.2 });
  tone(b, { f: 1568, decay: 0.5, peak: 0.07, wet: 0.5 });
  tone(b, { f: 2349, at: 0.07, decay: 0.7, peak: 0.06, wet: 0.5 });
};

/** a soft round light, or a soft round cloud, drawn once */
function blob(stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, color] of stops) g.addColorStop(at, color);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return c;
}

export function hang(canvas: HTMLCanvasElement, o: StreetOptions): Street {
  const c = canvas.getContext("2d")!;
  const cracker = picture("cracker");
  const packet = picture("packet");
  const fire = blob([[0, "#fffbe8"], [0.16, "#ffe49a"], [0.4, "#ff9a3466"], [1, "#ff5a2000"]]);
  const cloud = blob([[0, "#cfc4e833"], [0.55, "#b9acd81c"], [1, "#b9acd800"]]);
  // what has fallen stays: it is drawn once, on a floor of its own
  const floor = document.createElement("canvas");
  const f = floor.getContext("2d")!;
  let lies = 0;
  let w = 1;
  let h = 1;
  let dpr = 1;
  let gap = 1;
  const ropes: Rope[] = o.at.map((at) => fresh(at, 0));
  let sparks: Spark[] = [];
  let scraps: Scrap[] = [];
  let puffs: Puff[] = [];
  let flashes: Flash[] = [];
  let packets: Packet[] = [];
  let raf = 0;
  let last = 0;
  let owed = 0;
  let clock = 0;

  function fresh(x: number, lift: number): Rope {
    return {
      x,
      lift,
      knots: Array.from({ length: KNOTS }, (_, i) => ({ x: x * w, y: (i - lift * KNOTS) * gap, px: x * w, py: (i - lift * KNOTS) * gap })),
      // two at every knot, one to each side, and three at the end of the rope
      crackers: Array.from({ length: (KNOTS - 1) * 2 + 1 }, (_, i) => {
        const knot = Math.min(KNOTS - 1, 1 + (i >> 1));
        const end = knot === KNOTS - 1;
        return { knot, side: end ? i - (KNOTS - 2) * 2 - 1 : i % 2 ? 1 : -1, turn: (i * 7) % 4, gone: false };
      }),
      state: "hangs",
      next: 0,
      left: 0,
    };
  }

  const resize = () => {
    // (the TV's stage is drawn at its own size and scaled to the screen)
    const was = w;
    w = canvas.offsetWidth || 1;
    h = canvas.offsetHeight || 1;
    dpr = Math.min(o.light ? 1.25 : 2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    gap = (h * o.reach) / (KNOTS - 1);
    // (the paper that lies there stays, unless the street itself has another shape now)
    if (was !== w || !floor.width) {
      floor.width = canvas.width;
      floor.height = Math.max(1, Math.round(h * (1 - o.ground) * dpr));
      f.setTransform(dpr, 0, 0, dpr, 0, 0);
      lies = 0;
      ropes.forEach((r, i) => {
        if (r.state === "hangs") ropes[i] = fresh(r.x, 0);
      });
    }
  };

  /** the knot a cracker hangs from, which way it points, and where its middle is */
  const place = (r: Rope, k: Cracker) => {
    const a = r.knots[k.knot];
    const b = r.knots[k.knot - 1];
    const along = Math.atan2(a.y - b.y, a.x - b.x) - Math.PI / 2;
    const end = k.knot === KNOTS - 1;
    const turn = along - k.side * (end ? 0.42 : 0.74);
    const long = gap * 1.75;
    return { a, turn, long, x: a.x - Math.sin(turn) * long * 0.42, y: a.y + Math.cos(turn) * long * 0.42 };
  };

  const bang = (r: Rope, k: Cracker) => {
    k.gone = true;
    const at = place(r, k);
    flashes.push({ x: at.x, y: at.y, age: 0, size: gap * rand(4.2, 6.4) });
    puffs.push({ x: at.x, y: at.y, age: 0, size: gap * rand(1.6, 2.6) });
    const n = o.light ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(160, 620);
      sparks.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: rand(0.14, 0.42), pale: i % 3 === 0 });
    }
    for (let i = 0; i < (o.light ? 5 : 8); i++) {
      const a = rand(-Math.PI, 0.3);
      const v = rand(60, 330);
      scraps.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, turn: rand(0, 6), spin: rand(-9, 9), w: rand(3, 7.5), h: rand(2.4, 4.6), color: PAPER[Math.floor(Math.random() ** 1.6 * PAPER.length)], lands: h * rand(o.ground + 0.02, 0.985), flutter: rand(0, 6) });
    }
    // the rest of the string jumps
    for (let i = 1; i < KNOTS; i++) {
      const near = Math.max(0, 1 - Math.abs(i - k.knot) / 5);
      r.knots[i].px -= rand(-1, 1) * near * gap * 0.62 - (r.knots[i].x - at.x) * 0.02 * near;
      r.knots[i].py += rand(0, 1) * near * gap * 0.26;
    }
    if (o.sound()) crack(rand(0.7, 1));
  };

  const start = (r: Rope) => {
    if (r.state !== "hangs" || r.lift > 0.02) return false;
    r.state = "fuse";
    r.next = 0.38;
    r.left = r.crackers.length;
    if (o.sound()) hiss();
    return true;
  };

  const move = (dt: number) => {
    clock += dt;
    for (let i = 0; i < ropes.length; i++) {
      const r = ropes[i];
      // a new one is let down, a burnt one is drawn up
      if (r.state === "spent") r.lift += dt * (0.6 + r.lift * 3);
      else r.lift = Math.max(0, r.lift - dt * (0.35 + r.lift * 2.4));
      if (r.state === "spent" && r.lift > 1.7) ropes[i] = fresh(r.x, 1.25);
      const top = r.knots[0];
      top.x = r.x * w;
      top.y = -r.lift * h * o.reach - 6;
      const wind = Math.sin(clock * 0.8 + i * 1.9) * 46 + Math.sin(clock * 2.1 + i) * 20;
      for (let j = 1; j < KNOTS; j++) {
        const k = r.knots[j];
        const [vx, vy] = [(k.x - k.px) * 0.994, (k.y - k.py) * 0.994];
        k.px = k.x;
        k.py = k.y;
        k.x += vx + wind * (j / KNOTS) * dt * dt;
        k.y += vy + G * dt * dt;
      }
      for (let n = 0; n < 9; n++)
        for (let j = 1; j < KNOTS; j++) {
          const [a, b] = [r.knots[j - 1], r.knots[j]];
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const d = Math.hypot(dx, dy) || 1;
          const off = (d - gap) / d;
          const share = j === 1 ? 1 : 0.5;
          if (j > 1) {
            a.x += dx * off * 0.5;
            a.y += dy * off * 0.5;
          }
          b.x -= dx * off * share;
          b.y -= dy * off * share;
        }
      if (r.state === "fuse" || r.state === "burns") {
        r.next -= dt;
        const end = r.knots[KNOTS - 1];
        if (r.state === "fuse" && Math.random() < dt * 90) sparks.push({ x: end.x, y: end.y + gap * 1.5, vx: rand(-120, 120), vy: rand(-40, 160), age: 0, life: rand(0.1, 0.3), pale: true });
        while (r.next <= 0 && r.left > 0) {
          r.state = "burns";
          r.left--;
          bang(r, r.crackers[r.left]);
          // (it quickens as it climbs)
          r.next += rand(0.035, 0.075) + 0.06 * (r.left / r.crackers.length);
        }
        if (!r.left && r.state === "burns") {
          r.state = "spent";
          o.onSpent?.();
        }
      }
    }
  };

  const paper = (s: Scrap) => {
    if (lies > 900) {
      // (older paper is trodden into the street)
      f.save();
      f.globalCompositeOperation = "destination-out";
      f.globalAlpha = 0.12;
      f.fillRect(0, 0, w, h);
      f.restore();
      lies = 760;
    }
    lies++;
    f.save();
    f.translate(s.x, s.lands - h * o.ground);
    f.rotate(s.turn * 0.25);
    f.fillStyle = s.color;
    f.globalAlpha = 0.94;
    // (it lies flat, seen from standing height)
    f.fillRect(-s.w / 2, -s.h * 0.22, s.w, s.h * 0.55);
    f.restore();
  };

  const draw = (dt: number) => {
    c.clearRect(0, 0, w, h);
    c.drawImage(floor, 0, h * o.ground, w, floor.height / dpr);
    // smoke behind, then what hangs, then the light
    puffs = puffs.filter((p) => (p.age += dt) < 1.5);
    for (const p of puffs) {
      const t = p.age / 1.5;
      const s = p.size * (1.4 + t * 5);
      c.globalAlpha = (1 - t) * 0.9;
      c.drawImage(cloud, p.x - s / 2, p.y - s / 2 - t * 26, s, s);
    }
    c.globalAlpha = 1;
    for (const r of ropes) {
      if (r.lift > 1.2) continue;
      c.strokeStyle = "#e8c98a";
      c.lineWidth = Math.max(1.2, gap * 0.08);
      c.lineJoin = "round";
      c.beginPath();
      r.knots.forEach((k, i) => (i ? c.lineTo(k.x, k.y) : c.moveTo(k.x, k.y)));
      c.stroke();
      if (!cracker.complete || !cracker.naturalWidth) continue;
      const each = cracker.naturalWidth / 4;
      for (const k of r.crackers) {
        if (k.gone) continue;
        const p = place(r, k);
        c.save();
        c.translate(p.a.x, p.a.y);
        c.rotate(p.turn);
        // (its picture is twice as tall as it is wide, the fuse at the top)
        c.drawImage(cracker, k.turn * each, 0, each, cracker.naturalHeight, -p.long * 0.27, -p.long * 0.04, p.long * 0.54, p.long * 1.08);
        c.restore();
      }
    }
    c.globalCompositeOperation = "lighter";
    flashes = flashes.filter((p) => (p.age += dt) < 0.13);
    for (const p of flashes) {
      const t = p.age / 0.13;
      const s = p.size * (0.7 + 0.5 * t);
      c.globalAlpha = 1 - t * t;
      c.drawImage(fire, p.x - s / 2, p.y - s / 2, s, s);
    }
    sparks = sparks.filter((s) => (s.age += dt) < s.life);
    c.lineCap = "round";
    for (const s of sparks) {
      s.vy += 620 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      c.globalAlpha = 1 - s.age / s.life;
      c.strokeStyle = s.pale ? "#fff3d0" : "#ffb84a";
      c.lineWidth = s.pale ? 1.8 : 1.4;
      c.beginPath();
      c.moveTo(s.x, s.y);
      c.lineTo(s.x - s.vx * 0.022, s.y - s.vy * 0.022);
      c.stroke();
    }
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    scraps = scraps.filter((s) => {
      s.flutter += dt * 7;
      s.vx = s.vx * (1 - 2.2 * dt) + Math.sin(s.flutter) * 46 * dt * 3;
      s.vy = Math.min(150, s.vy * (1 - 1.5 * dt) + 430 * dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.turn += s.spin * dt;
      if (s.y >= s.lands) {
        paper(s);
        return false;
      }
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.turn);
      c.scale(1, Math.cos(s.flutter * 1.7));
      c.fillStyle = s.color;
      c.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
      c.restore();
      return true;
    });
    if (packets.length && packet.complete && packet.naturalWidth) {
      const each = packet.naturalWidth / 4;
      packets = packets.filter((p) => {
        if (p.caught) p.caught += dt;
        else p.y += p.vy * dt;
        p.phase += p.spin * dt;
        const gone = p.caught > 0.28;
        if (gone || p.y > h + p.size) return false;
        const x = p.x + Math.sin(p.phase * 0.9) * p.sway;
        const big = p.caught ? 1 + p.caught * 3 : 1;
        c.save();
        c.globalAlpha = p.caught ? 1 - p.caught / 0.28 : 1;
        c.translate(x, p.y);
        c.rotate(Math.sin(p.phase * 0.7) * 0.5);
        c.scale(big, big);
        c.drawImage(packet, (Math.floor(p.phase * 1.3) % 4) * each, 0, each, packet.naturalHeight, -p.size * 0.39, -p.size / 2, p.size * 0.78, p.size);
        c.restore();
        return true;
      });
      c.globalAlpha = 1;
    }
  };

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    owed += dt;
    while (owed >= STEP) {
      owed -= STEP;
      move(STEP);
    }
    draw(dt);
    raf = requestAnimationFrame(frame);
  };

  resize();
  // (it hangs still from the first picture on)
  for (let i = 0; i < 160; i++) move(STEP);
  clock = 0;
  raf = requestAnimationFrame(frame);

  const near = (r: Rope, x: number, y: number, within: number) => r.lift < 0.3 && r.knots.some((k) => Math.hypot(k.x - x, k.y - y) < within);
  return {
    tap: (x, y) => {
      const p = packets.find((p) => !p.caught && Math.hypot(p.x + Math.sin(p.phase * 0.9) * p.sway - x, p.y - y) < p.size * 0.85);
      if (p) {
        p.caught = 0.001;
        if (o.sound()) rustle();
        return "caught";
      }
      const r = ropes.find((r) => near(r, x, y, Math.max(44, gap * 2.4)));
      return r && start(r) ? "lit" : null;
    },
    push: (x, y, vx) => {
      for (const r of ropes)
        r.knots.forEach((k, i) => {
          if (i && Math.abs(k.y - y) < gap * 2.5 && Math.abs(k.x - x) < Math.max(30, gap * 1.8)) k.px -= Math.max(-14, Math.min(14, vx * 0.006));
        });
    },
    light: (all) => {
      const ready = ropes.filter((r) => r.state === "hangs" && r.lift < 0.02);
      const some = all ? ready : ready.slice(0, 1);
      return some.map(start).some(Boolean);
    },
    rain: (n) => {
      for (let i = 0; i < n; i++) packets.push({ x: w * rand(0.12, 0.88), y: -rand(30, 60 + n * 26), vy: rand(95, 165), sway: rand(6, 26), phase: rand(0, 6), spin: rand(1.6, 3.2), size: Math.min(74, Math.max(48, h * 0.11)), caught: 0 });
    },
    resize,
    stop: () => cancelAnimationFrame(raf),
  };
}
