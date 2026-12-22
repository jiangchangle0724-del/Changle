/**
 * 扎人的和烫人的（A6、A10；3.0 重画）：桌上是竹签、温哥华是铁栏杆尖、后厨是刀架上一排刀、雪山是冰锥、老宅是碎瓷片、太空站是撕开的铝板。
 * 每根都有一面亮一面暗。高的一大块底下是实心的一墩，只有朝外的那一截和两边长尖，不再是一片拉长的细针。
 * 年夜饭桌的烫是一口铜火锅：红油面上漂着辣椒、葱花、藕片，汤越往下越深。
 */
import type { Graphics } from 'pixi.js';
import type { HazardDef, Rect } from '../physics/level';
import { hex, INK, mix, paintFill, sinkInto, type Textures, type WorldId } from './art';
import type { Paint } from './paints';

const LINE = hex(INK);
const rr = (g: Graphics, r: Rect, rad: number): Graphics => g.roundRect(r.x, r.y, r.w, r.h, Math.min(rad, r.h / 2, r.w / 2));

interface Cone {
  lit: number;
  dark: number;
  tip: number;
  /** 底下那一墩的贴图、薄的时候的底座颜色。 */
  bed: Paint;
  base: string;
  gap: number;
}
const CONES: Record<WorldId, Cone> = {
  table: { lit: 0xf3deae, dark: 0xbd8a48, tip: 0xfffaf0, bed: 'wood', base: '#b97a41', gap: 18 },
  van: { lit: 0x8f9db3, dark: 0x465269, tip: 0xeaf1f8, bed: 'metal', base: '#3a4557', gap: 26 },
  kitchen: { lit: 0xe6edf4, dark: 0x8e9dae, tip: 0xffffff, bed: 'wood', base: '#6b4a34', gap: 22 },
  snow: { lit: 0xd6eefc, dark: 0x78b0d6, tip: 0xffffff, bed: 'ice', base: '#dcecf8', gap: 20 },
  house: { lit: 0xfbf6eb, dark: 0xc4b8a2, tip: 0xffffff, bed: 'brick', base: '#77748a', gap: 17 },
  space: { lit: 0xc7d0e0, dark: 0x67738d, tip: 0xffffff, bed: 'metal', base: '#5f6a80', gap: 21 },
};
/** 高过这么多就是「一大块」。 */
const TALL = 74;
const REACH = 54;

/** 尖的东西要另外下哪种贴图（只有高的一大块用得到）。 */
export const bedOf = (h: HazardDef, world: WorldId): Paint | null => {
  if ((h.kind ?? 'spike') !== 'spike') return null;
  const deep = h.dir === 'left' || h.dir === 'right' ? h.w : h.h;
  return deep > TALL ? CONES[world].bed : null;
};

