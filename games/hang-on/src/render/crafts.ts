/**
 * 两种自己开的飞行器（C31）：后厨是一瓶往后喷辣酱的酱瓶，太空站是一艘小飞船。横着的把手抓住就喷。
 * 3.0 重画：有亮面暗面、有标签和舷窗；所有的点都先按机身坐标算（x 朝前、y 朝下），再跟着机身转。
 */
import type { Graphics } from 'pixi.js';
import type { CraftDef, Pt } from '../physics/level';
import { handleDir, handleLocal, rotate } from '../physics/mechanics-c';
import { hex, INK } from './art';
import type { SimView } from './view';

const LINE = 0x2a1f3a;
const SAUCE = 0xe2382a;

/** 在机身坐标里画：moveTo 之类的先转好再画。 */
class Pencil {
  constructor(
    readonly g: Graphics,
    private readonly o: { x: number; y: number; angle: number },
  ) {}
  at(x: number, y: number): [number, number] {
    const r = rotate({ x, y }, this.o.angle);
    return [this.o.x + r.x, this.o.y + r.y];
  }
  m(x: number, y: number): this {
    this.g.moveTo(...this.at(x, y));
    return this;
  }
  l(x: number, y: number): this {
    this.g.lineTo(...this.at(x, y));
    return this;
  }
  q(cx: number, cy: number, x: number, y: number): this {
    this.g.quadraticCurveTo(...this.at(cx, cy), ...this.at(x, y));
    return this;
  }
  /** 圆角长方形。 */
  box(x: number, y: number, w: number, h: number, r: number): this {
    const k = Math.min(r, w / 2, h / 2);
    this.m(x + k, y).l(x + w - k, y).q(x + w, y, x + w, y + k).l(x + w, y + h - k).q(x + w, y + h, x + w - k, y + h).l(x + k, y + h).q(x, y + h, x, y + h - k).l(x, y + k).q(x, y, x + k, y);
    this.g.closePath();
    return this;
  }
  dot(x: number, y: number, r: number): Graphics {
    return this.g.circle(...this.at(x, y), r);
  }
  fill(color: number, alpha = 1): this {
    this.g.fill({ color, alpha });
    return this;
  }
  line(width: number, color: number, alpha = 1): this {
    this.g.stroke({ width, color, alpha, cap: 'round', join: 'round' });
    return this;
  }
}

export function drawCrafts(g: Graphics, sim: SimView, reduced: boolean): void {
  (sim.level.crafts ?? []).forEach((def, i) => {
    const state = sim.crafts?.[i];
    const prop = state ? sim.props[state.prop] : sim.props.find((p) => p.kind === 'craft');
    if (!prop) return;
    const p = new Pencil(g, prop);
    def.handles.forEach((hd, j) => state?.thrust[j] && jet(p, def, hd, sim.time, reduced));
    if (def.look === 'bottle') bottle(p, def.w / 2, def.h / 2);
    else ship(p, def.w / 2, def.h / 2);
    def.handles.forEach((hd, j) => handle(p, def, hd, !!state?.thrust[j]));
  });
}

