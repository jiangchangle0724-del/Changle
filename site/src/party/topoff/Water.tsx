import { useEffect, useRef, type RefObject } from "react";
import { reduced } from "../../lib/motion";
import { GLASSES, type Glass, type Side } from "../../shared/topoff/rules";
import { screenTurn } from "../sensors";
import type { Cup } from "./cup";
import { Flow, Shore, WET } from "./flow";

/** how finely the water is cut up, and on a phone that a picture takes longer than SLOW_MS */
const CELLS = [1300, 600];
const SLOW_MS = 7;
/** a small picture of a glass, two of them at once: a cell is this big on it (px²), and there are so many at most and at least */
const FAR_CELL = 90;
const FAR_CELLS = [850, 420, 240];
const FAR_SLOW_MS = 3.5;
/** the emptier a glass, the further it leans before it runs over: so full it stands (rules.ts says how far) */
const fullOf = (glass: Glass) => 1 - Math.tan(GLASSES[glass].dry * (Math.PI / 180));

/** What the picture asks of a glass: this phone's own (cup.ts), or one on somebody else's head (far.ts). */
export type Held = Pick<Cup, "listening" | "felt" | "left" | "danger" | "pull">;

/**
 * The whole screen is the glass. The water in it runs to whichever side of the phone is lowest, by its sensors (cup.ts,
 * flow.ts), and over that side when it is too low; lying level it stands even. How much is left is said in figures too,
 * for anybody across the room: night-colored in the water, light outside it. `far`: a small picture of such a phone.
 * `onSpill` is told where each drop goes over (shares of the glass) and which way.
 */
