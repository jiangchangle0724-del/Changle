/**
 * The sky over the table (放烟花): rockets climb from whoever sent them to where they pointed, and open
 * into a ball, a ring, a golden willow, a star or a heart in that person's colour, over the city and
 * again in its water. Everything a burst does follows from its age, so a burst is one path a colour and
 * not eighty: fifteen people can tap at once on a phone.
 */
export type Shape = "ball" | "ring" | "willow" | "star" | "heart";
export type Launch = { /** in the canvas's own CSS px */ from: [number, number]; to: [number, number]; color: string; shape?: Shape; /** 1: as big as they come here */ size?: number };
export type Sky = {
  launch: (l: Launch) => void;
  /** a finger drawing with a sparkler */
  glitter: (x: number, y: number) => void;
  resize: () => void;
  stop: () => void;
  /** how many are open just now */
  full: () => number;
};
type Opened = { x: number; y: number; color: string; size: number };

const GOLD = "#ffd36b";
const PALE = "#fff3dc";
/** seconds a rocket takes to climb */
const CLIMB = 0.62;
const FALL = 118;

type Rocket = Required<Omit<Launch, "shape">> & { shape: Shape; at: number; bend: number };
type Burst = { x: number; y: number; at: number; life: number; size: number; color: string; other: string; shape: Shape; drag: number; fall: number; width: number; vx: Float32Array; vy: Float32Array; seed: Float32Array };
type Glitter = { x: number; y: number; vx: number; vy: number; at: number; life: number };