/** 辣酱瓶：红瓶身，奶油色的标签上一根辣椒，绿瓶嘴朝前，屁股后面一块黑的底座。 */
function bottle(p: Pencil, w: number, h: number): void {
  const body = (): Pencil => {
    p.m(-w * 0.9, -h * 0.56).l(w * 0.5, -h * 0.56).q(w * 0.68, -h * 0.54, w * 0.78, -h * 0.24).l(w * 0.78, h * 0.24).q(w * 0.68, h * 0.54, w * 0.5, h * 0.56).l(-w * 0.9, h * 0.56);
    p.g.closePath();
    return p;
  };
  body().fill(SAUCE);
  p.m(-w * 0.9, h * 0.2).l(w * 0.78, h * 0.1).l(w * 0.78, h * 0.24).q(w * 0.68, h * 0.54, w * 0.5, h * 0.56).l(-w * 0.9, h * 0.56);
  p.g.closePath();
  p.fill(0x7d1210, 0.5);
  p.m(-w * 0.8, -h * 0.42).l(w * 0.48, -h * 0.42).line(Math.max(4, h * 0.09), 0xffffff, 0.55);
  p.m(w * 0.56, -h * 0.38).l(w * 0.62, -h * 0.32).line(Math.max(4, h * 0.08), 0xffffff, 0.55);
  body().line(4, LINE);
  // 标签
  p.box(-w * 0.62, -h * 0.34, w * 0.98, h * 0.7, 8).fill(0xfff3d8).line(3, LINE);
  p.box(-w * 0.62 + 5, -h * 0.34 + 5, w * 0.98 - 10, h * 0.7 - 10, 5).line(2, 0xe0a83c);
  const cx = -w * 0.13;
  p.m(cx - w * 0.3, -h * 0.03).q(cx - w * 0.06, -h * 0.24, cx + w * 0.16, -h * 0.08).q(cx + w * 0.26, 0, cx + w * 0.36, h * 0.17).q(cx + w * 0.08, h * 0.2, cx - w * 0.1, h * 0.13).q(cx - w * 0.28, h * 0.11, cx - w * 0.3, -h * 0.03);
  p.g.closePath();
  p.fill(0xd92a1c).line(2.6, 0x7d1210);
  p.m(cx - w * 0.16, -h * 0.05).q(cx + w * 0.02, -h * 0.13, cx + w * 0.16, 0).line(3, 0xffffff, 0.6);
  p.m(cx - w * 0.29, h * 0.02).q(cx - w * 0.38, 0, cx - w * 0.41, -h * 0.13).line(6, 0x3f8f3a);
  // 瓶嘴
  p.m(w * 0.76, -h * 0.26).l(w * 0.88, -h * 0.2).l(w, -h * 0.12).l(w, h * 0.12).l(w * 0.88, h * 0.2).l(w * 0.76, h * 0.26);
  p.g.closePath();
  p.fill(0x57b34a).line(3.5, LINE);
  p.m(w * 0.8, -h * 0.13).l(w * 0.95, -h * 0.07).line(3.5, 0xd6f5b4, 0.85);
  for (const x of [0.82, 0.88]) p.m(w * x, -h * 0.1).l(w * x, h * 0.16).line(2, 0x2c6a2a);
  // 底座
  p.box(-w, -h, w * 0.2, h * 2, 8).fill(0x3b4152).line(4, LINE);
  p.m(-w + 6, -h + 10).l(-w + 6, h - 12).line(4, 0x8e9ab2, 0.8);
  for (const y of [-0.74, 0.74]) p.dot(-w * 0.89, h * y, 4).fill(0xb9c4d6);
}

/** 小飞船：白壳子，红腰带红鼻子，三个圆窗，后面一截发动机。 */
function ship(p: Pencil, w: number, h: number): void {
  const hull = (): Pencil => {
    p.m(-w * 0.9, -h * 0.62).q(-w * 0.1, -h * 0.72, w * 0.52, -h * 0.98).q(w * 0.9, -h * 0.86, w, -h * 0.3).l(w, h * 0.3).q(w * 0.9, h * 0.86, w * 0.52, h * 0.98).q(-w * 0.1, h * 0.72, -w * 0.9, h * 0.62);
    p.g.closePath();
    return p;
  };
  hull().fill(0xf1f5fb);
  p.m(-w * 0.9, h * 0.2).l(w, h * 0.2).l(w, h * 0.3).q(w * 0.9, h * 0.86, w * 0.52, h * 0.98).q(-w * 0.1, h * 0.72, -w * 0.9, h * 0.62);
  p.g.closePath();
  p.fill(0x8fa2c2, 0.6);
  // 鼻子
  p.m(w * 0.7, -h * 0.9).q(w * 0.92, -h * 0.78, w, -h * 0.3).l(w, h * 0.3).q(w * 0.92, h * 0.78, w * 0.7, h * 0.9).q(w * 0.6, 0, w * 0.7, -h * 0.9);
  p.g.closePath();
  p.fill(0xe8413c);
  p.m(w * 0.8, -h * 0.6).q(w * 0.9, -h * 0.48, w * 0.93, -h * 0.24).line(5, 0xffffff, 0.6);
  // 腰带
  p.m(-w * 0.9, h * 0.02).l(w * 0.64, h * 0.02).line(Math.max(8, h * 0.2), 0xe8413c);
  p.m(-w * 0.9, h * 0.19).l(w * 0.64, h * 0.19).line(3, 0xf6c445);
  // 上沿的亮边、铆钉缝
  p.m(-w * 0.84, -h * 0.5).q(-w * 0.1, -h * 0.6, w * 0.5, -h * 0.84).line(5, 0xffffff, 0.95);
  for (const x of [-0.58, -0.02]) p.m(w * x, -h * 0.6).l(w * x, h * 0.62).line(2, 0x7a8aa8, 0.6);
  for (const [x, y] of [[-0.8, 0.44], [-0.3, 0.5], [0.24, 0.62]] as const) p.dot(w * x, h * y, 2.6).fill(0x6c7a96);
  // 舷窗
  const r = Math.min(h * 0.2, w * 0.13);
  for (const x of [-0.3, 0.12, 0.48]) {
    const y = -h * (x > 0.4 ? 0.42 : 0.34);
    p.dot(w * x, y, r + 4).fill(0x5f6f8e).stroke({ width: 3, color: LINE });
    p.dot(w * x, y, r).fill(0x4fc3f2);
    p.dot(w * x + r * 0.2, y + r * 0.25, r * 0.7).fill({ color: 0x1c6fb0, alpha: 0.45 });
    p.dot(w * x - r * 0.34, y - r * 0.34, r * 0.3).fill({ color: 0xffffff, alpha: 0.95 });
  }
  hull().line(4, LINE);
  // 发动机
  p.box(-w, -h * 0.7, w * 0.16, h * 1.4, 7).fill(0x49536b).line(4, LINE);
  p.m(-w + 6, -h * 0.56).l(-w + 6, h * 0.5).line(4, 0xa9b8d4, 0.8);
  p.m(-w * 0.9, -h * 0.36).l(-w * 0.9, h * 0.36).line(4, 0x7fe3ff, 0.9);
}

