/**
 * 会动的台子走哪条路、什么时候来（12-22）：以前升降台停在画面外面的时候，底下看着就是一块空地，没人知道在这儿等着就有车下来，
 * Steve 和朋友在汤圆填渠就走过头、掉回了最底下。一路钉一颗颗圆点；两头各立一块小圆牌，箭头是从这儿往哪边去，外面一圈慢慢填满，
 * 满了台子就到、牌子变黄；台子正面一块小牌，亮着的箭头是它（接下来）往哪边。
 * 要命的（刀、牙签、电）、海鸥不画，绕圈走的没有牌子。只看 sim.time，手机局里别的手机画得一样。
 */
import { Container, Graphics } from 'pixi.js';
import type { Level, MoverDef, Pt } from '../physics/level';
import { moverAt } from '../physics/motion';

/** 圆点隔多远（px）；牌子立在台子停的地方上面多高：人站上去，牌子还在他名字上面。 */
const GAP = 30;
const SIGN_UP = 106;
/** 台子前头亮几颗：看得出它正往这边来。 */
const AHEAD = 5;
const DARK = 0x2a1f3a;
const CREAM = 0xfff6e6;
const SUN = 0xffd34d;

export interface Stop extends Pt {
  /** 从这一头出发往哪边（弧度）。 */
  dir: number;
  /** 一圈里第几秒到这一头。 */
  at: number;
}

export interface Timetable {
  stops: [Stop, Stop];
  /** 一来一回几秒、两头各停几秒、离开一头到再回来几秒。 */
  cycle: number;
  wait: number;
  away: number;
}

/** 一来一回的台子的时刻表（和 motion.ts 的 moverAt 对得上）；绕圈的、不动的没有。 */
export function timetable(m: MoverDef): Timetable | null {
  if (m.loop || !m.path.length || !(m.speed > 0)) return null;
  const pts: Pt[] = [{ x: m.x, y: m.y }, ...m.path];
  const wait = Math.max(0, m.wait ?? 0);
  let there = wait * (pts.length - 2);
  for (let i = 1; i < pts.length; i++) there += Math.hypot((pts[i] as Pt).x - (pts[i - 1] as Pt).x, (pts[i] as Pt).y - (pts[i - 1] as Pt).y) / m.speed;
  if (!(there > 0)) return null;
  const stop = (k: number, next: number, at: number): Stop => {
    const a = pts[k] as Pt;
    const b = pts[next] as Pt;
    return { x: a.x, y: a.y, dir: Math.atan2(b.y - a.y, b.x - a.x), at };
  };
  const n = pts.length - 1;
  return { stops: [stop(0, 1, 2 * there + wait), stop(n, n - 1, there)], cycle: 2 * (there + wait), wait, away: 2 * there + wait };
}

const mod = (a: number, b: number): number => ((a % b) + b) % b;

/** 第 t 秒：台子停在这一头没有；没有的话等了几成（0 刚走，1 马上到）。 */
export function stopState(m: MoverDef, w: Timetable, k: 0 | 1, t: number): { here: boolean; k: number } {
  const since = mod(t + (m.phase ?? 0) - w.stops[k].at, w.cycle);
  return since < w.wait ? { here: true, k: 1 } : { here: false, k: Math.min(1, (since - w.wait) / w.away) };
}

/** 正往（停着的时候：接下来往）终点那一头去。 */
export function outward(m: MoverDef, w: Timetable, t: number): boolean {
  const u = mod(t + (m.phase ?? 0), w.cycle);
  return u < w.stops[1].at || u >= w.stops[0].at;
}

/** 一路上的圆点：台子的正中间走过的地方，两头让开一点。 */
export function dotsOf(m: MoverDef): Pt[] {
  const pts: Pt[] = [{ x: m.x, y: m.y }, ...m.path, ...(m.loop ? [{ x: m.x, y: m.y }] : [])].map((p) => ({ x: p.x + m.w / 2, y: p.y + m.h / 2 }));
  const out: Pt[] = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as Pt;
    const b = pts[i] as Pt;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.round(len / GAP));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

const rides = (m: MoverDef): boolean => !m.deadly && m.kind !== 'gull' && m.path.length > 0 && m.speed > 0;

/** 一个尖角（箭头），中心在 x、y，朝 dir。 */
function arrow(g: Graphics, x: number, y: number, dir: number, r: number): Graphics {
  const c = Math.cos(dir);
  const s = Math.sin(dir);
  const at = (a: number, b: number): number[] => [x + c * a - s * b, y + s * a + c * b];
  return g.poly([...at(r, 0), ...at(-r * 0.62, -r * 0.92), ...at(-r * 0.62, r * 0.92)]);
}

interface One {
  m: MoverDef;
  table: Timetable | null;
  c: Container;
  dots: Pt[];
  lit: Graphics;
  signs: { g: Graphics; key: string }[];
  plate: Graphics | null;
  /** 上一次画的：最近的圆点、朝哪边。 */
  near: number;
  out: boolean | null;
}

