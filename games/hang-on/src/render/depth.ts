/**
 * 2.5D（A8）：台子、会动的台子、转杆、跷跷板、箱子、烫锅和电轨画成有厚度的块。
 *
 * 正面还是 Terrain 和 Stage 画的那一面（物理的那条边），这里只画它后面露出来的侧面：
 * 每个点往镜头中心缩一点，背面的点 = 镜头中心 + (正面的点 − 镜头中心) × F / (F + 厚度)。
 * 正面四条边各连一块侧面，只画从镜头这边看得见的（边的外法线朝着镜头中心那边的）；
 * 正面画在这一层前面，挡住的部分自然看不见。镜头往右走，台子的左侧面露出来；
 * 人在高处往下看，台子的顶面露出来。光从左上来：朝上的面最亮，朝下的最暗。
 *
 * 每帧只画镜头里的东西（几十块，几毫秒都不到）；减弱动效时照样画（它不晃不闪，只是跟着镜头）。
 * 物理不看它：站的、抓的还是正面那条边。
 */
import { Container, Graphics } from 'pixi.js';
import type { HazardDef, Level, Pt, Rect } from '../physics/level';
import { moverAt, spinnerAngle } from '../physics/motion';
import type { SimView } from './view';
import { hex, materialOf, mix, OUTLINE, WORLD_MATERIAL, type MaterialStyle, type WorldId } from './art';

/** 焦距（世界像素）：越小透视越猛。800 时 80 px 厚的台子，离镜头中心 300 px 的地方露出约 27 px 的侧面。 */
export const FOCAL = 800;
/** 光从哪来（从面指向光）：左上偏上。 */
const LIGHT = (() => {
  const x = -0.35;
  const y = -1;
  const m = Math.hypot(x, y);
  return { x: x / m, y: y / m };
})();

interface Box {
  /** 正面的角，顺时针：四个，或者削了角的八个（从左上角右边那点起；单数的边是角）。 */
  pts: Pt[];
  depth: number;
  style: MaterialStyle;
  alpha: number;
}

interface Shade {
  light: string;
  dark: string;
}

/** 世界的「看得见的范围」：镜头中心、半宽半高（世界坐标）。 */
export interface DepthView {
  x: number;
  y: number;
  halfW: number;
  halfH: number;
}

/** 一块侧面多亮（-1 背光 … 1 正对着光）：外法线和光的方向点乘。 */
function facing(n: Pt): number {
  return n.x * LIGHT.x + n.y * LIGHT.y;
}

/** 正面一点往镜头中心缩到背面。 */
function back(p: Pt, vp: Pt, s: number): Pt {
  return { x: vp.x + (p.x - vp.x) * s, y: vp.y + (p.y - vp.y) * s };
}

/** 正面是圆角的，后面的侧面也得削角，不然角上戳出一截来。round：正面的圆角多大。 */
function rectPts(r: Rect, round = 0): Pt[] {
  const { x, y } = r;
  const e = x + r.w;
  const b = y + r.h;
  const c = Math.min(round, r.w / 2, r.h / 2) * 0.586;
  if (c < 1) return [{ x, y }, { x: e, y }, { x: e, y: b }, { x, y: b }];
  return [{ x: x + c, y }, { x: e - c, y }, { x: e, y: y + c }, { x: e, y: b - c }, { x: e - c, y: b }, { x: x + c, y: b }, { x, y: b - c }, { x, y: y + c }];
}

/** 一块平台的正面圆角多大（和 Terrain 画的一样）。 */
export function roundOf(r: Pick<Rect, 'w' | 'h' | 'kind'>, texture: string): number {
  if (r.kind === 'peg') return 5;
  if (r.kind === 'cookie') return Math.min(12, r.h / 2);
  return Math.min(texture === 'ceramic' ? 14 : texture === 'cloth' ? 6 : 10, r.h / 2);
}

/** 一块平台多厚：细筷子、钉子是圆棍（厚度 = 粗细），饼干薄一点，别的都是 70 px 的块。 */
export function depthOf(r: Rect): number {
  if (r.kind === 'peg') return 24;
  if (r.kind === 'cookie') return 42;
  const thin = r.h <= 26 && r.w >= r.h * 3;
  if (thin) return Math.max(10, r.h);
  return 80;
}

export class Depth {
  readonly view = new Container();
  private readonly g = new Graphics();
  private readonly shades = new Map<MaterialStyle, Shade>();

  constructor(
    private readonly level: Level,
    private readonly world: WorldId,
  ) {
    this.view.addChild(this.g);
  }

  private style(material: string | undefined): MaterialStyle {
    return materialOf(material ?? WORLD_MATERIAL[this.world]);
  }

