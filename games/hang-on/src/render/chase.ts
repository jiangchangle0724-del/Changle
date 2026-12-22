/**
 * 卷屏（11-26）后面追过来的那一片：年夜饭桌是辣锅的红雾，温哥华是海雾，后厨是蒸汽，雪山是雪崩，老宅是黑影，太空站是能量墙。
 * 3.0：画成一层一层翻滚的团，前面一排描了边、受着光，后面越来越暗；雪崩前面蹦着雪块，黑影里睁着眼睛。
 * 最前面那一排的位置就是真的那条边（motion.ts 的 scrollFrame）；减弱动效时不翻滚，只跟着边走。
 * 手机上只看得见自己这一段：追兵还在画面外面的时候，边上亮一条、冒一团，越近箭头越多。
 */
import type { Graphics } from 'pixi.js';
import type { WorldId } from './art';

interface Look {
  /** 最里面、中间、最前面那排、受光的、描边。 */
  deep: number;
  back: number;
  mid: number;
  light: number;
  line: number;
}
const LOOKS: Record<WorldId, Look> = {
  table: { deep: 0x4a0f0a, back: 0x7a1f14, mid: 0xc2402e, light: 0xff9c78, line: 0x2e0806 },
  van: { deep: 0x2c3e52, back: 0x5a7389, mid: 0x9db4c4, light: 0xe2edf3, line: 0x22303f },
  kitchen: { deep: 0xb5a998, back: 0xd2c8ba, mid: 0xf1ebe1, light: 0xffffff, line: 0x7d6f60 },
  snow: { deep: 0x9db4d8, back: 0xbfd2ec, mid: 0xe9f1fb, light: 0xffffff, line: 0x5d78a6 },
  house: { deep: 0x0a0612, back: 0x1b122b, mid: 0x35264f, light: 0x6a5396, line: 0x07040d },
  space: { deep: 0x0d2c48, back: 0x15507a, mid: 0x2e9cc8, light: 0xb4f5ff, line: 0x071a2c },
};

/** 洗衣房那关追人的是一只大木桶（chase-barrel.ts）。 */
const BARREL: Look = { deep: 0x434752, back: 0x795036, mid: 0xc28b59, light: 0xf0cf9a, line: 0x2a1a12 };