export function drawSpikes(g: Graphics, h: HazardDef, world: WorldId, tex: Textures): void {
  const c = CONES[world];
  const dir = h.dir ?? 'up';
  const vertical = dir === 'up' || dir === 'down';
  const span = vertical ? h.w : h.h;
  const depth = vertical ? h.h : h.w;
  // 沿着底边走 a，往尖那边走 d
  const at = (a: number, d: number): [number, number] => (dir === 'up' ? [h.x + a, h.y + h.h - d] : dir === 'down' ? [h.x + a, h.y + d] : dir === 'left' ? [h.x + h.w - d, h.y + a] : [h.x + d, h.y + a]);
  const box = (a0: number, a1: number, d0: number, d1: number): Rect => {
    const [x0, y0] = at(a0, d0);
    const [x1, y1] = at(a1, d1);
    return { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
  };
  /** 一根尖：两个脚、一个尖，中线那边是暗的。 */
  const cone = (p: [number, number], q: [number, number], t: [number, number]): void => {
    const m: [number, number] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const k = 0.34;
    const to = (v: [number, number]): [number, number] => [t[0] + (v[0] - t[0]) * k, t[1] + (v[1] - t[1]) * k];
    g.poly([...p, ...t, ...q]).fill(c.lit);
    g.poly([...m, ...t, ...q]).fill(c.dark);
    g.poly([...to(p), ...t, ...to(m)]).fill(c.tip);
    g.poly([...p, ...t, ...q]).stroke({ width: 2.4, color: LINE, join: 'round' });
  };
  const jag = world === 'house' || world === 'space';
  const tall = depth > TALL;
  const root = tall ? depth - REACH : 0;
  const reach = tall ? REACH : depth;
  if (tall) {
    const side = Math.min(17, span * 0.2);
    for (let d = 24; d < root - 10; d += 36) {
      cone(at(side + 3, d - 12), at(side + 3, d + 12), at(1, d));
      cone(at(span - side - 3, d - 12), at(span - side - 3, d + 12), at(span - 1, d));
    }
    const bed = box(side, span - side, 0, root + 8);
    rr(g, bed, 9).fill(paintFill(tex[c.bed], bed));
    rr(g, bed, 9).fill({ color: 0x1a1030, alpha: 0.28 });
    if (dir === 'up') sinkInto(g, world, bed, 9);
    rr(g, bed, 9).stroke({ width: 3, color: LINE });
  }
  const n = Math.max(jag ? 2 : 1, Math.round(span / c.gap));
  const step = span / n;
  for (let k = 0; k < n; k++) {
    const v = Math.abs(Math.sin(k * 2.4 + 1.3));
    const len = jag ? reach * (0.58 + 0.42 * v) : reach;
    const lean = jag ? (((k * 5) % 3) - 1) * step * 0.24 : 0;
    const half = Math.max(3, step * (jag ? 0.52 : 0.4));
    const mid = (k + 0.5) * step;
    const p = at(Math.max(0, mid - half), root);
    const q = at(Math.min(span, mid + half), root);
    const t = at(Math.max(1, Math.min(span - 1, mid + lean)), root + len);
    cone(p, q, t);
    if (world === 'house') {
      // 青花的一道边
      g.moveTo(p[0] + (t[0] - p[0]) * 0.22, p[1] + (t[1] - p[1]) * 0.22).lineTo(q[0] + (t[0] - q[0]) * 0.22, q[1] + (t[1] - q[1]) * 0.22).stroke({ width: 2.2, color: 0x3b5ba5 });
    }
  }
  // 底座：薄的是一条托；高的已经有一墩了，只压一道边
  const base = tall ? box(Math.min(12, span * 0.12), span - Math.min(12, span * 0.12), root - 5, root + 6) : box(0, span, 0, Math.min(10, depth * 0.3));
  rr(g, base, 3).fill(hex(c.base));
  const lit = vertical ? { x: base.x + 3, y: base.y + 1.5, w: base.w - 6, h: Math.max(1.5, base.h * 0.28) } : { x: base.x + 1.5, y: base.y + 3, w: Math.max(1.5, base.w * 0.28), h: base.h - 6 };
  g.rect(lit.x, lit.y, lit.w, lit.h).fill({ color: world === 'space' ? 0xf28b3c : 0xffffff, alpha: world === 'space' ? 0.95 : 0.45 });
  rr(g, base, 3).stroke({ width: 2.4, color: LINE });
}

/** 年夜饭桌的烫：一口铜火锅（矮的就是一小盘红油）。 */
export function drawPot(g: Graphics, h: HazardDef): void {
  const wall = Math.min(11, h.w * 0.09, h.h * 0.28);
  rr(g, h, 12).fill(0xb06a2c);
  g.roundRect(h.x + 2.5, h.y + 6, wall * 0.36, Math.max(2, h.h - 16), 2).fill({ color: 0xffdca8, alpha: 0.75 });
  g.roundRect(h.x + 8, h.y + h.h - wall * 0.62, h.w - 16, wall * 0.26, 2).fill({ color: 0xffdca8, alpha: 0.4 });
  const s: Rect = { x: h.x + wall, y: h.y, w: h.w - wall * 2, h: h.h - wall };
  rr(g, s, 8).fill(0xc22d1a);
  if (s.h >= 34) sinkInto(g, 'table', s, 8);
  // 汤里头一串串往上冒的泡
  if (s.h > 60) {
    for (let k = 0; k < Math.floor((s.w * s.h) / 5200); k++) {
      const x = s.x + 14 + ((k * 71) % Math.max(1, s.w - 28));
      const y = s.y + 40 + ((k * 47) % Math.max(1, s.h - 56));
      g.circle(x, y, 3 + ((k * 3) % 5)).fill({ color: 0xff9a6a, alpha: 0.2 });
      g.circle(x - 1.5, y - 1.8, 1.4).fill({ color: 0xffffff, alpha: 0.35 });
    }
  }
  // 油面：一层亮红，下沿一鼓一鼓的
  const film = Math.min(15, s.h * 0.42);
  for (let x = s.x + 9; x < s.x + s.w - 4; x += 21) g.circle(x, s.y + film - 3, 11).fill(0xef5430);
  g.roundRect(s.x, s.y, s.w, film, 6).fill(0xef5430);
  g.roundRect(s.x + 7, s.y + 2.5, s.w - 14, 3.2, 1.6).fill({ color: 0xffd9b0, alpha: 0.85 });
  // 漂着的
  const n = Math.floor((s.w - 20) / 34);
  for (let k = 0; k < n; k++) {
    const x = s.x + 22 + k * 34 + ((k * 13) % 9);
    const y = s.y + 7.5 + ((k * 5) % 4);
    if (k % 4 === 0) {
      // 辣椒：一头尖一头带绿把
      g.moveTo(x - 10, y - 3).quadraticCurveTo(x + 2, y - 6, x + 12, y + 2).quadraticCurveTo(x, y + 5, x - 10, y + 3).closePath().fill(0xc4170f).stroke({ width: 1.8, color: 0x5a0d06 });
      g.moveTo(x - 10, y).lineTo(x - 15, y - 3).stroke({ width: 3, color: 0x4f9a3a, cap: 'round' });
    } else if (k % 4 === 1) {
      g.circle(x, y, 4.6).stroke({ width: 3.2, color: 0x8fd45f });
      g.circle(x + 11, y + 1, 3.6).stroke({ width: 2.6, color: 0x6fbf46 });
    } else if (k % 4 === 2) {
      for (const [dx, dy] of [[-6, 0], [0, 3], [6, -1]] as const) g.ellipse(x + dx, y + dy, 2.2, 1.5).fill(0xfff1cf);
    } else {
      // 藕片
      g.ellipse(x, y, 10, 6).fill(0xf8ead2).stroke({ width: 1.8, color: 0x8a4a22 });
      for (const [dx, dy] of [[-5, 0], [0, -2.6], [5, 0], [0, 2.6]] as const) g.ellipse(x + dx, y + dy, 1.7, 1.1).fill(0xb4522e);
    }
  }
  rr(g, h, 12).stroke({ width: 3.5, color: mix('#5a0d06', INK, 0.4) });
}