/** 把手：一根横杆，抓住了发亮；要两个人一起抓的那种是蓝的，上面两个点。 */
function handle(p: Pencil, def: CraftDef, hd: CraftDef['handles'][number], on: boolean): void {
  const c = handleLocal(def, hd);
  const x = c.x - hd.w / 2;
  const y = c.y - hd.h / 2;
  p.box(x, y, hd.w, hd.h, Math.min(hd.w, hd.h) * 0.36).fill(on ? 0xffd34d : hd.pair ? 0x6cc4f6 : 0xc9d3e2);
  const long = hd.w >= hd.h;
  if (long) p.m(x + 8, y + hd.h * 0.27).l(x + hd.w - 8, y + hd.h * 0.27);
  else p.m(x + hd.w * 0.27, y + 8).l(x + hd.w * 0.27, y + hd.h - 8);
  p.line(Math.max(2.5, Math.min(hd.w, hd.h) * 0.16), 0xffffff, 0.8);
  // 防滑的几道
  const n = Math.max(2, Math.floor((long ? hd.w : hd.h) / 16) - 1);
  for (let k = 1; k <= n; k++) {
    const f = k / (n + 1);
    if (long) p.m(x + hd.w * f, y + hd.h * 0.46).l(x + hd.w * f, y + hd.h * 0.82);
    else p.m(x + hd.w * 0.46, y + hd.h * f).l(x + hd.w * 0.82, y + hd.h * f);
    p.line(2.2, hex(INK), 0.45);
  }
  p.box(x, y, hd.w, hd.h, Math.min(hd.w, hd.h) * 0.36).line(3.5, LINE);
}

/** 喷出来的：酱瓶是一股辣酱带几滴，飞船是一股火，外橙里黄。朝把手推的反方向。 */
function jet(p: Pencil, def: CraftDef, hd: CraftDef['handles'][number], time: number, reduced: boolean): void {
  const c: Pt = handleLocal(def, hd);
  const d = handleDir(hd);
  const sauce = def.look === 'bottle';
  const flick = reduced ? 1 : 0.86 + 0.28 * Math.abs(Math.sin(time * 37 + c.x));
  const len = (sauce ? 84 : 72) * flick;
  const side = { x: -d.y, y: d.x };
  const half = (Math.abs(d.x) * hd.w) / 2 + (Math.abs(d.y) * hd.h) / 2;
  const b = { x: c.x - d.x * half, y: c.y - d.y * half };
  const plume = (spread: number, L: number, color: number, alpha: number): void => {
    p.m(b.x + side.x * spread, b.y + side.y * spread)
      .q(b.x + side.x * spread * 1.3 - d.x * L * 0.5, b.y + side.y * spread * 1.3 - d.y * L * 0.5, b.x - d.x * L, b.y - d.y * L)
      .q(b.x - side.x * spread * 1.3 - d.x * L * 0.5, b.y - side.y * spread * 1.3 - d.y * L * 0.5, b.x - side.x * spread, b.y - side.y * spread);
    p.g.closePath();
    p.fill(color, alpha);
  };
  if (sauce) {
    plume(11, len, 0x8a1510, 0.95);
    plume(8, len * 0.94, SAUCE, 1);
    plume(3.5, len * 0.7, 0xff9a78, 0.95);
    for (let k = 0; k < 4; k++) {
      const u = reduced ? 0.4 + k * 0.15 : (time * 2.2 + k * 0.27) % 1;
      const o = Math.sin(k * 5.1) * 16 * u;
      p.dot(b.x - d.x * len * (0.6 + u * 0.8) + side.x * o, b.y - d.y * len * (0.6 + u * 0.8) + side.y * o, 5 * (1 - u) + 2).fill({ color: SAUCE, alpha: 1 - u * 0.6 });
    }
  } else {
    plume(20, len * 1.12, 0xff6a2c, 0.55);
    plume(14, len, 0xffa53a, 0.95);
    plume(7, len * 0.62, 0xfff4b8, 1);
  }
}
