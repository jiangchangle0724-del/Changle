import { BULBS, NEAR_R, OUTER, smearOf, type Extra, type Look, type Painter, type Show } from "./engine";
import { enamel, NO_SPOT, towardWords, wordsAt, type Spot } from "./face";
import type { Ring } from "../../shared/wheelSpin";

/**
 * 命运转盘 drawn flat, on a 2D canvas: the same wheel, the same size, in the same place as the one in
 * 3D (world.ts). It is there from the first moment, while three.js is still on its way, and it stays
 * on a phone without a graphics chip to spare. Lengths are in disc radii, from the middle of the hub.
 */

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const PIVOT = 1.135;
const ARM = PIVOT - 1;
const BULB_R = 1.092;
/** up close: the hub this far down the screen (as the 3D's eye sees it) */
const NEAR_Y = 0.768;

const layer = (size: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!);
  return c;
};

/** A soft round spot of one colour. */
const spot = (rgb: string, stops: [number, number][], size = 96) =>
  layer(size, (g) => {
    const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [at, a] of stops) r.addColorStop(at, `rgba(${rgb},${a})`);
    g.fillStyle = r;
    g.fillRect(0, 0, size, size);
  });

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",");

/** The flapper: a drop hanging from its pin (y down). */
function drop(g: CanvasRenderingContext2D, w: number, up: number, down: number) {
  g.beginPath();
  g.moveTo(0, down);
  g.bezierCurveTo(w * 0.3, down * 0.97, w * 0.99, down * 0.2, w, -up * 0.1);
  g.bezierCurveTo(w, -up * 0.72, w * 0.56, -up, 0, -up);
  g.bezierCurveTo(-w * 0.56, -up, -w, -up * 0.72, -w, -up * 0.1);
  g.bezierCurveTo(-w * 0.99, down * 0.2, -w * 0.3, down * 0.97, 0, down);
  g.closePath();
}