  /** 每帧：镜头中心 vp，看得见的范围 view。 */
  update(sim: SimView, view: DepthView): void {
    const g = this.g.clear();
    const vp = { x: view.x, y: view.y };
    const margin = 220;
    const x0 = view.x - view.halfW - margin;
    const x1 = view.x + view.halfW + margin;
    const y0 = view.y - view.halfH - margin;
    const y1 = view.y + view.halfH + margin;
    const seen = (r: Rect): boolean => r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0;
    const boxes: Box[] = [];
    const level = this.level;
    const t = sim.time;
    for (const [i, r] of level.rects.entries()) {
      if (r.hidden && !sim.hiddenRevealed?.[i]) continue;
      if (r.until !== undefined && t >= r.until) continue;
      if (!seen(r)) continue;
      const style = this.style(r.material);
      boxes.push({ pts: rectPts(r, roundOf(r, style.texture)), depth: depthOf(r), style, alpha: 1 });
    }
    for (const m of level.movers ?? []) {
      if (m.kind === 'gull') continue;
      if (m.until !== undefined && t >= m.until) continue;
      const at = moverAt(m, t);
      const r = { ...m, x: at.x, y: at.y };
      if (!seen(r)) continue;
      if (m.deadly) boxes.push({ pts: rectPts(r), depth: 34, style: this.hazardStyle(m.hazard ?? 'spike'), alpha: 1 });
      else boxes.push({ pts: rectPts(r, roundOf(r, this.style(m.material).texture)), depth: depthOf(r), style: this.style(m.material), alpha: 1 });
    }
    // 踩板门（11-13）：门在物理（或快照）说的地方，踏板不动
    (sim.gates ?? []).forEach((gv, k) => {
      const gd = level.gates?.[k];
      const r = { x: gv.x, y: gv.y, w: gv.w, h: gv.h };
      if (gd && seen(r)) boxes.push({ pts: rectPts(r), depth: depthOf(r), style: this.style(gd.material), alpha: 1 });
    });
    for (const pd of level.plates ?? []) if (seen(pd)) boxes.push({ pts: rectPts(pd), depth: depthOf(pd), style: this.style(pd.material ?? 'metal'), alpha: 1 });
    for (const sp of level.spinners ?? []) {
      if (sp.until !== undefined && t >= sp.until) continue;
      const reach = sp.len + 30;
      if (sp.pivot.x + reach < x0 || sp.pivot.x - reach > x1 || sp.pivot.y + reach < y0 || sp.pivot.y - reach > y1) continue;
      const a0 = spinnerAngle(sp, t);
      const h = sp.h ?? 16;
      const style = sp.deadly ? this.hazardStyle('zap') : this.style(sp.material);
      for (let j = 0; j < Math.max(1, sp.arms); j++) {
        const a = a0 + (j * 2 * Math.PI) / Math.max(1, sp.arms);
        const c = Math.cos(a);
        const s = Math.sin(a);
        const at = (lx: number, ly: number): Pt => ({ x: sp.pivot.x + lx * c - ly * s, y: sp.pivot.y + lx * s + ly * c });
        boxes.push({ pts: [at(0, -h / 2), at(sp.len, -h / 2), at(sp.len, h / 2), at(0, h / 2)], depth: Math.max(10, h), style, alpha: 1 });
      }
    }
    for (const h of level.hazards ?? []) {
      if (h.until !== undefined && t >= h.until) continue;
      if ((h.kind ?? 'spike') === 'spike' || !seen(h)) continue;
      boxes.push({ pts: rectPts(h), depth: h.kind === 'hot' ? 60 : 30, style: this.hazardStyle(h.kind ?? 'zap'), alpha: 1 });
    }
    // 蒸笼（后厨，A10）：竹子的侧面
    for (const v of level.vents ?? []) {
      if (v.until !== undefined && t >= v.until) continue;
      if (seen(v)) boxes.push({ pts: rectPts(v), depth: Math.max(60, Math.min(110, v.w)), style: this.style(v.material ?? 'bamboo'), alpha: 1 });
    }
    sim.fadings.forEach((f) => {
      if (!seen(f)) return;
      const alpha = f.on ? (f.left < 0.8 ? 0.45 + 0.55 * (f.left / 0.8) : 1) : f.left < 0.35 ? 0.6 * (1 - f.left / 0.35) : 0;
      if (alpha <= 0.02) return;
      boxes.push({ pts: rectPts(f), depth: depthOf({ ...f, kind: 'cookie' }), style: this.cookieStyle(), alpha });
    });
    for (const prop of sim.props) {
      // 钥匙、灯笼（老宅）是小的、不方的东西，大石头（11-26）是圆的，不画侧面
      if (prop.kind === 'key' || prop.kind === 'lantern' || prop.kind === 'boulder' || prop.kind === 'flour' || prop.kind === 'craft') continue;
      const c = Math.cos(prop.angle);
      const s = Math.sin(prop.angle);
      const at = (lx: number, ly: number): Pt => ({ x: prop.x + lx * c - ly * s, y: prop.y + lx * s + ly * c });
      const w = prop.w / 2;
      const hh = prop.h / 2;
      const style = prop.kind === 'tray' ? TRAY : prop.kind === 'ingot' ? INGOT : this.style(undefined);
      const depth = prop.kind === 'crate' ? Math.min(90, prop.w) : prop.kind === 'tray' ? 40 : 50;
      boxes.push({ pts: [at(-w, -hh), at(w, -hh), at(w, hh), at(-w, hh)], depth, style, alpha: 1 });
    }
    // 离镜头远的先画：近处的侧面压在远处的上面
    boxes.sort((a, b) => dist2(b, vp) - dist2(a, vp));
    for (const b of boxes) this.box(g, b, vp);
  }