export function Water({ cup, side, glass, label, far = false, onSpill }: { cup: RefObject<Held>; side: Side; glass: Glass; label: string; far?: boolean; onSpill?: (x: number, y: number, way: { x: number; y: number }) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ side, glass, onSpill });
  now.current = { side, glass, onSpill };
  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const token = (k: string) => css.getPropertyValue(`--${k}`).trim();
    const [night, moon, pink, mint, stop] = ["color-bg", "color-text", "gel-pink", "gel-mint", "stop"].map((k) => rgb(g, token(k)));
    const display = token("font-display");
    const calm = reduced();
    const [cells, slow] = far ? [FAR_CELLS.map((n) => Math.min(n, Math.max(FAR_CELLS[1], (el.clientWidth * el.clientHeight) / FAR_CELL))), FAR_SLOW_MS] : [CELLS, SLOW_MS];
    let w = 0;
    let h = 0;
    const size = () => {
      const k = Math.min(2, window.devicePixelRatio || 1);
      w = Math.round(el.clientWidth * k);
      h = Math.round(el.clientHeight * k);
      if (el.width !== w || el.height !== h) [el.width, el.height] = [w, h];
    };
    const watch = new ResizeObserver(size);
    watch.observe(el);
    size();

    let flow: Flow | null = null;
    let shore: Shore;
    let fine = 0;
    let cost = 0;
    let askew = 0;
    let shown = cup.current.left;
    let deep = 0;
    const fizz = Array.from({ length: 24 }, (_, i) => ({ x: 0, y: 0, r: 2 + ((i * 7) % 5) * 0.9, age: 1, life: 0 }));
    let froth: { x: number; y: number; r: number; age: number }[] = [];
    const began = performance.now();
    let last = began;
    let frame = 0;

    const draw = (t: number) => {
      frame = requestAnimationFrame(draw);
      const c = cup.current;
      // (the first picture waits for the phone to say how it is held)
      if (!w || !h || (!flow && c.listening && !c.felt && t - began < 400)) return;
      const start = performance.now();
      const dt = Math.min(0.033, Math.max(0.001, (t - last) / 1000));
      last = t;
      const { side: s, glass: size, onSpill: tell } = now.current;
      const pull = c.pull(dt, calm);
      shown += (c.left - shown) * Math.min(1, dt * 9);
      const share = fullOf(size) * shown;

      // the glass is the phone itself: when the page turns round in it, the water stays where it is
      const turn = far ? 0 : screenTurn() * (Math.PI / 180);
      const [cos, sin] = [Math.round(Math.cos(turn)), Math.round(Math.sin(turn))];
      const [wide, high] = sin ? [h, w] : [w, h];
      askew = flow && Math.abs(Math.log((wide * flow.ny) / (high * flow.nx))) > 0.2 ? askew + 1 : 0;
      if (!flow || askew > 20) {
        flow = new Flow(wide, high, cells[fine]);
        flow.fill(share, pull);
        shore = new Shore(flow);
        shore.look();
        askew = 0;
      }
      const { nx, ny } = flow;
      const [kx, ky] = [wide / nx, high / ny];
      /** a pixel of a phone 390 wide, in cells */
      const px = Math.min(wide, high) / 390 / kx;

      flow.step(dt, pull);
      const force = Math.hypot(pull.x, pull.y);
      const way = force > 0.02 ? { x: pull.x / force, y: pull.y / force } : { x: 0, y: 1 };
      const lean = Math.min(1, force / 0.5);
      const over = flow.n - Math.round(share * flow.room);
      if (over < 0) flow.more(-over);
      // (it froths where it goes over)
      else
        flow.spill(over, way.x, way.y, (x, y) => {
          if (froth.length < 160) froth.push({ x, y, r: 2.5 + Math.random() ** 2 * 9, age: 0 });
          tell?.(x / nx, y / ny, way);
        });
      shore.look(calm ? 0.3 : 0.6);

      // from cells, in the phone's own axes, to the page
      const [ox, oy] = [cos < 0 || sin < 0 ? w : 0, cos < 0 || sin > 0 ? h : 0];
      const inGlass = (x = 0, y = 0) => g.setTransform(cos * kx, -sin * kx, sin * ky, cos * ky, ox + cos * kx * x + sin * ky * y, oy - sin * kx * x + cos * ky * y);
      const onPage = () => g.setTransform(1, 0, 0, 1, 0, 0);
      const dot = (x: number, y: number, r: number) => {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      };
      const line = new Path2D();
      shore.draw(line);
      const juice = s === "pink" ? pink : mint;
      onPage();
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, w, h);

      // the water: darker where it is deep, light at its surface
      inGlass();
      let [top, foot] = [Infinity, -Infinity];
      for (let i = 0; i < flow.n; i += 3) {
        const at = flow.x[i] * way.x + flow.y[i] * way.y;
        if (at < top) top = at;
        if (at > foot) foot = at;
      }
      if (flow.n) deep += (foot - top - deep) * (deep ? Math.min(1, dt * 6) : 1);
      /** from the middle to the wall on the low side */
      const edge = Math.min(nx / 2 / Math.max(1e-3, Math.abs(way.x)), ny / 2 / Math.max(1e-3, Math.abs(way.y)));
      const out = lean * 2 * ny;
      const from = Math.max(0, out - edge);
      const [bx, by] = [nx / 2 + way.x * out, ny / 2 + way.y * out];
      const body = g.createRadialGradient(bx, by, from, bx, by, from + Math.max(1, deep * (0.5 + 0.5 * lean)));
      body.addColorStop(0, ink(mix(juice, night, 0.14 + 0.24 * lean)));
      body.addColorStop(1, ink(juice));
      g.fillStyle = body;
      g.fill(line);
      // (a drop on its own, small or big)
      for (let i = 0; i < flow.n; i++) if (flow.at(flow.x[i], flow.y[i]) < WET && shore.at(flow.x[i], flow.y[i]) < 0.3) dot(flow.x[i], flow.y[i], (1.6 + 6.4 * ((i * 0.618) % 1) ** 2) * px);

      g.globalCompositeOperation = "source-atop";
      // about to run over: the side it will go over glows (by way of a light tone: red straight into mint is mud)
      if (c.danger > 0.02) {
        const [ex, ey] = [nx / 2 + way.x * edge, ny / 2 + way.y * edge];
        const reach = (26 + 78 * c.danger) * px;
        const hot = Math.min(1, c.danger * 1.6);
        const glow = g.createLinearGradient(ex, ey, ex - way.x * reach, ey - way.y * reach);
        glow.addColorStop(0, ink(stop, hot));
        glow.addColorStop(0.4, ink(mix(juice, moon, 0.55), hot * 0.85));
        glow.addColorStop(1, ink(juice, 0));
        g.fillStyle = glow;
        g.fillRect(0, 0, nx, ny);
      }
      // light along the surface
      g.lineJoin = "round";
      for (const [a, wide] of [[0.2, 19], [0.55, 6.5]]) {
        g.strokeStyle = `rgba(255, 255, 255, ${a})`;
        g.lineWidth = wide * px;
        g.stroke(line);
      }
      // bubbles on their way up, whichever way that is now
      g.fillStyle = "rgba(255, 255, 255, 0.42)";
      for (const b of fizz) {
        b.age += dt;
        if (b.age > b.life || flow.at(b.x, b.y) < WET) {
          if (!flow.n) continue;
          const i = Math.floor(Math.random() * flow.n);
          [b.x, b.y, b.age, b.life] = [flow.x[i], flow.y[i], 0, 1.6 + Math.random() * 3];
        }
        const [u, v] = flow.speed(b.x, b.y);
        const rise = calm ? 0 : (40 + 16 * b.r) * px * lean;
        b.x += (u * 0.9 - way.x * rise) * dt;
        b.y += (v * 0.9 - way.y * rise) * dt;
        const k = Math.sin((b.age / b.life) ** 0.7 * Math.PI);
        g.globalAlpha = Math.max(0, k);
        dot(b.x, b.y, b.r * (0.4 + 0.6 * k) * px);
      }
      for (const f of froth) {
        f.age += dt / 0.5;
        f.x += way.x * 65 * px * dt;
        f.y += way.y * 65 * px * dt;
        g.globalAlpha = Math.max(0, Math.min(1, 1.6 * (1 - f.age)));
        dot(f.x, f.y, f.r * (0.5 + f.age) * px);
      }
      froth = froth.filter((f) => f.age < 1);
      g.globalAlpha = 1;

      const figures = (color: string) => {
        const tall = Math.min(w * 0.36, h * 0.24);
        g.fillStyle = color;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.font = `900 ${tall}px ${display}`;
        g.fillText(String(Math.round(shown * GLASSES[size].ml)), w / 2, h * 0.42);
        g.font = `800 ${tall * 0.24}px ${display}`;
        g.fillText("ml", w / 2, h * 0.42 + tall * 0.62);
      };
      onPage();
      figures(ink(night));
      // and behind all that: its far side, a little higher, and the figures where there is no water
      g.globalCompositeOperation = "destination-over";
      inGlass(-way.x * 9 * lean * px, -way.y * 9 * lean * px);
      g.fillStyle = ink(juice, 0.45);
      g.fill(line);
      onPage();
      figures(ink(moon));

      cost += (performance.now() - start - cost) * 0.03;
      if (cost > slow && fine < cells.length - 1) {
        fine++;
        cost = 0;
        flow = null;
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [cup, far]);
  return <canvas ref={canvas} className="tio-water" role="img" aria-label={label} />;
}

type RGB = [number, number, number];
/** A color token as numbers: a canvas reads any way of writing one. */
function rgb(g: CanvasRenderingContext2D, token: string): RGB {
  g.fillStyle = "#000";
  g.fillStyle = token;
  const s = String(g.fillStyle);
  if (s[0] === "#") return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;
  return (s.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 3).map((x) => Number(x) * (s.startsWith("color") ? 255 : 1)) as RGB;
}
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const ink = (c: RGB, a = 1) => `rgba(${c.map(Math.round).join(", ")}, ${a})`;