/** `bare`: only the wheel, nothing behind it (the little ones in the shop). */
export function createFlat(canvas: HTMLCanvasElement, bare = false): Painter {
  const g = canvas.getContext("2d")!;
  let W = 1;
  let H = 1;
  let ratio = 1;
  let px = 0;
  let py = 0;
  let pr = 1;
  let gel = "#5b9bff";
  let face: HTMLCanvasElement | null = null;
  let ring: Ring | null = null;
  let tint: readonly string[] = [];
  let toys: readonly Spot[] = [];
  let hosts: (HTMLImageElement | null)[] = [null, null];
  let pop: CanvasImageSource | null = null;
  /** where the eye drifts to, once a slice has landed (radii) */
  let over = 0;
  const glows = new Map<string, HTMLCanvasElement>();
  const glowOf = (hex: string) => {
    let c = glows.get(hex);
    if (!c) glows.set(hex, (c = spot(rgb(hex), [[0, 0.95], [0.42, 0.5], [0.7, 0.14], [1, 0]], 256)));
    return c;
  };
  const halo = ["255,240,196", "255,209,228", "201,236,255", "255,240,196"].map((c) => spot(c, [[0, 1], [0.16, 0.5], [0.42, 0.13], [1, 0]]));
  const lamps = ["255,95,162", "255,184,46", "49,185,255", "176,114,255", "255,140,66", "46,211,217"].map((c) => spot(c, [[0, 0.42], [0.66, 0.56], [0.82, 0.4], [1, 0]]));
  const LAMPS = 18;
  const lampAt = Array.from({ length: LAMPS }, (_, i) => {
    const a = i * 2.39996 + 0.7;
    const r = 1.2 + 1.6 * Math.sqrt((i + 0.5) / LAMPS);
    return { x: r * Math.cos(a) * 0.95, y: r * Math.sin(a) * 1.35, s: 0.12 + 0.34 * (((i * 7) % 11) / 11), p: i * 1.7 };
  });
  type Bit = { x: number; y: number; vx: number; vy: number; r: number; vr: number; s: number; life: number; full: number; c: string };
  const flying: Bit[] = [];
  /** the end of the night, while it is on */
  let extra: Extra | null = null;
  let now: Show | null = null;

  /** gold as it catches the lamp above: light at the top left, a glint at the bottom right */
  const gold = () => {
    const stops: [number, string][] = [[0, "#ffdf8e"], [0.09, "#c17c22"], [0.24, "#8a4c12"], [0.38, "#ffcf6b"], [0.5, "#b06a1a"], [0.62, "#ffe9ae"], [0.76, "#a55f17"], [0.88, "#fff3cf"], [1, "#ffdf8e"]];
    const c = typeof g.createConicGradient === "function" ? g.createConicGradient(-Math.PI / 2, 0, 0) : g.createLinearGradient(-1, -1, 1, 1);
    for (const [at, col] of stops) c.addColorStop(at, col);
    return c;
  };
  const circle = (r: number, a0 = 0, a1 = TAU) => {
    g.beginPath();
    g.arc(0, 0, r, a0, a1);
  };

  /* the light behind, and the party out of focus */
  const backdrop = (look: Look) => {
    g.globalAlpha = Math.min(1, look.glow);
    g.drawImage(glowOf(look.glowOf === null ? gel : (tint[look.glowOf] ?? gel)), -2.35, -2.35, 4.7, 4.7);
    for (let i = 0; i < LAMPS; i++) {
      const l = lampAt[i];
      g.globalAlpha = 0.2 + 0.08 * Math.sin(look.t * 0.5 + l.p * 2);
      g.drawImage(lamps[i % lamps.length], l.x + 0.1 * Math.sin(look.t * 0.11 + l.p) - l.s / 2, l.y + 0.08 * Math.cos(look.t * 0.09 + l.p * 1.3) - l.s / 2, l.s, l.s);
    }
  };

  return {
    resize(w, h, dpr) {
      W = w;
      H = h;
      ratio = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    },
    place(x, y, r) {
      px = x;
      py = y;
      pr = r;
    },
    setGel(hex) {
      gel = hex;
    },
    setFace(source, rg, colors, spots) {
      face = source;
      ring = rg;
      tint = colors;
      toys = spots;
    },
    setHost(front, up) {
      hosts = [front, up];
    },
    setPop(img) {
      pop = img;
    },
    sparks(c, n, power) {
      for (let i = 0; i < n && flying.length < 60; i++) {
        const a = Math.PI * (1.1 + 0.8 * Math.random());
        const v = power * (0.5 + 0.8 * Math.random());
        flying.push({ x: (Math.random() - 0.5) * 0.08, y: -0.98, vx: Math.cos(a) * v, vy: -Math.sin(a) * v - power * 0.9, r: Math.random() * 6, vr: (Math.random() - 0.5) * 16, s: 0.018 + Math.random() * 0.028, life: 0, full: 0.7 + Math.random() * 0.8, c: i % 3 === 0 ? "#fff4cf" : c });
      }
    },
    open(show) {
      if (show === now) return;
      now = show;
      extra?.dispose();
      extra = null;
      if (!show) return;
      void import("./finale/plain")
        .then((m) => {
          if (now === show) extra = m.stage({ g, ratio: () => ratio, size: () => ({ W, H, px, py, pr }), host: () => hosts[0] }, show);
        })
        .catch(() => {});
    },
    render(look, dt) {
      const k = look.near;
      const at = (a: number, b: number) => a + (b - a) * k;
      const lay = extra?.lay?.();
      const R = at(pr / OUTER, H * NEAR_R) * (lay?.size ?? 1);
      const mid = 0.5 - 0.25 * look.aside;
      if (look.lit && ring) over = towardWords(ring.mid[look.lit.i] ?? 0, toys[look.lit.i] ?? NO_SPOT, look.turned, (W * mid) / (H * NEAR_R));
      const cx = at(px, W * mid - over * look.drift * R);
      const cy = at(py, H * NEAR_Y) + (lay?.down ?? 0);
      const base = (tall = 1) => g.setTransform(ratio * R, 0, 0, ratio * R * tall, cx * ratio, cy * ratio);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, canvas.width, canvas.height);

      base();
      if (!bare) backdrop(look);
      g.globalAlpha = 1;
      if (lay) base(lay.tall);

      /* the disc */
      const metal = gold();      const facing = Math.cos(look.flip * Math.PI);
      g.fillStyle = "#140d38";
      circle(1.03);
      g.fill();
      g.save();
      g.scale(Math.max(0.001, Math.abs(facing)), 1);
      g.rotate(look.turned * DEG);
      if (face) {
        g.drawImage(face, -1, -1, 2, 2);
        // turning fast, it smears along the turn: the same picture again a little before and after, thinner each time
        const smear = smearOf(look.speed) * DEG;
        if (smear > 0.02)
          for (const [k, a] of [[-0.45, 0.5], [0.45, 0.34], [-0.2, 0.25], [0.2, 0.2]]) {
            g.save();
            g.rotate(smear * k);
            g.globalAlpha = a;
            g.drawImage(face, -1, -1, 2, 2);
            g.restore();
          }
      }
      if (ring && ring.peg.length > 1) {
        const lit = look.lit;
        if (lit && lit.k > 0 && lit.i < ring.mid.length) {
          // the slice that landed stays, the others go down
          const a0 = (ring.mid[lit.i] - ring.wide[lit.i] / 2 - 90) * DEG;
          const a1 = a0 + ring.wide[lit.i] * DEG;
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, 1, a1, a0 + TAU);
          g.closePath();
          g.fillStyle = `rgba(9,5,28,${0.66 * lit.k})`;
          g.fill();
          const slice = () => {
            g.beginPath();
            g.moveTo(0, 0);
            g.arc(0, 0, 1, a0, a1);
            g.closePath();
          };
          if (pop && look.pop > 0 && toys[lit.i]) {
            // where the toy was, once it has jumped off: the slice's own enamel, up to the words
            const t = toys[lit.i];
            const a = wordsAt(ring.mid[lit.i], t, look.turned) * DEG;
            g.globalAlpha = Math.min(1, look.pop * 5);
            g.save();
            slice();
            g.clip();
            circle(t.y + t.d / 2 + 0.008);
            g.clip();
            g.beginPath();
            g.arc(t.y * Math.sin(a), -t.y * Math.cos(a), t.d * 0.74, 0, TAU);
            g.fillStyle = enamel(g, tint[lit.i] ?? "#ffffff");
            g.fill();
            g.restore();
            g.globalAlpha = 1;
          }
          // (brighter, and the ink stays ink)
          slice();
          g.globalCompositeOperation = "overlay";
          g.fillStyle = `rgba(255,255,255,${0.34 * lit.k})`;
          g.fill();
          g.globalCompositeOperation = "source-over";
        }
        for (const p of ring.peg) {
          g.save();
          g.rotate(p * DEG);
          g.fillStyle = "#7d4512";
          g.fillRect(-0.0085, -0.985, 0.017, 0.8);
          g.fillStyle = "#f3b84e";
          g.fillRect(-0.0055, -0.985, 0.009, 0.8);
          g.restore();
        }
      }
      g.restore();
      // the frame's and the hub's shadows on the disc
      const shade = g.createRadialGradient(0.03, 0.05, 0.84, 0, 0, 1);
      shade.addColorStop(0, "rgba(6,3,20,0)");
      shade.addColorStop(1, "rgba(6,3,20,.5)");
      g.fillStyle = shade;
      circle(1);
      g.fill();
      const under = g.createRadialGradient(0.02, 0.05, 0.14, 0.02, 0.05, 0.33);
      under.addColorStop(0, "rgba(6,3,20,.5)");
      under.addColorStop(1, "rgba(6,3,20,0)");
      g.fillStyle = under;
      circle(0.36);
      g.fill();
      g.strokeStyle = metal;
      g.lineWidth = 0.03;
      circle(1);
      g.stroke();
      if (ring && ring.peg.length > 1 && Math.abs(facing) > 0.98) {
        for (const p of ring.peg) {
          const a = (p + look.turned) * DEG;
          const x = Math.sin(a);
          const y = -Math.cos(a);
          g.fillStyle = "#8a4c12";
          g.beginPath();
          g.arc(x, y + 0.004, 0.024, 0, TAU);
          g.fill();
          g.fillStyle = "#ffcf6b";
          g.beginPath();
          g.arc(x - 0.002, y - 0.002, 0.019, 0, TAU);
          g.fill();
          g.fillStyle = "#fff6dc";
          g.beginPath();
          g.arc(x - 0.006, y - 0.007, 0.0065, 0, TAU);
          g.fill();
        }
      }

      /* the frame and its bulbs */
      g.strokeStyle = "#ff5fa2";
      g.lineWidth = 0.013;
      circle(1.183);
      g.stroke();
      g.strokeStyle = "rgba(255,95,162,.28)";
      g.lineWidth = 0.05;
      circle(1.19);
      g.stroke();
      const lac = g.createLinearGradient(0, -1.16, 0, 1.16);
      lac.addColorStop(0, "#4a2fae");
      lac.addColorStop(0.3, "#2c1a74");
      lac.addColorStop(0.75, "#241463");
      lac.addColorStop(1, "#3b2596");
      g.strokeStyle = lac;
      g.lineWidth = 0.125;
      circle(1.093);
      g.stroke();
      g.strokeStyle = metal;
      g.lineWidth = 0.028;
      for (const r of [1.034, 1.153]) {
        circle(r);
        g.stroke();
      }
      for (let i = 0; i < BULBS; i++) {
        const a = (i / BULBS) * TAU;
        const x = BULB_R * Math.sin(a);
        const y = -BULB_R * Math.cos(a);
        const v = look.bulbs[i];
        g.fillStyle = "#c98a35";
        g.beginPath();
        g.arc(x, y, 0.0275, 0, TAU);
        g.fill();
        g.fillStyle = `rgb(${Math.min(255, 105 + 160 * v)},${Math.min(255, 88 + 165 * v)},${Math.min(255, 96 + 130 * v)})`;
        g.beginPath();
        g.arc(x, y, 0.0205, 0, TAU);
        g.fill();
        g.globalAlpha = Math.min(1, 0.62 * v);
        g.drawImage(halo[i % halo.length], x - 0.125, y - 0.125, 0.25, 0.25);
        g.globalAlpha = 1;
      }

      /* the hub, with 骰子团子 on it */
      const cap = g.createRadialGradient(-0.05, -0.08, 0.01, 0, 0, 0.19);
      cap.addColorStop(0, "#6a4be0");
      cap.addColorStop(0.5, "#33208a");
      cap.addColorStop(1, "#1d1056");
      g.fillStyle = cap;
      circle(0.19);
      g.fill();
      g.strokeStyle = metal;
      g.lineWidth = 0.034;
      circle(0.193);
      g.stroke();
      const up = lay && lay.tall < 0.97;
      if (!up) hosts.forEach((img, i) => {
        // (looking up comes over looking ahead, which goes once it is covered: never see-through)
        const alpha = i ? look.up : look.up < 0.97 || !hosts[1] ? 1 : 0;
        if (!img || !img.complete || !img.naturalWidth || alpha < 0.01) return;
        const size = (i ? 0.95 : 0.976) * at(1, 1.02);
        g.save();
        g.globalAlpha = alpha;
        g.translate(0, at(0.158, 0.306));
        g.rotate(-look.lean);
        g.scale(1 + look.squash * 0.5, 1 - look.squash);
        g.drawImage(img, -size / 2, -size * 0.706, size, size);
        g.restore();
      });

      /* the flapper */
      g.save();
      if (up) g.globalAlpha = 0;
      g.translate(0, -PIVOT);
      g.fillStyle = "rgba(6,3,20,.3)";
      g.beginPath();
      g.ellipse(0.02, 0.1, 0.09, 0.15, 0, 0, TAU);
      g.fill();
      g.rotate(-Math.atan2(look.bend * DEG, ARM));
      drop(g, 0.09, 0.094, 0.2);
      const rim = g.createLinearGradient(-0.09, -0.09, 0.09, 0.2);
      rim.addColorStop(0, "#ffe6a6");
      rim.addColorStop(0.45, "#c98a2c");
      rim.addColorStop(1, "#8a4c12");
      g.fillStyle = rim;
      g.fill();
      drop(g, 0.073, 0.077, 0.172);
      const white = g.createLinearGradient(-0.06, 0, 0.07, 0.04);
      white.addColorStop(0, "#ffffff");
      white.addColorStop(1, "#dccff0");
      g.fillStyle = white;
      g.fill();
      g.fillStyle = "#b0701f";
      g.beginPath();
      g.arc(0, 0, 0.031, 0, TAU);
      g.fill();
      g.fillStyle = "#ff3f86";
      g.beginPath();
      g.arc(0, 0, 0.018, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.75)";
      g.beginPath();
      g.arc(-0.006, -0.007, 0.005, 0, TAU);
      g.fill();
      g.restore();

      /* the toy that jumps off its slice */
      if (pop && look.pop > 0.001) {
        const p = look.pop;
        const t = toys[look.lit?.i ?? 0] ?? NO_SPOT;
        const s = (t.d + (0.52 - t.d) * p) / (1 - 0.3 * p);
        const y = t.y + (at(0.38, 0.33) - t.y) * p;
        g.globalAlpha = Math.min(1, p * 6);
        g.drawImage(pop, -s / 2, -y - s / 2, s, s);
        g.globalAlpha = 1;
      }

      for (let i = flying.length - 1; i >= 0; i--) {
        const b = flying[i];
        b.life += dt;
        if (b.life >= b.full) {
          flying.splice(i, 1);
          continue;
        }
        b.vy += 3.4 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.r += b.vr * dt;
        const s = b.s * (1 - (b.life / b.full) ** 3);
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.r);
        g.scale(1, Math.abs(Math.cos(b.r * 1.7)));
        g.fillStyle = b.c;
        g.fillRect(-s / 2, -s * 0.31, s, s * 0.62);
        g.restore();
      }
      extra?.draw(look, dt);
    },
    busy: () => flying.length > 0,
    dispose() {
      now = null;
      extra?.dispose();
      extra = null;
      canvas.width = canvas.height = 0;
    },
  };
}