export class Rails {
  readonly view = new Container();
  private readonly all: (One | null)[];

  constructor(level: Level) {
    this.all = (level.movers ?? []).map((m) => {
      if (!rides(m)) return null;
      const c = new Container();
      const still = new Graphics();
      const lit = new Graphics();
      const dots = dotsOf(m);
      for (const d of dots) still.circle(d.x, d.y, 6).fill({ color: DARK, alpha: 0.5 }).circle(d.x, d.y, 3.4).fill({ color: CREAM, alpha: 0.85 });
      const table = timetable(m);
      const signs = (table?.stops ?? []).map((s) => {
        const x = s.x + m.w / 2;
        still.moveTo(x, s.y + m.h / 2).lineTo(x, s.y - SIGN_UP).stroke({ width: 5, color: DARK, alpha: 0.6, cap: 'round' });
        const g = new Graphics();
        g.position.set(x, s.y - SIGN_UP);
        return { g, key: '' };
      });
      c.addChild(still, lit, ...signs.map((s) => s.g));
      this.view.addChild(c);
      return { m, table, c, dots, lit, signs, plate: table && m.w >= 90 && m.h >= 16 ? new Graphics() : null, near: -1, out: null };
    });
  }

  /** 第 i 个台子正面的小牌：挂到它自己的容器里，跟着走（terrain.ts）。 */
  plate(i: number): Graphics | null {
    return this.all[i]?.plate ?? null;
  }

  update(t: number): void {
    for (const o of this.all) {
      if (!o) continue;
      const { m, table } = o;
      o.c.visible = m.until === undefined || t < m.until;
      if (!o.c.visible || !table) continue;
      const out = outward(m, table, t);
      // 牌子
      o.signs.forEach((s, k) => {
        const st = stopState(m, table, k as 0 | 1, t);
        const key = st.here ? 'here' : String(Math.floor(st.k * 36));
        if (key !== s.key) sign(s.g.clear(), (table.stops[k] as Stop).dir, st.here, Math.floor(st.k * 36) / 36);
        s.key = key;
      });
      // 台子前头的几颗亮起来
      const at = moverAt(m, t);
      const x = at.x + m.w / 2;
      const y = at.y + m.h / 2;
      let near = 0;
      let d = Infinity;
      o.dots.forEach((p, i) => {
        const q = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (q < d) [d, near] = [q, i];
      });
      const parked = o.signs.some((s) => s.key === 'here');
      const mark = parked ? -2 : near;
      if (mark !== o.near || out !== o.out) {
        o.lit.clear();
        if (!parked)
          for (let k = 1; k <= AHEAD; k++) {
            const p = o.dots[near + (out ? k : -k)];
            if (p) o.lit.circle(p.x, p.y, 5).fill({ color: SUN, alpha: 1 - (k - 1) / (AHEAD + 1) });
          }
        o.near = mark;
      }
      if (out !== o.out) {
        o.out = out;
        if (o.plate) plate(o.plate.clear(), m, out);
      }
    }
  }
}

/** 小圆牌：外面一圈填到 k，箭头朝 dir；台子到了整块变黄。 */
function sign(g: Graphics, dir: number, here: boolean, k: number): void {
  g.circle(0, 0, 19).fill({ color: DARK, alpha: 0.9 });
  if (here) g.circle(0, 0, 15.5).fill(SUN);
  else {
    g.circle(0, 0, 14.5).stroke({ width: 4, color: CREAM, alpha: 0.22 });
    if (k > 0.01) g.moveTo(0, -14.5).arc(0, 0, 14.5, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).stroke({ width: 4, color: SUN });
  }
  arrow(g, 0, 0, dir, 8).fill(here ? DARK : CREAM);
}

/** 台子正面的小牌：两个箭头，亮的那个是它（接下来）往哪边。 */
function plate(g: Graphics, m: MoverDef, out: boolean): void {
  const last = m.path[m.path.length - 1] as Pt;
  const dx = last.x - m.x;
  const dy = last.y - m.y;
  const up = Math.abs(dy) >= Math.abs(dx);
  // 往终点那边是哪个方向：上下走的看上下，别的看左右
  const go = up ? (dy < 0 ? -Math.PI / 2 : Math.PI / 2) : dx < 0 ? Math.PI : 0;
  const x = m.w / 2;
  const y = m.h / 2 + 1.5;
  const h = Math.min(17, m.h - 5);
  g.roundRect(x - 24, y - h / 2, 48, h, h / 2).fill({ color: DARK, alpha: 0.88 });
  // 左右走的，箭头排在它指的那边
  const side = up ? (go < 0 ? -1 : 1) : Math.cos(go);
  arrow(g, x + 11 * side, y, go, h * 0.36).fill({ color: out ? SUN : CREAM, alpha: out ? 1 : 0.35 });
  arrow(g, x - 11 * side, y, go + Math.PI, h * 0.36).fill({ color: out ? CREAM : SUN, alpha: out ? 0.35 : 1 });
}