const outline = (shape: Shape, t: number): [number, number] => {
  if (shape === "heart") {
    const a = t * Math.PI * 2;
    return [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16];
  }
  // a star: along its ten sides
  const k = t * 10;
  const i = Math.floor(k);
  const p = (n: number): [number, number] => {
    const r = n % 2 ? 0.42 : 1;
    const a = (n / 10) * Math.PI * 2 - Math.PI / 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const [ax, ay] = p(i);
  const [bx, by] = p(i + 1);
  return [ax + (bx - ax) * (k - i), ay + (by - ay) * (k - i)];
};

/** `water`: where the water begins, as a share of the height (nothing opens in it: it mirrors); `light`: a machine to go easy on; `onOpen`: each burst, as it opens. */
export function openSky(canvas: HTMLCanvasElement, { water, light = false, onOpen }: { water: number; light?: boolean; onOpen?: (b: Opened) => void }): Sky {
  const c = canvas.getContext("2d")!;
  let w = 1;
  let h = 1;
  let k = 1;
  const resize = () => {
    const box = canvas.getBoundingClientRect();
    // (the TV's stage is drawn at its own size and scaled to the screen)
    w = canvas.offsetWidth || box.width || 1;
    h = canvas.offsetHeight || box.height || 1;
    const dpr = Math.min(light ? 1.25 : 2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    k = Math.min(w, h * 0.9) / 390;
  };
  resize();

  /** 1: everything. A machine that can't keep up gets fewer sparks and shorter tails, within a second or so. */
  let rich = light ? 0.6 : 1;
  let slow = 0;
  let rockets: Rocket[] = [];
  let bursts: Burst[] = [];
  let glitters: Glitter[] = [];
  const glows = new Map<string, HTMLCanvasElement>();
  /** a soft round light; `hot`: white in the middle */
  const glow = (color: string, hot = true) => {
    const key = `${color}${hot}`;
    let g = glows.get(key);
    if (!g) {
      g = document.createElement("canvas");
      g.width = g.height = 128;
      const x = g.getContext("2d")!;
      const r = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, hot ? "#ffffff" : `${color}cc`);
      r.addColorStop(hot ? 0.12 : 0.2, hot ? color : `${color}99`);
      r.addColorStop(0.45, `${color}55`);
      r.addColorStop(1, `${color}00`);
      x.fillStyle = r;
      x.fillRect(0, 0, 128, 128);
      glows.set(key, g);
    }
    return g;
  };

  const open = (r: Rocket, at: number) => {
    const [x, y] = r.to;
    const outlined = r.shape === "star" || r.shape === "heart";
    const n = Math.round((outlined ? Math.max(0.7, rich) : rich) * (outlined ? 60 : r.shape === "willow" ? 72 : r.shape === "ring" ? 54 : 116));
    const vx = new Float32Array(n);
    const vy = new Float32Array(n);
    const seed = new Float32Array(n);
    const speed = (outlined ? 225 : r.shape === "willow" ? 215 : 265) * k * r.size;
    const tilt = Math.random() * Math.PI;
    for (let i = 0; i < n; i++) {
      seed[i] = Math.random();
      if (outlined) {
        const [ox, oy] = outline(r.shape, i / n);
        vx[i] = ox * speed;
        vy[i] = oy * speed;
        continue;
      }
      const a = (i / n) * Math.PI * 2 + seed[i] * 0.1;
      if (r.shape === "ring") {
        const px = Math.cos(a) * speed;
        const py = Math.sin(a) * speed * 0.34;
        vx[i] = px * Math.cos(tilt) - py * Math.sin(tilt);
        vy[i] = px * Math.sin(tilt) + py * Math.cos(tilt);
      } else {
        // (a shell round a looser heart)
        const v = speed * (i % 5 < 3 ? 0.9 + 0.1 * seed[i] : 0.18 + 0.62 * seed[i]);
        vx[i] = Math.cos(a) * v;
        vy[i] = Math.sin(a) * v;
      }
    }
    const gold = r.shape === "willow";
    bursts.push({ x, y, at, size: r.size, vx, vy, seed, shape: r.shape, color: gold ? GOLD : r.color, other: gold ? PALE : outlined ? r.color : Math.random() < 0.5 ? PALE : GOLD, life: gold ? 2.5 : outlined ? 1.7 : 1.55, drag: gold ? 1.5 : outlined ? 2.6 : 1.9, fall: (gold ? 1.5 : outlined ? 0.35 : 1) * FALL * k, width: (gold ? 1.8 : 2.4) * k });
    // (the oldest go early rather than the picture slow down)
    if (bursts.length > 8 + 18 * rich) bursts.shift();
    onOpen?.({ x, y, color: gold ? GOLD : r.color, size: r.size });
  };

  let raf = 0;
  let last = 0;
  const frame = (ms: number) => {
    const t = ms / 1000;
    const dt = Math.min(0.05, last ? t - last : 0.016);
    last = t;
    slow = dt > 0.026 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 18 && rich > 0.35) {
      rich = Math.max(0.35, rich - 0.2);
      slow = 0;
    }
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.clearRect(0, 0, w, h);
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    const shore = water * h;
    // its light on the water: from the far shore towards us, dimmer the higher it was
    const mirror = (x: number, y: number, r: number, color: string, alpha: number) => {
      const long = (h - shore) * 0.62;
      c.globalAlpha = alpha * (0.62 - 0.3 * Math.min(1, (shore - y) / shore));
      c.drawImage(glow(color, false), 0, 64, 128, 64, x - r * 0.75, shore, r * 1.5, long);
    };

    rockets = rockets.filter((r) => {
      const p = (t - r.at) / CLIMB;
      if (p < 0) return true;
      if (p >= 1) {
        open(r, t);
        return false;
      }
      const at = (q: number): [number, number] => {
        const e = 1 - (1 - q) * (1 - q);
        return [r.from[0] + (r.to[0] - r.from[0]) * e + Math.sin(q * Math.PI) * r.bend, r.from[1] + (r.to[1] - r.from[1]) * e];
      };
      const [x, y] = at(p);
      const [tx, ty] = at(Math.max(0, p - 0.16));
      const tail = c.createLinearGradient(x, y, tx, ty);
      tail.addColorStop(0, PALE);
      tail.addColorStop(0.3, r.color);
      tail.addColorStop(1, `${r.color}00`);
      c.globalAlpha = 1;
      c.strokeStyle = tail;
      c.lineWidth = 3 * k;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(tx, ty);
      c.stroke();
      c.globalAlpha = 0.8;
      const s = 30 * k;
      c.drawImage(glow(r.color), x - s / 2, y - s / 2, s, s);
      return true;
    });

    bursts = bursts.filter((b) => {
      const age = t - b.at;
      if (age >= b.life) return false;
      const left = 1 - age / b.life;
      if (age < 0.55) {
        const q = age / 0.55;
        const r = (110 + 190 * q) * k * b.size;
        c.globalAlpha = (1 - q) * (1 - q) * 0.95;
        c.drawImage(glow(b.color), b.x - r, b.y - r, r * 2, r * 2);
      }
      mirror(b.x, b.y, 120 * k * b.size, b.color, Math.min(1, left * 1.6));
      // where a spark is `s` seconds after it opened: thrown out, held back by the air, drawn down
      const out = (s: number) => (1 - Math.exp(-b.drag * s)) / b.drag;
      const drop = (s: number) => (b.fall * (s - out(s))) / b.drag;
      const dying = left < 0.42;
      const alight = (i: number) => !dying || Math.sin((t * 21 + b.seed[i] * 40) * (1 + b.seed[i])) <= left * 2.6; // (near the end they flicker, each in its own time)
      const streaks = (behind: number, of: (i: number) => boolean) => {
        const back = Math.max(0, age - behind);
        const [o1, d1, o0, d0] = [out(age), drop(age), out(back), drop(back)];
        c.beginPath();
        for (let i = 0; i < b.vx.length; i++) {
          if (!of(i) || !alight(i)) continue;
          c.moveTo(b.x + b.vx[i] * o1, b.y + b.vy[i] * o1 + d1);
          c.lineTo(b.x + b.vx[i] * o0, b.y + b.vy[i] * o0 + d0);
        }
        c.stroke();
      };
      const other = (i: number) => i % 5 === 3;
      const tail = b.shape === "willow" ? 0.42 : b.shape === "ball" ? 0.3 : 0.13;
      const fade = Math.min(1, left * 1.7);
      // a long faint tail, a bright short one in it, and a white-hot tip while it's young
      c.lineWidth = b.width * (0.4 + 0.6 * left);
      if (rich > 0.5) {
        c.globalAlpha = fade * 0.42;
        c.strokeStyle = b.color;
        streaks(tail, (i) => !other(i));
        c.strokeStyle = b.other;
        streaks(tail, other);
      }
      c.strokeStyle = b.other;
      c.globalAlpha = fade;
      streaks(tail * 0.3, other);
      c.strokeStyle = b.color;
      streaks(tail * 0.3, (i) => !other(i));
      if (left > 0.35) {
        c.globalAlpha = (left - 0.35) * 1.5;
        c.strokeStyle = PALE;
        c.lineWidth = b.width * 1.25;
        streaks(0.02, () => true);
      }
      return true;
    });

    if (glitters.length) {
      c.strokeStyle = GOLD;
      c.lineWidth = 1.6 * k;
      for (const g of glitters) {
        g.vy += 420 * k * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        c.globalAlpha = Math.max(0, 1 - (t - g.at) / g.life);
        c.beginPath();
        c.moveTo(g.x, g.y);
        c.lineTo(g.x - g.vx * 0.03, g.y - g.vy * 0.03);
        c.stroke();
      }
      glitters = glitters.filter((g) => t - g.at < g.life);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  const SHAPES: Shape[] = ["ball", "ball", "ball", "ring", "willow", "star"];
  return {
    launch({ from, to, color, shape, size = 1 }) {
      const y = Math.min(to[1], water * h - 60 * k);
      rockets.push({ from, to: [to[0], y], color, size, shape: shape ?? SHAPES[Math.floor(Math.random() * SHAPES.length)], at: performance.now() / 1000, bend: (Math.random() - 0.5) * 26 * k });
    },
    glitter(x, y) {
      const at = performance.now() / 1000;
      for (let i = 0; i < 3 && glitters.length < 160; i++) glitters.push({ x, y, at, vx: (Math.random() - 0.5) * 190 * k, vy: (Math.random() - 0.75) * 190 * k, life: 0.35 + Math.random() * 0.4 });
    },
    resize,
    full: () => bursts.length,
    stop() {
      cancelAnimationFrame(raf);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
