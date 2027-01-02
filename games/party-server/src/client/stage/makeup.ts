// A face's picture, painted on the page once when a teacher's dressed: skin that's redder on the cheeks, the nose
// and the ears, a mole, a few freckles, brows hair by hair, what's on the lids, a line along the lashes, lips.
// Everything is placed in metres on the face as you look at it, from the point between the eyes (HeadFile.map
// says where that is in the picture), so it sits on the lids and lips wherever those are modelled.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import type { HeadFile, Line } from "./head";

export interface Makeup {
  skin: string;
  /** the brows' and the lashes' colour, how thick the brows are (1), and how much they arch */
  brow: string;
  browed?: number;
  arch?: number;
  lips: readonly [color: string, much: number];
  shadow?: readonly [color: string, much: number];
  /** the line along the lashes: how much (0 to 1), and how far it runs on past the corner (m) */
  liner?: readonly [much: number, wing: number];
  blush?: readonly [color: string, much: number];
  /** the scalp under the hair, and where it starts: [degrees from the front, m up from between the eyes]... */
  hair?: string;
  hairline?: readonly (readonly [number, number])[];
  gems?: string;
  freckles?: number;
}

type P = readonly [number, number];
const SIZE = 1024;
/** numbers that are the same every time */
function dice(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rgba = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
const blend = (a: string, b: string, k: number) => {
  const c = (i: number) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0");
  return `#${c(1)}${c(3)}${c(5)}`;
};
const times = (a: string, r: number, g: number, b: number) => {
  const c = (i: number, k: number) => Math.min(255, Math.round(parseInt(a.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0");
  return `#${c(1, r)}${c(3, g)}${c(5, b)}`;
};

export function paintFace(h: HeadFile, m: Makeup, size = SIZE, canvas: HTMLCanvasElement = document.createElement("canvas")): HTMLCanvasElement {
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const [x0, x1, nx] = h.map.x;
  const [y0, y1, ny] = h.map.y;
  const uv = h.map.uv;
  /** where a point of the face is on the picture */
  const at = (x: number, y: number): [number, number] => {
    const fx = Math.min(nx - 1.001, Math.max(0, ((x - x0) / (x1 - x0)) * (nx - 1)));
    const fy = Math.min(ny - 1.001, Math.max(0, ((y - y0) / (y1 - y0)) * (ny - 1)));
    const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
    const g = (k: number) => {
      const q = (p: number, r: number) => uv[(r * nx + p) * 2 + k]!;
      return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
    };
    return [g(0) * size, (1 - g(1)) * size];
  };
  /** pixels to a metre about there */
  const scale = (x: number, y: number) => {
    const [a, b] = at(x, y), [p, q] = at(x + 0.002, y), [r, s] = at(x, y + 0.002);
    return (Math.hypot(p - a, q - b) + Math.hypot(r - a, s - b)) / 0.004;
  };
  const PX = scale(0.02, 0);
  const soft = (x: number, y: number, rx: number, ry: number, color: string, a: number, turn = 0) => {
    const [px, py] = at(x, y);
    c.save();
    c.translate(px, py);
    c.rotate(-turn);
    c.scale((rx * PX), (ry * PX));
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [s, k] of [[0, 1], [0.25, 0.86], [0.5, 0.50], [0.75, 0.15], [1, 0]] as const) g.addColorStop(s, rgba(color, a * k));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 1, 0, 7);
    c.fill();
    c.restore();
  };
  const both = (f: (s: 1 | -1) => void) => { f(1); f(-1); };
  const path = (pts: readonly P[], close = false) => {
    c.beginPath();
    pts.forEach((p, i) => { const [x, y] = at(p[0], p[1]); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
    if (close) c.closePath();
  };
  c.lineCap = c.lineJoin = "round";
  const skin = m.skin;
  const girl = h.who === "girl";
  c.fillStyle = skin;
  c.fillRect(0, 0, size, size);
  const red = times(skin, 0.97, 0.66, 0.62);
  const warm = times(skin, 1.0, 0.86, 0.78);
  const dusk = times(skin, 0.80, 0.66, 0.64);
  const pale = blend(skin, "#fff4ea", 0.55);
  const mouthY = h.mouth[1] - h.mid[1];
  // ---- skin: bones make it paler, blood makes it redder
  soft(0, 0.052, 0.052, 0.030, pale, 0.35);
  soft(0, -0.012, 0.007, 0.030, pale, 0.45);
  soft(0, mouthY - 0.036, 0.017, 0.013, pale, 0.30);
  both((s) => {
    soft(s * 0.048, -0.020, 0.022, 0.011, pale, 0.34, s * 0.35);
    soft(s * 0.0345, 0.001, 0.027, 0.018, warm, 0.45);
    soft(s * 0.070, 0.030, 0.022, 0.040, warm, 0.35);
    // (round the jaw)
    soft(s * 0.060, mouthY - 0.006, 0.020, 0.040, dusk, 0.20, s * -0.5);
    soft(s * 0.0110, -0.0385, 0.0080, 0.0085, red, 0.20);
    soft(s * 0.0125, mouthY + 0.0015, 0.012, 0.010, warm, 0.5);
  });
  soft(0, -0.0385, 0.0125, 0.0095, red, 0.18);
  // what gives a face its shape even in flat light: beside the nose and round its wings, where the eyes lie deeper, under
  // the cheekbones, under the nose
  const crease = times(skin, 0.66, 0.44, 0.42);
  both((s) => {
    soft(s * 0.0128, -0.0060, 0.0062, 0.0270, dusk, girl ? 0.20 : 0.26);
    soft(s * 0.0130, 0.0085, 0.0085, 0.0095, dusk, girl ? 0.16 : 0.24);
    soft(s * 0.0158, -0.0405, 0.0036, 0.0066, crease, 0.28);
    soft(s * 0.0480, -0.0500, 0.0230, 0.0100, dusk, girl ? 0.20 : 0.28, s * 0.62);
    soft(s * 0.0062, -0.0480, 0.0042, 0.0026, crease, 0.30);
  });
  soft(0, -0.0525, 0.0090, 0.0036, dusk, 0.30);
  soft(0, mouthY - 0.0195, 0.013, 0.006, dusk, 0.28);
  soft(0, mouthY - 0.040, 0.014, 0.011, red, 0.12);
  // the ears
  for (const u of [0.128, 0.872]) {
    const g = c.createRadialGradient(u * size, 0.60 * size, 0, u * size, 0.60 * size, 0.10 * size);
    g.addColorStop(0, rgba(red, 0.55));
    g.addColorStop(1, rgba(red, 0));
    c.fillStyle = g;
    c.fillRect(0, 0.3 * size, size, 0.5 * size);
  }
  const [bc, bm] = m.blush ?? [girl ? "#f0707c" : "#d97a62", girl ? 0.22 : 0.14];
  both((s) => {
    soft(s * 0.0445, -0.0300, 0.0260, 0.0170, bc, bm, s * 0.42);
    soft(s * 0.0520, -0.0240, 0.0200, 0.0110, bc, bm * 0.5, s * 0.5);
  });
  if (!girl) {
    // where he shaves: only just cooler
    const beard = times(skin, 0.78, 0.76, 0.80);
    both((s) => { soft(s * 0.030, mouthY - 0.026, 0.030, 0.022, beard, 0.22, s * -0.4); soft(s * 0.011, mouthY + 0.0125, 0.0150, 0.0060, beard, 0.26); });
    soft(0, mouthY - 0.034, 0.022, 0.014, beard, 0.22);
  }
  // mottled, as skin is, and a few freckles; one mole each
  const r = dice(girl ? 11 : 29);
  for (let i = 0; i < 260; i++) {
    const x = (r() - 0.5) * 0.15, y = -0.10 + r() * 0.17;
    soft(x, y, 0.003 + r() * 0.006, 0.003 + r() * 0.006, r() < 0.5 ? red : pale, 0.05 + r() * 0.05);
  }
  const fr = m.freckles ?? (girl ? 0.5 : 0.25);
  for (let i = 0; i < 70 * fr; i++) {
    const s = r() < 0.5 ? -1 : 1, x = s * Math.abs(r() + r() - 1) * 0.050, y = -0.018 - r() * 0.024;
    const [px, py] = at(x, y);
    c.fillStyle = rgba(times(skin, 0.74, 0.54, 0.44), 0.10 + r() * 0.20);
    c.beginPath();
    c.arc(px, py, (0.00025 + r() * 0.00038) * PX, 0, 7);
    c.fill();
  }
  const mole = (x: number, y: number, d: number, a: number) => { const [px, py] = at(x, y); c.fillStyle = rgba("#4a2620", a); c.beginPath(); c.arc(px, py, (d / 2) * PX, 0, 7); c.fill(); };
  if (girl) mole(0.0355, -0.0205, 0.00115, 0.34);
  else mole(-0.0400, -0.034, 0.0011, 0.26);

  // ---- the eyes, each from its own lids' edges
  const line = (n: string) => h.lines[n] as Line;
  both((s) => {
    const S = s > 0 ? "R" : "L";
    const split = (n: string): { up: P[]; low: P[] } => {
      const L = line(n + S);
      let a = 0, b = 0;
      L.forEach((p, i) => { if (p[0] * s < L[a]![0] * s) a = i; if (p[0] * s > L[b]![0] * s) b = i; });
      const walk = (i: number, j: number) => { const o: P[] = []; for (let k = i; ; k = (k + 1) % L.length) { o.push(L[k]!); if (k === j) return o; } };
      const one = walk(a, b), two = walk(b, a).reverse();
      const mean = (q: P[]) => q.reduce((t, p) => t + p[1], 0) / q.length;
      return mean(one) > mean(two) ? { up: one, low: two } : { up: two, low: one };
    };
    const rim = split("rim"), edge = split("rimIn"), fold = split("fold");
    // (the fold's line is smoothed: where its points step from one ring of the lid to the next it would show)
    for (let n = 0; n < 3; n++) fold.up = fold.up.map((p, i, a) => (i && i < a.length - 1 ? [(a[i - 1]![0] + 2 * p[0] + a[i + 1]![0]) / 4, (a[i - 1]![1] + 2 * p[1] + a[i + 1]![1]) / 4] as P : p));
    const out = rim.up[rim.up.length - 1]!, inn = rim.up[0]!;
    const wide = Math.abs(out[0] - inn[0]);
    const mx = (out[0] + inn[0]) / 2, my = (out[1] + inn[1]) / 2;
    // tired skin is thin: a little darker round the eye; the soft cushion under it catches light
    soft(mx, my + 0.004, 0.030, 0.019, dusk, 0.26);
    soft(mx - s * 0.006, my - 0.0135, 0.0190, 0.0055, dusk, 0.20, s * 0.10);
    for (const [w, a] of [[0.0052, 0.12], [0.0034, 0.16]] as const) {
      path(rim.low.slice(2, -2).map((p) => [p[0], p[1] - 0.0032] as P));
      c.strokeStyle = rgba(pale, a * (girl ? 1.5 : 0.8));
      c.lineWidth = w * PX;
      c.stroke();
    }
    if (m.shadow && m.shadow[1] > 0) {
      const [col, k] = m.shadow;
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        path(rim.up.map((p, j) => { const f = fold.up[Math.min(fold.up.length - 1, Math.round((j / (rim.up.length - 1)) * (fold.up.length - 1)))]!; const g = 0.15 + t * 0.9; return [p[0] * (1 - g) + f[0] * g + s * 0.0010 * t, p[1] * (1 - g) + f[1] * g + 0.0006] as P; }));
        c.strokeStyle = rgba(col, k * 0.17 * (1 - t * 0.62));
        c.lineWidth = (0.0034 + 0.0030 * t) * PX;
        c.stroke();
      }
      soft(out[0] + s * 0.001, out[1] + 0.0035, 0.0100, 0.0062, col, k * 0.42, s * 0.5);
      path(rim.low.slice(Math.floor(rim.low.length * 0.45)).map((p) => [p[0], p[1] - 0.0010] as P));
      c.strokeStyle = rgba(col, k * 0.30);
      c.lineWidth = 0.0022 * PX;
      c.stroke();
    }
    // the fold over the lid
    path(fold.up.slice(1));
    c.strokeStyle = rgba(times(skin, 0.56, 0.37, 0.34), girl ? 0.42 : 0.30);
    c.lineWidth = 0.00065 * PX;
    c.stroke();
    c.strokeStyle = rgba(times(skin, 0.66, 0.47, 0.44), 0.14);
    c.lineWidth = 0.0020 * PX;
    c.stroke();
    // the lids' wet edges, pink
    for (const k of ["up", "low"] as const) {
      c.beginPath();
      [...rim[k], ...[...edge[k]].reverse()].forEach((p, i) => { const [x, y] = at(p[0], p[1]); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
      c.closePath();
      c.fillStyle = rgba(k === "up" ? blend(times(skin, 0.52, 0.30, 0.30), m.brow, 0.55) : times(skin, 0.93, 0.66, 0.64), 0.9);
      c.fill();
      c.strokeStyle = c.fillStyle;
      c.lineWidth = 0.0006 * PX;
      c.stroke();
    }
    soft(inn[0] + s * 0.0006, inn[1] - 0.0003, 0.0034, 0.0026, times(skin, 0.95, 0.58, 0.56), 0.75);
    // the line along the lashes, thin at the nose, and its wing
    const [lk, wing] = m.liner ?? (girl ? [0.95, 0.0042] : [0.55, 0]);
    const U = rim.up, n = U.length;
    c.fillStyle = rgba(blend(m.brow, "#0c070a", 0.6), lk);
    c.beginPath();
    const th = (i: number) => (0.00025 + (girl ? 0.00125 : 0.00060) * Math.min(1, (i / (n - 1)) * 1.25)) ;
    U.forEach((p, i) => { const [x, y] = at(p[0], p[1] + th(i)); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
    if (wing > 0) { const [x, y] = at(out[0] + s * wing, out[1] + wing * 0.42); c.lineTo(x, y); }
    for (let i = n - 1; i >= 0; i--) { const [x, y] = at(U[i]![0], U[i]![1] - 0.0004); c.lineTo(x, y); }
    c.closePath();
    c.fill();
    path(rim.low.slice(Math.floor(rim.low.length * (girl ? 0.35 : 0.5))).map((p) => [p[0], p[1] - 0.0002] as P));
    c.strokeStyle = rgba(blend(m.brow, times(skin, 0.5, 0.3, 0.3), 0.5), girl ? 0.42 : 0.26);
    c.lineWidth = 0.00055 * PX;
    c.stroke();

    // ---- the brow: soft first, then hair by hair
    const B = m.browed ?? (girl ? 1 : 1.35), arch = m.arch ?? (girl ? 0.55 : 0.42);
    const bx0 = inn[0] * s + (girl ? 0.0004 : -0.0012), bx1 = out[0] * s + (girl ? 0.0066 : 0.0074);
    const by = my + (girl ? 0.0172 : 0.0160);
    const mid = (t: number): P => [s * (bx0 + (bx1 - bx0) * t), by + (0.0052 * Math.sin(Math.min(1, t * 1.28) * 1.72) * arch - 0.0052 * Math.max(0, t - 0.66) * 2.6) - 0.0018 * (1 - t)];
    const half = (t: number) => (0.00315 * Math.min(1, 0.52 + t * 2.4) * Math.min(1, (1.02 - t) * 2.35)) * B + 0.00016;
    for (const [w, a] of [[1.25, 0.10], [0.95, 0.16], [0.62, 0.20]] as const) {
      c.beginPath();
      for (let i = 0; i <= 24; i++) { const p = mid(0.03 + i / 24 * 0.95); const [x, y] = at(p[0], p[1] + half(i / 24) * w); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      for (let i = 24; i >= 0; i--) { const p = mid(0.03 + i / 24 * 0.95); const [x, y] = at(p[0], p[1] - half(i / 24) * w); c.lineTo(x, y); }
      c.closePath();
      c.fillStyle = rgba(m.brow, a);
      c.fill();
    }
    const hairs = Math.round(210 * (0.7 + 0.3 * B));
    for (let i = 0; i < hairs; i++) {
      const t = Math.pow(r(), 0.92), e = (r() * 2 - 1);
      const p = mid(t), hh = half(t);
      const y = p[1] + e * hh * 0.92;
      // at the nose they stand up, along it they lie down; the top row comes down to meet the bottom one
      const way = (1.25 - 1.05 * Math.min(1, t * 2.6)) - 0.34 * Math.max(0, e) * Math.min(1, t * 3) + 0.30 * Math.max(0, -e) * Math.min(1, t * 2) - 0.42 * Math.max(0, t - 0.62) * 2 + (r() - 0.5) * 0.22;
      const len = (0.0042 + 0.0032 * r()) * (0.72 + 0.45 * Math.sin(Math.PI * Math.min(1, t + 0.15)));
      const a = at(p[0], y), b = at(p[0] + s * Math.cos(way) * len * 0.55, y + Math.sin(way) * len * 0.55 + 0.0002), d = at(p[0] + s * Math.cos(way - 0.18) * len, y + Math.sin(way - 0.18) * len);
      c.strokeStyle = rgba(m.brow, (0.22 + 0.40 * r()) * Math.min(1, 0.45 + t * 3.5));
      c.lineWidth = (0.00020 + 0.00012 * r()) * PX;
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.quadraticCurveTo(b[0], b[1], d[0], d[1]);
      c.stroke();
    }
    // stones under the eye
    if (m.gems) {
      for (let i = 0; i < 4; i++) {
        const a = -2.15 + 0.40 * i, [px, py] = at(mx + s * Math.cos(a) * wide * 0.60, my + Math.sin(a) * wide * 0.44 - 0.002), R = (i === 1 || i === 2 ? 0.0017 : 0.0012) * PX;
        const g = c.createRadialGradient(px - R * 0.3, py - R * 0.3, 0, px, py, R);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.45, m.gems);
        g.addColorStop(1, times(m.gems, 0.55, 0.55, 0.60));
        c.fillStyle = g;
        c.beginPath();
        c.arc(px, py, R, 0, 7);
        c.fill();
      }
    }
  });

  // ---- lips: what they are, then what's on them: most where they meet, fading to their edge, which is never a line
  const lip = line("lip");
  const own = girl ? times(skin, 0.93, 0.66, 0.64) : times(skin, 0.89, 0.69, 0.70);
  const [lc, lm] = m.lips;
  const grown = (k: number, d0: number) => lip.map(([x, y]) => { const d = Math.hypot(x, y - mouthY) || 1; return [x * k + (x / d) * d0, mouthY + (y - mouthY) * k + ((y - mouthY) / d) * d0] as P; });
  for (const [grow, a] of [[0.0007, 0.12], [0.0003, 0.26], [-0.0001, 0.46], [-0.0005, 0.58], [-0.0012, 0.62]] as const) {
    path(grown(1, grow), true);
    c.fillStyle = rgba(blend(own, lc, lm * 0.55), a * (girl ? 1 : 0.72));
    c.fill();
  }
  for (const [k, a] of [[0.90, 0.16], [0.78, 0.18], [0.64, 0.20], [0.50, 0.22], [0.36, 0.24]] as const) {
    path(grown(k, 0), true);
    c.fillStyle = rgba(blend(own, lc, Math.min(1, lm * 1.35)), a * (girl ? 1 : 0.5));
    c.fill();
  }
  c.save();
  path(lip, true);
  c.clip();
  soft(0, mouthY - 0.0080, 0.0140, 0.0042, blend(blend(own, lc, lm), "#ffffff", 0.5), 0.30);
  both((s) => soft(s * 0.0062, mouthY + 0.0085, 0.0070, 0.0030, blend(blend(own, lc, lm), "#ffffff", 0.45), 0.20));
  both((s) => soft(s * 0.0250, mouthY, 0.0070, 0.0080, times(blend(own, lc, lm), 0.72, 0.60, 0.60), 0.26));
  const part = line("part");
  path(part, true);
  c.strokeStyle = rgba(times(blend(own, lc, lm), 0.48, 0.32, 0.34), 0.13);
  for (const w of [0.0044, 0.0032, 0.0021, 0.0012]) { c.lineWidth = w * PX; c.stroke(); }
  for (let i = 0; i < 90; i++) {
    const x = (r() - 0.5) * 0.052, up = r() < 0.45, y = mouthY + (up ? 0.001 : -0.001), l = 0.004 + r() * 0.007;
    const a = at(x, y), b = at(x * 1.10, y + (up ? l : -l));
    c.strokeStyle = rgba(times(blend(own, lc, lm), 0.70, 0.55, 0.56), 0.05 + 0.08 * r());
    c.lineWidth = 0.00028 * PX;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }
  c.restore();

  // ---- the scalp under the hair, and short hairs where it starts
  let scalp = (_up: number, _k: number) => {};
  if (m.hair && m.hairline) {
    const H = m.hairline;
    const th = (h.wrap.th * 180) / Math.PI;
    const top = (d: number) => {
      const a = Math.abs(d);
      let i = 0;
      while (i < H.length - 2 && H[i + 1]![0] < a) i++;
      const [p, q] = H[i]!, [s, t] = H[i + 1]!;
      return q + (t - q) * Math.min(1, Math.max(0, (a - p) / (s - p || 1)));
    };
    // (its degrees are counted from where the strands' are, 78 mm behind the eyes (art/coach/hair.py), the picture's from its own axis)
    const back = h.eyes.R[2] - 0.078 - h.wrap.z;
    const turned = (d: number) => (Math.atan2(Math.sin((d * Math.PI) / 180) * 0.074, Math.cos((d * Math.PI) / 180) * 0.074 + back) * 180) / Math.PI;
    const X = (k: number) => {
      const d = Math.abs(k) > 179.5 ? k : turned(k);
      return (0.5 + Math.sign(d) * (Math.abs(d) < th ? (0.4 * Math.abs(d)) / th : 0.4 + (0.1 * (Math.abs(d) - th)) / (180 - th))) * size;
    };
    const Y = (y: number) => (1 - (y + h.mid[1] - h.wrap.lo) / (h.wrap.hi - h.wrap.lo)) * size;
    scalp = (up, k) => {
      c.save();
      c.globalCompositeOperation = "destination-out";
      for (const d of [0, 0.003, 0.006]) {
        c.beginPath();
        c.moveTo(0, 0);
        for (let q = -180; q <= 180.01; q += 2) c.lineTo(X(q), Y(top(q) + up + d));
        c.lineTo(size, 0);
        c.closePath();
        c.fillStyle = `rgba(0,0,0,${1 - Math.pow(1 - k, 1 / 3)})`;
        c.fill();
      }
      c.restore();
    };
    const light = (parseInt(m.hair.slice(1, 3), 16) + 2 * parseInt(m.hair.slice(3, 5), 16) + parseInt(m.hair.slice(5, 7), 16)) / 1020, on = 0.62 + 0.26 * light;
    const dark = times(m.hair, on, on, on);
    for (const [d, a] of [[-0.0045, 0.08], [-0.0020, 0.14], [0.0006, 0.22], [0.0038, 0.36], [0.0076, 0.52], [0.0116, 0.76], [0.0160, 1]] as const) {
      c.beginPath();
      c.moveTo(0, 0);
      for (let k = -180; k <= 180.01; k += 2) c.lineTo(X(k), Y(top(k) + d));
      c.lineTo(size, 0);
      c.closePath();
      c.fillStyle = rgba(dark, a);
      c.fill();
    }
    for (let i = 0; i < 900; i++) {
      const k = (r() * 2 - 1) * 180, y = top(k) + (r() - 0.35) * 0.004, l = 0.004 + 0.007 * r(), lean = (Math.max(-90, Math.min(90, k)) / 90) * 0.7 + (r() - 0.5) * 0.5;
      c.strokeStyle = rgba(m.hair, 0.20 + 0.45 * r());
      c.lineWidth = (0.00018 + 0.00014 * r()) * PX;
      c.beginPath();
      c.moveTo(X(k), Y(y));
      c.lineTo(X(k + Math.sin(lean) * l * 640), Y(y + Math.cos(lean) * l));
      c.stroke();
    }
  }
  // (the picture's see-through where it's scalp: that tells the page it isn't skin)
  if (m.hair && m.hairline) scalp(0.004, 0.5);
  return canvas;
}

export function faceTexture(h: HeadFile, m: Makeup, size = SIZE): CanvasTexture {
  const t = new CanvasTexture(paintFace(h, m, size));
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 4;
  return t;
}