/** 看得见的那一块（世界坐标）。 */
export interface Seen {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** 每一团自己的一点不一样：0 到 1，跟着编号走，不闪。 */
const vary = (k: number, s: number): number => {
  const v = Math.sin(k * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export function drawChase(g: Graphics, world: WorldId, up: boolean, edge: number, seen: Seen, t: number): void {
  const c = LOOKS[world];
  // 沿着这条边走的方向叫 a，往人那边叫 f：往右卷 a 是竖的，往上卷 a 是横的
  const a0 = up ? seen.x0 : seen.y0;
  const a1 = up ? seen.x1 : seen.y1;
  const far = up ? seen.y1 - edge : edge - seen.x0;
  if (far < -140) return;
  const dot = (a: number, f: number, r: number): Graphics => (up ? g.circle(a, edge - f, r) : g.circle(edge + f, a, r));
  const slab = (f0: number, f1: number): Graphics => (up ? g.rect(a0 - 80, edge - f1, a1 - a0 + 160, f1 - f0) : g.rect(edge + f0, a0 - 80, f1 - f0, a1 - a0 + 160));
  /** 一排团：隔多远一个、往前多少、多大、滚得多快。 */
  const row = (gap: number, f: number, r: number, speed: number, s: number, put: (a: number, f: number, r: number, k: number) => void): void => {
    const slide = t * speed;
    const from = Math.floor((a0 - 100 - slide) / gap);
    const to = Math.ceil((a1 + 100 - slide) / gap);
    for (let k = from; k <= to; k++) {
      const v = vary(k, s);
      put(k * gap + slide, f + (v - 0.5) * r * 0.5 + Math.sin(t * 2.1 + k * 1.7 + s) * 7, r * (0.82 + v * 0.36) + Math.sin(t * 2.6 + k * 2.3) * 3, k);
    }
  };
  // 飘在最前面的一层薄雾
  row(74, 34, 46, 16, 1, (a, f, r) => dot(a, f, r).fill({ color: c.light, alpha: 0.2 }));
  // 最前面一排：先铺描边，再铺本色，描边只剩外面一圈
  row(58, -6, 46, -22, 2, (a, f, r) => dot(a, f, r + 4).fill(c.line));
  slab(-420, -2).fill(c.mid);
  row(58, -6, 46, -22, 2, (a, f, r) => dot(a, f, r).fill(c.mid));
  row(58, -6, 46, -22, 2, (a, f, r) => (up ? g.circle(a - r * 0.2, edge - f - r * 0.24, r * 0.62) : g.circle(edge + f + r * 0.12, a - r * 0.3, r * 0.62)).fill({ color: c.light, alpha: 0.55 }));
  // 里面两层，一层比一层暗
  slab(-420, -96).fill(c.back);
  row(76, -92, 58, 26, 3, (a, f, r) => dot(a, f, r).fill(c.back));
  row(76, -92, 58, 26, 3, (a, f, r) => (up ? g.circle(a - r * 0.2, edge - f - r * 0.26, r * 0.58) : g.circle(edge + f + r * 0.1, a - r * 0.3, r * 0.58)).fill({ color: c.mid, alpha: 0.4 }));
  slab(-1400, -214).fill(c.deep);
  row(96, -208, 70, -18, 4, (a, f, r) => dot(a, f, r).fill(c.deep));
  if (world === 'snow') {
    // 前面蹦着几块雪
    row(92, 0, 8, 40, 5, (a, _f, r, k) => {
      const hop = Math.abs(Math.sin(t * 2.4 + k * 1.9));
      dot(a, 46 + hop * 34, r + 2.5).fill(c.line);
      dot(a, 46 + hop * 34, r).fill(c.light);
    });
  } else if (world === 'house') {
    // 黑影里几双眼睛，过一会儿眨一下
    row(168, -44, 10, 7, 6, (a, f, _r, k) => {
      const shut = Math.sin(t * 0.9 + k * 2.4) > 0.93 ? 0.15 : 1;
      for (const s of [-1, 1]) {
        const x = up ? a + s * 13 : edge + f + s * 13;
        const y = up ? edge - f : a;
        g.ellipse(x, y, 8, 10 * shut).fill(0xffe27a);
        if (shut === 1) g.ellipse(x + (up ? 0 : 2.5), y - (up ? 3 : 0), 3, 5).fill(0x1b0f12);
      }
    });
  }
}

/**
 * 手机：追兵还在画面外面。边上一条光、一团它的颜色，朝里的箭头一到三个，越近越多、越亮。
 * gap：它离我多远（世界像素）；me：我在屏幕哪儿。
 */
export function drawChaseHint(g: Graphics, world: WorldId, up: boolean, gap: number, W: number, H: number, me: { x: number; y: number }, t: number, barrel = false): void {
  const c = barrel ? BARREL : LOOKS[world];
  const near = Math.max(0, Math.min(1, 1 - (gap - 300) / 1100));
  const bright = world === 'house' && !barrel ? 0xb79bff : c.light;
  for (let k = 0; k < 5; k++) {
    const w = 9 * (k + 1);
    const a = 0.03 + near * 0.09;
    if (up) g.rect(0, H - w, W, w).fill({ color: bright, alpha: a });
    else g.rect(0, 0, w, H).fill({ color: bright, alpha: a });
  }
  // 左下是摇杆、右下是两只手：往右卷的点在摇杆上面，往上卷的点在底边中间
  const x = up ? Math.max(W * 0.34, Math.min(W * 0.62, me.x)) : 30;
  const y = up ? H - 28 : Math.max(92, Math.min(H * 0.42, me.y));
  const beat = 1 + 0.07 * near * Math.sin(t * (4 + near * 6));
  const r = (14 + near * 4) * beat;
  if (barrel) {
    // 洗衣房的大滚筒：一个箍着铁圈的圆木盖，滚着来
    g.circle(x, y, r + 3).fill(c.line);
    g.circle(x, y, r).fill(c.mid);
    for (const o of [-0.45, 0, 0.45]) {
      const a = t * 3;
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      const k = Math.sqrt(1 - o * o) * r * 0.86;
      g.moveTo(x - dy * o * r - dx * k, y + dx * o * r - dy * k).lineTo(x - dy * o * r + dx * k, y + dx * o * r + dy * k);
    }
    g.stroke({ width: 2, color: c.back });
    g.circle(x, y, r * 0.84).stroke({ width: 3, color: c.deep });
  }
  const puffs: [number, number, number][] = barrel ? [] : [[-0.55, 0.2, 0.62], [0.5, 0.25, 0.6], [0, -0.35, 0.72]];
  for (const [px, py, pr] of puffs) g.circle(x + px * r, y + py * r, pr * r + 3).fill(c.line);
  for (const [px, py, pr] of puffs) g.circle(x + px * r, y + py * r, pr * r).fill(world === 'house' ? c.light : c.mid);
  for (const [px, py, pr] of puffs) g.circle(x + (px - 0.15) * r, y + (py - 0.18) * r, pr * r * 0.5).fill({ color: 0xffffff, alpha: 0.6 });
  const n = near > 0.7 ? 3 : near > 0.35 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const d = r + 12 + k * 11 + (t ? ((t * 14) % 6) : 0);
    const a = 0.95 - k * 0.2;
    const pts = up ? [x - 8, y - d + 7, x, y - d, x + 8, y - d + 7] : [x + d - 7, y - 8, x + d, y, x + d - 7, y + 8];
    g.moveTo(pts[0]!, pts[1]!).lineTo(pts[2]!, pts[3]!).lineTo(pts[4]!, pts[5]!).stroke({ width: 7, color: 0x1a1020, alpha: a * 0.7, cap: 'round', join: 'round' });
    g.moveTo(pts[0]!, pts[1]!).lineTo(pts[2]!, pts[3]!).lineTo(pts[4]!, pts[5]!).stroke({ width: 3.5, color: near > 0.7 ? 0xffd34d : 0xffffff, alpha: a, cap: 'round', join: 'round' });
  }
}

/** 噗一团用的两个颜色（被甩掉的人）。 */
export const chaseColors = (world: WorldId): [number, number] => [LOOKS[world].mid, LOOKS[world].light];