  /** 一块的侧面：看得见的每条边连一块，按朝向上色，后边描一道线。 */
  private box(g: Graphics, b: Box, vp: Pt): void {
    const s = FOCAL / (FOCAL + b.depth);
    const shade = this.shade(b.style);
    const backs = b.pts.map((p) => back(p, vp, s));
    const sides = b.pts.length;
    for (let i = 0; i < sides; i++) {
      const corner = sides === 8 && i % 2 === 1;
      const a = b.pts[i] as Pt;
      const c = b.pts[(i + 1) % sides] as Pt;
      // 顺时针的边，外法线 = (dy, -dx) 归一
      const dx = c.x - a.x;
      const dy = c.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const n = { x: dy / len, y: -dx / len };
      // 镜头中心在这条边外面，背面的边就往外挪，这块侧面露出来
      if ((vp.x - a.x) * n.x + (vp.y - a.y) * n.y <= 0) continue;
      const ba = backs[i] as Pt;
      const bc = backs[(i + 1) % sides] as Pt;
      const lit = (facing(n) + 1) / 2;
      // 往里越深越暗：分三条，前面本色，后面压暗，像光照不进去
      for (let k = 0; k < BANDS.length - 1; k++) {
        const t0 = BANDS[k] as number;
        const t1 = BANDS[k + 1] as number;
        const p0 = lerp(a, ba, t0);
        const p1 = lerp(c, bc, t0);
        const p2 = lerp(c, bc, t1);
        const p3 = lerp(a, ba, t1);
        const color = mix(shade.dark, shade.light, Math.max(0, lit - k * 0.14));
        g.poly([p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y]).fill({ color, alpha: b.alpha });
      }
      // 远处那条边描一道，卡通的轮廓
      g.moveTo(ba.x, ba.y).lineTo(bc.x, bc.y).stroke({ width: 2, color: hex(OUTLINE), alpha: 0.55 * b.alpha });
      // 侧面和正面的接缝：朝上的面在接缝亮一道（像磨圆的边）
      if (n.y < -0.5 && !corner) g.moveTo(a.x, a.y).lineTo(c.x, c.y).stroke({ width: 2, color: 0xffffff, alpha: 0.22 * b.alpha });
    }
  }

  private shade(m: MaterialStyle): Shade {
    let s = this.shades.get(m);
    if (!s) {
      // 亮面在亮边和本色之间，暗面比暗部再深一点
      const light = '#' + mix(m.light, m.base, 0.35).toString(16).padStart(6, '0');
      const dark = '#' + mix(m.dark, '#000000', 0.25).toString(16).padStart(6, '0');
      s = { light, dark };
      this.shades.set(m, s);
    }
    return s;
  }

  private hazardStyle(kind: NonNullable<HazardDef['kind']>): MaterialStyle {
    const w = this.world;
    if (kind === 'hot') return w === 'van' ? HOT_VAN : w === 'kitchen' ? HOT_KITCHEN : w === 'snow' ? HOT_SNOW : w === 'house' ? HOT_HOUSE : w === 'space' ? HOT_SPACE : HOT_TABLE;
    if (kind === 'zap') return w === 'van' || w === 'snow' ? ZAP_VAN : w === 'kitchen' ? ZAP_KITCHEN : w === 'house' ? ZAP_HOUSE : w === 'space' ? ZAP_SPACE : ZAP_TABLE;
    return w === 'van' ? SPIKE_VAN : w === 'kitchen' ? SPIKE_KITCHEN : w === 'snow' ? SPIKE_SNOW : w === 'house' ? SPIKE_HOUSE : w === 'space' ? SPIKE_SPACE : SPIKE_TABLE;
  }

  private cookieStyle(): MaterialStyle {
    return this.world === 'van' ? this.style('metal') : COOKIE;
  }
}

/** 侧面往里分的三条（0 = 正面那条边，1 = 后边）。 */
const BANDS = [0, 0.45, 0.78, 1];

function lerp(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function dist2(b: Box, vp: Pt): number {
  let x = 0;
  let y = 0;
  for (const p of b.pts) {
    x += p.x;
    y += p.y;
  }
  x = x / b.pts.length - vp.x;
  y = y / b.pts.length - vp.y;
  return x * x + y * y;
}

// 要命的东西和饼干的侧面颜色（和 Terrain 画的正面配）
const HOT_TABLE: MaterialStyle = { base: '#8e1b10', dark: '#4a0c06', light: '#d8432a', detail: '#ffb37a', texture: 'wood' };
const HOT_VAN: MaterialStyle = { base: '#2b2b30', dark: '#141418', light: '#5a5a66', detail: '#ff6a2c', texture: 'metal' };
const ZAP_TABLE: MaterialStyle = { base: '#2a2226', dark: '#151013', light: '#5a4a50', detail: '#ff7a2f', texture: 'metal' };
const ZAP_VAN: MaterialStyle = { base: '#1f1f24', dark: '#0e0e12', light: '#f6c445', detail: '#f6c445', texture: 'metal' };
const SPIKE_TABLE: MaterialStyle = { base: '#c99a5b', dark: '#8a5a2b', light: '#f0d9a8', detail: '#fff4dc', texture: 'wood' };
const SPIKE_VAN: MaterialStyle = { base: '#4a5466', dark: '#2a303b', light: '#c9d3e0', detail: '#c9d3e0', texture: 'metal' };
const COOKIE: MaterialStyle = { base: '#e2b06a', dark: '#a56f2e', light: '#f6d49a', detail: '#a56f2e', texture: 'wood' };
// 后厨（A10）：炒锅是生铁，灭蚊灯是黑塑料壳，刀架是深色木头
const HOT_KITCHEN: MaterialStyle = { base: '#2b2b2e', dark: '#141416', light: '#55555c', detail: '#ff8a2c', texture: 'metal' };
const ZAP_KITCHEN: MaterialStyle = { base: '#1c2430', dark: '#0d1118', light: '#3a4658', detail: '#8f9dff', texture: 'metal' };
const SPIKE_KITCHEN: MaterialStyle = { base: '#4a3428', dark: '#2a1c14', light: '#7a5a44', detail: '#dfe6ee', texture: 'wood' };
// 雪山（A10）：火盆是铁的，冰锥是半透明的冰
const HOT_SNOW: MaterialStyle = { base: '#3a2f2a', dark: '#1c1512', light: '#6a5446', detail: '#ff8a2c', texture: 'metal' };
const SPIKE_SNOW: MaterialStyle = { base: '#9cc9e6', dark: '#5f8fb0', light: '#e8f6ff', detail: '#ffffff', texture: 'ice' };
// 老宅（A10）：炭盆是铜的，老电线钉在深色木板上，碎瓷片是白瓷
const HOT_HOUSE: MaterialStyle = { base: '#6b4a2a', dark: '#3a2614', light: '#a8783e', detail: '#ff8a2c', texture: 'metal' };
const ZAP_HOUSE: MaterialStyle = { base: '#3a2a22', dark: '#1e1410', light: '#5e463a', detail: '#ffd27a', texture: 'wood' };
const SPIKE_HOUSE: MaterialStyle = { base: '#e8e2d4', dark: '#a8a090', light: '#ffffff', detail: '#3b5ba5', texture: 'ceramic' };
// 太空站（A10）：推进器是深灰的喷口，激光栅栏的发射器是黑的，碎片是撕开的铝板
const HOT_SPACE: MaterialStyle = { base: '#3a4052', dark: '#1c2030', light: '#6a7488', detail: '#7fd8ff', texture: 'metal' };
const ZAP_SPACE: MaterialStyle = { base: '#1a1d2a', dark: '#0b0d14', light: '#3a4058', detail: '#ff4d6d', texture: 'metal' };
const SPIKE_SPACE: MaterialStyle = { base: '#a9b2c4', dark: '#5f6a80', light: '#e8eef8', detail: '#f28b3c', texture: 'metal' };
// 物件（A9d、A10）：金元宝、红漆托盘
const INGOT: MaterialStyle = { base: '#e8b23a', dark: '#a87418', light: '#ffe08a', detail: '#fff1b8', texture: 'metal' };
const TRAY: MaterialStyle = { base: '#b3262b', dark: '#6e1216', light: '#e0525a', detail: '#f2c14e', texture: 'wood' };
