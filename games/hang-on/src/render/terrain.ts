/**
 * 关卡的画法（A3）：平台按材质贴图（茶布、木头、瓷、钢、冰），细木条画成筷子，小块是筷子架；
 * 饼干平台会抖会消失，蜡烛顶上有火苗、被弹到就压一下；检查点是灯，亮了就发光；终点是面旗子。
 * 原版那套难的机关（A6）：要命的东西（桌上是牙签、红油锅、电炉丝；温哥华是铁栏杆尖、夜市烤炉、天车电轨），
 * 会动的平台和会转的杆子按 sim.time 摆（和物理同一套算法，手机局里别的手机也对得上）。
 * 踩板门（11-13）：踏板是一块矮按钮，踩下去按钮沉下去、亮起来；门是一块带色条的墙，挪到物理说的地方。
 * 踏板和它开的门同一个颜色（第几扇门一个色），看得出哪块开哪扇。
 * 中餐馆后厨（A10）：要命的东西是一排刀、坐在火上的炒锅、灭蚊灯；蒸笼是一摞竹蒸笼，快喷了盖子跳，喷的时候一柱白汽往上冒；
 * 检查点是出菜口的保温灯。
 * 雪山缆车（A10）：台子上都积着一层雪；要命的东西是冰锥、篝火、漏电的电轨；缆绳两头是站的大轮子，缆椅、缆车厢按 liftChairs 摆；
 * 检查点是木屋的马灯；冰溜子（`slip`）是一层亮晶晶的冰壳。
 * 老宅找钥匙（A10）：木头台子上一道红漆，青砖墙顶一道黛瓦；要命的东西是一地碎瓷片、炭盆、漏电的老电线；检查点是灯台上的油灯；
 * 钥匙开的门是一扇钉着铜钉的木门，中间挂一把铜锁（开了锁就没了）；墙上的灯是烛台，灭着的只有一根灯芯。
 * 太空站（A10）：白舱壁顶上一道青色的灯带，扶手是金属的把杆；要命的东西是撕开的铝板碎片、推进器的喷口（喷蓝白的火）、
 * 激光栅栏（两头发射器，中间一道红光）；检查点是信标灯；失重区是一块淡淡的光场，里面浮着小光点；拉杆拉下去把手往下扳、灯变绿，
 * 拉杆底座和它开的门同一个颜色。
 * 静态的东西只画一次，动的每帧更新。
 */
import { Container, Graphics } from 'pixi.js';
import { shakeState } from '../physics/mechanics-b';
import { drawGull } from './mechanics-b';
import { CFG } from '../physics/config';
import { leverRect, opensOf, type GateDef, type HazardDef, type Level, type LiftDef, type PendulumDef, type PlateDef, type Rect, type VentDef, type WindDef } from '../physics/level';
import { liftChairs, moverAt, pendulumAt, spinnerAngle, ventColumn, ventState, windDir, windState } from '../physics/motion';
import type { SimView } from './view';
import { bedOf, drawPot, drawSpikes } from './hazards';
import type { Paint } from './paints';
import { Rails } from './rails';
import { beamOf, glow, materialOf, mix, OUTLINE, INK, paintFill, sinkInto, textures, hex, WORLD_MATERIAL, type MaterialStyle, type Palette, type Textures, worldOf, type WorldId } from './art';

const rr = (g: Graphics, r: Rect, rad: number): Graphics => g.roundRect(r.x, r.y, r.w, r.h, Math.min(rad, r.h / 2, r.w / 2));

export class Terrain {
  readonly view = new Container();
  private readonly ground = new Graphics();
  private readonly fadingG: Graphics[] = [];
  private readonly springG: { body: Graphics; flame: Graphics; c: Container }[] = [];
  private readonly lamps = new Graphics();
  private readonly flag = new Graphics();
  private readonly goal = new Graphics();
  private readonly hazardG = new Graphics();
  /** 要命的东西会动的那一层：冒泡、冒烟、电火花。 */
  private readonly hazardFx = new Graphics();
  private readonly moverC: Container[] = [];
  /** 会动的台子走哪条路、什么时候来（rails.ts）。 */
  private readonly rails: Rails;
  private readonly hiddenG: { index: number; g: Graphics }[] = [];
  private readonly spinnerC: Container[] = [];
  /** 踩板门：每块踏板的按钮（按下去换画法），每扇门一个容器（每帧挪）。 */
  private readonly plateG: { cap: Graphics; on: boolean | null; def: PlateDef; color: number }[] = [];
  private readonly gateC: Container[] = [];
  /** 蒸笼（后厨，A10）：每摞的盖子（每帧按喷汽的钟跳、抬），和所有汽柱画在一层。 */
  private readonly ventLids: Graphics[] = [];
  private readonly steamG = new Graphics();
  /** 雪山缆车（A10）：每根缆绳上的椅子，每帧挪到 liftChairs 算的地方，收在站里的不画。 */
  private readonly chairC: Container[][] = [];
  /** 老宅（A10）：钥匙开的门上的铜锁（第几扇门，门一动就不画），墙上的烛台（每帧画火苗）。 */
  private readonly locks: (Graphics | undefined)[] = [];
  private readonly sconceG = new Graphics();
  /** 太空站（A10）：失重区的光场（每帧画浮着的光点）、拉杆（每帧按拉没拉画），拉杆的颜色跟它开的门。 */
  private readonly floatG = new Graphics();
  private readonly leverG = new Graphics();
  private readonly leverColors: number[] = [];
  /** 定时塌的东西（until）：快到点抖、变淡，到点不画。base 是它这一帧本来该在的位置。 */
  private readonly timed: { c: Container; until: number; base: () => { x: number; y: number }; k?: number }[] = [];
  /** 摆锤（A12）：每个的绳子和锤。 */
  private readonly pendulumV: { def: PendulumDef; rope: Graphics; bob: Container }[] = [];
  /** 阵风（A12）：每块的风丝。 */
  private readonly windV: { def: WindDef; g: Graphics }[] = [];
  private lampState = -2;
  private readonly tex: Textures;
  private t = 0;

  constructor(
    private readonly level: Level,
    private readonly world: WorldId,
    private readonly pal: Palette,
    private readonly reduced = false,
  ) {
    this.tex = textures();
    this.rails = new Rails(level);
    this.view.addChild(this.floatG, this.rails.view, this.goal, this.ground, this.lamps, this.flag);
    // 坐不住的场地没有终点和旗子
    if (!level.arena) this.drawGoal();
    let crumbleK = 0;
    for (const [index, r] of level.rects.entries()) {
      if (r.hidden) {
        const g = new Graphics();
        this.platform(g, r);
        g.roundRect(r.x, r.y - 3, r.w, 7, 3).fill(0xfffcf3);
        for (let x = r.x + 9; x < r.x + r.w; x += 21) g.circle(x, r.y + 10, 2).fill({ color: 0xfffcf3, alpha: 0.8 });
        g.visible = false;
        this.view.addChild(g);
        this.hiddenG.push({ index, g });
        if (r.until !== undefined || r.crumble !== undefined) this.timed.push({ c: g, until: r.until ?? Infinity, base: () => ({ x: 0, y: 0 }), ...(r.crumble !== undefined ? { k: crumbleK++ } : {}) });
        continue;
      }
      if (r.until === undefined && r.crumble === undefined) {
        this.platform(this.ground, r);
        continue;
      }
      // 会塌的平台单独一块，好抖、好藏；有人碰了才塌的（A12）按 sim.crumbleState 的第几个
      const g = new Graphics();
      this.platform(g, r);
      if (r.crumble !== undefined) this.cracks(g, r);
      this.view.addChild(g);
      this.timed.push({ c: g, until: r.until ?? Infinity, base: () => ({ x: 0, y: 0 }), ...(r.crumble !== undefined ? { k: crumbleK++ } : {}) });
    }
    // 会动的平台：在自己的原点上画好，每帧整块挪过去（贴图跟着走）
    for (const [i, m] of (level.movers ?? []).entries()) {
      const c = new Container();
      const g = new Graphics();
      const local = { ...m, x: 0, y: 0 };
      if (m.deadly) this.hazard(g, { ...local, kind: m.hazard ?? 'spike' });
      else if (m.kind !== 'gull') this.platform(g, local);
      c.addChild(g);
      const plate = this.rails.plate(i);
      if (plate) c.addChild(plate);
      this.view.addChild(c);
      this.moverC.push(c);
      if (m.until !== undefined) this.timed.push({ c, until: m.until, base: () => ({ x: c.x, y: c.y }) });
    }
    // 摆锤（A12）：绳子每帧重画，锤在自己的原点上画好、每帧挪过去转一下
    for (const def of level.pendulums ?? []) {
      const rope = new Graphics();
      const bob = new Container();
      const g = new Graphics();
      this.bob(g, def);
      bob.addChild(g);
      this.view.addChild(rope, bob);
      this.pendulumV.push({ def, rope, bob });
    }
    // 阵风（A12）：一块里画风丝，每帧重画
    for (const def of level.winds ?? []) {
      const g = new Graphics();
      this.view.addChild(g);
      this.windV.push({ def, g });
    }
    // 会转的杆子：轴心是原点，每根杆子朝自己的方向画，每帧整个转
    for (const sp of level.spinners ?? []) {
      const c = new Container();
      c.position.set(sp.pivot.x, sp.pivot.y);
      for (let j = 0; j < Math.max(1, sp.arms); j++) {
        const g = new Graphics();
        this.spinnerArm(g, sp.len, sp.h ?? 16, !!sp.deadly, sp.material);
        g.rotation = (j * 2 * Math.PI) / Math.max(1, sp.arms);
        c.addChild(g);
      }
      const hub = new Graphics();
      this.spinnerHub(hub, sp.h ?? 16, !!sp.deadly);
      c.addChild(hub);
      this.view.addChild(c);
      this.spinnerC.push(c);
      if (sp.until !== undefined) this.timed.push({ c, until: sp.until, base: () => ({ x: sp.pivot.x, y: sp.pivot.y }) });
    }
    for (const h of level.hazards ?? []) this.hazard(this.hazardG, h);
    this.view.addChild(this.hazardG, this.hazardFx);
    // 踩板门：门在自己的原点上画好，每帧整块挪；踏板的底座画一次，按钮按状态重画
    const gates = level.gates ?? [];
    const keyed = new Set((level.keys ?? []).map((k) => k.opens));
    gates.forEach((gd, k) => {
      const c = new Container();
      const g = new Graphics();
      c.addChild(g);
      if (keyed.has(gd.id)) {
        // 钥匙开的门（老宅）：木门加一把铜锁
        this.lockedDoor(g, { ...gd, x: 0, y: 0 });
        const lock = new Graphics();
        this.padlock(lock, gd.w / 2, gd.h / 2);
        c.addChild(lock);
        this.locks[k] = lock;
      } else this.gate(g, { ...gd, x: 0, y: 0 }, linkColor(k));
      c.position.set(gd.x, gd.y);
      this.view.addChild(c);
      this.gateC.push(c);
    });
    for (const ld of level.levers ?? []) this.leverColors.push(linkColor(Math.max(0, gates.findIndex((gd) => opensOf(ld).includes(gd.id)))));
    for (const pd of level.plates ?? []) {
      const k = gates.findIndex((gd) => opensOf(pd).includes(gd.id));
      const base = new Graphics();
      this.plateBase(base, pd);
      const cap = new Graphics();
      this.view.addChild(base, cap);
      this.plateG.push({ cap, on: null, def: pd, color: linkColor(Math.max(0, k)) });
    }
    // 蒸笼：竹圈画一次，盖子单独一块（快喷了跳、喷的时候抬起来），汽柱每帧画
    for (const v of level.vents ?? []) {
      const c = new Container();
      const body = new Graphics();
      this.steamer(body, v);
      const lid = new Graphics();
      this.steamerLid(lid, v);
      lid.position.set(v.x + v.w / 2, v.y);
      c.addChild(body, lid);
      this.view.addChild(c);
      this.ventLids.push(lid);
      if (v.until !== undefined) this.timed.push({ c, until: v.until, base: () => ({ x: 0, y: 0 }) });
    }
    this.view.addChild(this.steamG, this.sconceG, this.leverG);
    // 缆车：缆绳和两头的大轮子画一次，椅子每帧挪
    for (const l of level.lifts ?? []) {
      const cable = new Graphics();
      this.cable(cable, l);
      this.view.addChild(cable);
      this.chairC.push(
        liftChairs(l, 0).map(() => {
          const c = new Container();
          const g = new Graphics();
          this.chair(g, l);
          c.addChild(g);
          this.view.addChild(c);
          return c;
        }),
      );
    }
    for (const f of level.fading ?? []) {
      const g = new Graphics();
      this.platform(g, { ...f, kind: 'cookie' });
      this.view.addChild(g);
      this.fadingG.push(g);
    }
    for (const s of level.springs ?? []) {
      const c = new Container();
      const body = new Graphics();
      const flame = new Graphics();
      this.candle(body, s);
      c.addChild(body, flame);
      // 压扁时底边不动：容器的原点放在蜡烛底部中心
      c.position.set(s.x + s.w / 2, s.y + s.h);
      body.position.set(-(s.x + s.w / 2), -(s.y + s.h));
      flame.position.set(0, -(s.h + 2));
      this.view.addChild(c);
      this.springG.push({ body, flame, c });
      if (s.until !== undefined) this.timed.push({ c, until: s.until, base: () => ({ x: s.x + s.w / 2, y: s.y + s.h }) });
    }
  }

  update(sim: SimView, dt: number): void {
    this.t += dt;
    for (const { index, g } of this.hiddenG) g.visible = !!sim.hiddenRevealed?.[index];
    // 摆锤（A12）：绳子从轴心拉到锤心，锤跟着偏
    for (const v of this.pendulumV) {
      const at = pendulumAt(v.def, sim.time);
      const p = v.def.pivot;
      v.rope.clear().moveTo(p.x, p.y).lineTo(at.x, at.y).stroke({ width: 6, color: OUTLINE, cap: 'round' });
      v.rope.moveTo(p.x, p.y).lineTo(at.x, at.y).stroke({ width: 2.5, color: 0xbfae94, cap: 'round' });
      v.rope.circle(p.x, p.y, 7).fill(0x8a8070).stroke({ width: 2.5, color: OUTLINE });
      v.bob.position.set(at.x, at.y);
      v.bob.rotation = -at.angle;
    }
    // 阵风（A12）：平时淡淡几道风丝，快刮之前多起来，刮的时候又密又亮、跟着风跑（减弱动效时不跑）
    for (const v of this.windV) {
      const st = windState(v.def, sim.time);
      const d = windDir(v.def);
      const a = st.on ? 0.15 + 0.55 * st.k : st.warn ? 0.22 : 0.08;
      const r = v.def;
      const g = v.g.clear();
      const along = d.x !== 0 ? r.w : r.h;
      const across = d.x !== 0 ? r.h : r.w;
      const lanes = Math.max(3, Math.round(across / 46));
      const run = this.reduced ? 0 : (this.t * (st.on ? 520 : 90)) % along;
      for (let i = 0; i < lanes; i++) {
        const c = ((i + 0.5) * across) / lanes;
        const len = st.on ? 70 : 34;
        for (let k = 0; k < 3; k++) {
          const u = (run + k * (along / 3) + i * 57) % along;
          const u1 = Math.min(along, u + len);
          const sign = d.x + d.y < 0 ? -1 : 1;
          const s0 = sign > 0 ? u : along - u;
          const s1 = sign > 0 ? u1 : along - u1;
          const x0 = d.x !== 0 ? r.x + s0 : r.x + c;
          const y0 = d.x !== 0 ? r.y + c : r.y + s0;
          const x1 = d.x !== 0 ? r.x + s1 : r.x + c;
          const y1 = d.x !== 0 ? r.y + c : r.y + s1;
          g.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: 3, color: 0xffffff, alpha: a, cap: 'round' });
        }
      }
      // 风往哪边刮（A14）：区域中线上几个箭头，平时也看得见（淡），快刮了一闪一闪，刮的时候亮
      const ca = st.on ? 0.55 : st.warn ? (this.reduced ? 0.4 : 0.25 + 0.25 * Math.abs(Math.sin(this.t * 10))) : 0.16;
      const marks = Math.max(1, Math.round(along / 260));
      for (let m = 0; m < marks; m++) {
        const u = ((m + 0.5) * along) / marks;
        const cx = d.x !== 0 ? r.x + u : r.x + r.w / 2;
        const cy = d.x !== 0 ? r.y + r.h / 2 : r.y + u;
        const s2 = 16;
        // 箭头尖朝风的方向
        const tipX = cx + d.x * s2;
        const tipY = cy + d.y * s2;
        const bx = cx - d.x * s2;
        const by = cy - d.y * s2;
        const px = -d.y * s2;
        const py = d.x * s2;
        g.moveTo(bx + px, by + py).lineTo(tipX, tipY).lineTo(bx - px, by - py).stroke({ width: 5, color: 0xffffff, alpha: ca, cap: 'round', join: 'round' });
      }
    }
    // 饼干：快没了就抖、变淡；没了就不画；回来时弹一下
    sim.fadings.forEach((f, i) => {
      const g = this.fadingG[i];
      if (!g) return;
      if (!f.on) {
        g.visible = f.left < 0.35;
        if (g.visible) {
          const k = 1 - f.left / 0.35;
          g.alpha = 0.6 * k;
          g.position.set(0, 0);
          g.scale.set(1);
        }
        return;
      }
      g.visible = true;
      g.alpha = f.left < 0.8 ? 0.45 + 0.55 * (f.left / 0.8) : 1;
      const shake = f.left < 0.8 ? (0.8 - f.left) * 4 : 0;
      g.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    });
    // 蜡烛：火苗摇，被弹就压一下再弹回
    sim.springs.forEach((s, i) => {
      const sg = this.springG[i];
      if (!sg) return;
      const k = s.hit < 0.3 ? Math.sin((s.hit / 0.3) * Math.PI) : 0;
      sg.c.scale.set(1 + 0.18 * k, 1 - 0.28 * k);
      this.drawFlame(sg.flame, s.w, this.t * 9 + i, k);
    });
    // 会动的平台、会转的杆子：和物理同一套算法，按 sim.time 摆
    this.rails.update(sim.time);
    (this.level.movers ?? []).forEach((m, i) => {
      const at = moverAt(m, sim.time);
      const c = this.moverC[i];
      c?.position.set(at.x, at.y);
      if (c && m.kind === 'gull') {
        const next = moverAt(m, sim.time + 0.05);
        const prev = moverAt(m, Math.max(0, sim.time - 0.05));
        drawGull(c.children[0] as Graphics, m.w, m.h, next.x - prev.x < 0 ? -1 : 1, sim.time, this.reduced, !!(m.shake && shakeState(m.shake, sim.time).warn));
      }
      if (c && m.kind !== 'gull' && m.shake && shakeState(m.shake, sim.time).warn) {
        if (!this.reduced) c.y += Math.sin(sim.time * 50) * 3;
        c.alpha = 0.75;
      } else if (c) c.alpha = 1;
    });
    (this.level.spinners ?? []).forEach((sp, i) => {
      const c = this.spinnerC[i];
      if (c) c.rotation = spinnerAngle(sp, sim.time);
    });
    // 踩板门：门挪到物理（或快照）说的地方，按钮按着就沉下去、亮；钥匙开的门一开，锁就没了
    (sim.gates ?? []).forEach((g, i) => {
      this.gateC[i]?.position.set(g.x, g.y);
      const lock = this.locks[i];
      if (lock) lock.visible = g.open < 0.01;
    });
    this.drawSconces(sim);
    this.drawFloat(sim.time);
    this.drawLevers(sim);
    this.plateG.forEach((p, i) => {
      const on = !!sim.plates?.[i]?.on;
      if (on === p.on) return;
      p.on = on;
      this.plateCap(p.cap.clear(), p.def, p.color, on);
    });
    this.drawHazardFx(sim.time);
    this.drawVents(sim.time);
    (this.level.lifts ?? []).forEach((l, i) => {
      liftChairs(l, sim.time).forEach((c, k) => {
        const ch = this.chairC[i]?.[k];
        if (!ch) return;
        ch.visible = c.on;
        ch.position.set(c.x, c.y);
      });
    });
    // 定时塌的：最后 2 秒抖、变淡（减弱动效时只变淡），到点不画
    for (const t of this.timed) {
      const st = t.k !== undefined ? sim.crumbleState?.[t.k] : undefined;
      const left = st ? (st.gone ? 0 : st.until - sim.time) : t.until - sim.time;
      t.c.visible = left > 0;
      if (left <= 0) continue;
      const k = left < CFG.crumbleWarn ? 1 - left / CFG.crumbleWarn : 0;
      const b = t.base();
      const s = this.reduced ? 0 : k * 4;
      t.c.position.set(b.x + (Math.random() - 0.5) * s, b.y + (Math.random() - 0.5) * s);
      t.c.alpha = 1 - 0.45 * k;
    }
    for (const { index, g } of this.hiddenG) g.visible = g.visible && !!sim.hiddenRevealed?.[index];
    // 检查点的灯
    if (sim.checkpoint !== this.lampState) {
      this.lampState = sim.checkpoint;
      this.drawLamps(sim.checkpoint);
    }
    if (!this.level.arena) this.drawFlag();
  }

  // ---------------------------------------------------------------- 踩板门（11-13）

  /** 门：平台的样子，加三道颜色条和中间一个锁的圆点（和开它的踏板一个色）。 */
  private gate(g: Graphics, r: GateDef, color: number): void {
    this.platform(g, { ...r, kind: 'wall', material: r.material ?? WORLD_MATERIAL[this.world] });
    const bands = 3;
    const vertical = r.h >= r.w;
    for (let k = 1; k <= bands; k++) {
      const f = k / (bands + 1);
      if (vertical) g.rect(r.x + 3, r.y + r.h * f - 4, r.w - 6, 8);
      else g.rect(r.x + r.w * f - 4, r.y + 3, 8, r.h - 6);
    }
    g.fill({ color, alpha: 0.85 });
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const rad = Math.max(5, Math.min(11, Math.min(r.w, r.h) / 3));
    g.circle(cx, cy, rad).fill({ color: 0x241c33 }).stroke({ color, width: 3 });
    g.circle(cx, cy - rad * 0.15, rad * 0.32).fill({ color });
  }

  /** 踏板的底座：一条深色的槽。 */
  private plateBase(g: Graphics, r: PlateDef): void {
    rr(g, { x: r.x, y: r.y + r.h - 6, w: r.w, h: 6 }, 3).fill({ color: 0x241c33 });
  }

  /** 踏板的按钮：没按是凸起的一块，按下去沉下去 4 px、颜色变亮、外面一圈光。 */
  private plateCap(g: Graphics, r: PlateDef, color: number, on: boolean): void {
    const h = Math.max(4, r.h - 6);
    const y = r.y + (on ? 4 : 0);
    if (on) rr(g, { x: r.x - 4, y: y - 4, w: r.w + 8, h: h + 8 }, 8).fill({ color, alpha: 0.25 });
    rr(g, { x: r.x + 3, y, w: r.w - 6, h }, 5)
      .fill({ color: on ? lighten(color, 0.45) : color })
      .stroke({ color: OUTLINE, width: 2, alpha: 0.6 });
    rr(g, { x: r.x + 8, y: y + 2, w: r.w - 16, h: 2 }, 1).fill({ color: 0xffffff, alpha: on ? 0.5 : 0.3 });
  }

  // ---------------------------------------------------------------- 平台

  /**
   * 摆锤的锤（A12），原点是锤心：年夜饭桌、后厨是铁锅（烫的烧得通红），温哥华是红白浮标，雪山是雪球，老宅是红灯笼，太空站是维修舱。
   */
  private bob(g: Graphics, def: PendulumDef): void {
    const r = def.r ?? 34;
    const w = this.world;
    if (def.deadly || w === 'table' || w === 'kitchen') {
      if (def.deadly) g.circle(0, 0, r + 8).fill({ color: 0xff6a2a, alpha: 0.25 });
      g.circle(0, 0, r).fill(def.deadly ? 0x7a2a14 : 0x2e2a2a).stroke({ width: 4, color: OUTLINE });
      g.circle(0, 0, r * 0.72).fill(def.deadly ? 0xc8461c : 0x45403c);
      g.circle(-r * 0.3, -r * 0.3, r * 0.22).fill({ color: 0xffffff, alpha: 0.18 });
      g.roundRect(-r - 14, -5, 16, 10, 4).fill(0x6a4a2a).stroke({ width: 2, color: OUTLINE });
      g.roundRect(r - 2, -5, 16, 10, 4).fill(0x6a4a2a).stroke({ width: 2, color: OUTLINE });
    } else if (w === 'van') {
      g.circle(0, 0, r).fill(0xf2f2ee).stroke({ width: 4, color: OUTLINE });
      g.rect(-r * 0.92, -r * 0.3, r * 1.84, r * 0.6).fill(0xd8321f);
      g.circle(-r * 0.32, -r * 0.42, r * 0.2).fill({ color: 0xffffff, alpha: 0.5 });
    } else if (w === 'snow') {
      g.circle(0, 0, r).fill(0xf4f8ff).stroke({ width: 4, color: OUTLINE });
      g.circle(r * 0.2, r * 0.25, r * 0.7).fill({ color: 0xbcd4ee, alpha: 0.5 });
      g.circle(-r * 0.3, -r * 0.35, r * 0.18).fill({ color: 0xffffff, alpha: 0.9 });
    } else if (w === 'house') {
      g.ellipse(0, 0, r * 0.95, r).fill(0xd8321f).stroke({ width: 4, color: OUTLINE });
      for (const k of [-0.5, 0, 0.5]) g.moveTo(r * k, -r * 0.95).quadraticCurveTo(r * k * 1.5, 0, r * k, r * 0.95).stroke({ width: 2, color: 0x7a1a0f, alpha: 0.6 });
      g.roundRect(-r * 0.45, -r - 6, r * 0.9, 10, 3).fill(0xe8b44a).stroke({ width: 2, color: OUTLINE });
      g.roundRect(-r * 0.45, r - 4, r * 0.9, 10, 3).fill(0xe8b44a).stroke({ width: 2, color: OUTLINE });
    } else {
      g.circle(0, 0, r).fill(0xd8dde8).stroke({ width: 4, color: OUTLINE });
      g.rect(-r * 1.6, -r * 0.18, r * 0.62, r * 0.36).fill(0x3a6ea8).stroke({ width: 2, color: OUTLINE });
      g.rect(r * 0.98, -r * 0.18, r * 0.62, r * 0.36).fill(0x3a6ea8).stroke({ width: 2, color: OUTLINE });
      g.circle(0, 0, r * 0.4).fill(0x8ec5e8).stroke({ width: 2, color: OUTLINE });
    }
  }

  /** 会塌的台子（A12）：表面几道裂缝，一看就知道踩上去会塌（不用随机数，手机上画得一样）。 */
  private cracks(g: Graphics, r: Rect): void {
    const n = Math.max(1, Math.round(r.w / 70));
    const h = Math.min(r.h, 26);
    for (let i = 0; i < n; i++) {
      const x = r.x + ((i + 0.5) * r.w) / n + (i % 2 ? 8 : -8);
      g.moveTo(x - 6, r.y + 2)
        .lineTo(x + 3, r.y + h * 0.35)
        .lineTo(x - 4, r.y + h * 0.65)
        .lineTo(x + 5, r.y + h)
        .stroke({ width: 2.5, color: 0x2a1f3a, alpha: 0.55, cap: 'round', join: 'round' });
      g.moveTo(x + 3, r.y + h * 0.35)
        .lineTo(x + 12, r.y + h * 0.5)
        .stroke({ width: 1.8, color: 0x2a1f3a, alpha: 0.45, cap: 'round' });
    }
  }

  private platform(g: Graphics, r: Rect): void {
    const m = materialOf(r.material ?? WORLD_MATERIAL[this.world]);
    const tex = this.tex[m.texture];
    const thin = r.h <= 26 && r.w >= r.h * 3;
    if (r.kind === 'peg') return this.peg(g, r);
    if (r.kind === 'cookie') return this.cookie(g, r, m);
    // 细木条：桌上、温哥华画成筷子；后厨是砧板、雪山是木板（照常画木头）
    if (thin && (this.world === 'table' || this.world === 'van') && (m.texture === 'wood' || r.material === 'noodle')) return this.chopstick(g, r, m);
    const rad = m.texture === 'ceramic' ? 14 : m.texture === 'cloth' ? 6 : 10;
    rr(g, r, rad).fill(paintFill(tex, r));
    if (r.h >= 34) sinkInto(g, this.world, r, rad);
    // 两边、底下往里暗一圈，像有厚度
    g.roundRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6, Math.max(2, rad - 3)).stroke({ width: 7, color: hex(m.dark), alpha: 0.2, alignment: 1 });
    // 顶边亮，3 米外能看出哪面能站；亮边下面压一道影子，是一块盖板的沿
    const top = Math.min(9, r.h * 0.3);
    g.roundRect(r.x + 2, r.y, r.w - 4, top, Math.min(5, top / 2)).fill({ color: hex(m.light), alpha: m.texture === 'ceramic' ? 0.95 : 0.82 });
    if (r.h >= 24) g.rect(r.x + 3, r.y + top, r.w - 6, 3).fill({ color: hex(m.dark), alpha: 0.42 });
    if (m.texture === 'ceramic') {
      // 青花的边：两道蓝线
      g.moveTo(r.x + 8, r.y + top + 4).lineTo(r.x + r.w - 8, r.y + top + 4).stroke({ width: 2, color: hex(m.detail), alpha: 0.7 });
      g.moveTo(r.x + 8, r.y + top + 9).lineTo(r.x + r.w - 8, r.y + top + 9).stroke({ width: 1, color: hex(m.detail), alpha: 0.5 });
    }
    if (m.texture === 'cloth') {
      // 桌布的金边，垂一排短穗子
      if (r.h >= 30) {
        g.rect(r.x + 3, r.y + top + 3, r.w - 6, 5).fill({ color: hex(m.detail), alpha: 0.95 });
        g.rect(r.x + 3, r.y + top + 8, r.w - 6, 1.5).fill({ color: 0x8a5f1c, alpha: 0.6 });
        for (let x = r.x + 9; x < r.x + r.w - 6; x += 9) g.moveTo(x, r.y + top + 9).lineTo(x, r.y + top + 16).stroke({ width: 3, color: hex(m.detail), alpha: 0.85, cap: 'round' });
      }
    }
    if (r.grab === false) this.sheen(g, r);
    rr(g, r, rad).stroke({ width: 3.5, color: mix(m.dark, INK, 0.55), alpha: 0.95 });
    // 冰溜子（雪山）：一层亮晶晶的冰壳；雪山的台子顶上积一层雪
    if (r.slip !== undefined) this.iceCrust(g, r);
    else if (this.world === 'snow' && r.material !== 'ice') this.snowCap(g, r);
    else if (this.world === 'house') this.houseTrim(g, r, m);
    else if (this.world === 'space' && m.texture === 'hull' && r.w >= 40) {
      // 白舱壁顶上一道青色灯带
      g.roundRect(r.x + 6, r.y + 3, r.w - 12, 3, 1.5).fill({ color: 0x7fe3ff, alpha: 0.75 });
    }
  }

  /** 老宅：青砖的台子顶上一道黛瓦（一排瓦当），木头的顶下一道红漆。 */
  private houseTrim(g: Graphics, r: Rect, m: MaterialStyle): void {
    if (m.texture === 'brick') {
      g.roundRect(r.x - 3, r.y - 3, r.w + 6, 8, 3).fill(0x2a2d3c);
      for (let x = r.x + 6; x < r.x + r.w - 2; x += 14) g.circle(x, r.y + 5, 3.2).fill(0x2a2d3c);
      g.roundRect(r.x - 1, r.y - 2, r.w + 2, 2, 1).fill({ color: 0xffffff, alpha: 0.18 });
    } else if (m.texture === 'wood' && r.h >= 14) {
      const y = r.y + Math.min(12, r.h * 0.3) + 1;
      g.rect(r.x + 4, y, r.w - 8, 3).fill({ color: 0xa8322c, alpha: 0.8 });
    }
  }

  /** 台子顶上的一层雪：比台子宽一点，边上鼓几个包、挂几滴。 */
  private snowCap(g: Graphics, r: Rect): void {
    const h = Math.min(9, r.h * 0.45);
    g.roundRect(r.x - 3, r.y - 3, r.w + 6, h + 3, (h + 3) / 2).fill(0xf6fbff);
    for (let x = r.x + 10; x < r.x + r.w - 6; x += 26 + ((x * 7) % 11)) g.circle(x, r.y - 2, 4 + ((x * 13) % 4)).fill(0xf6fbff);
    if (r.w >= 60) {
      for (const f of [0.22, 0.68]) {
        const x = r.x + r.w * f;
        g.moveTo(x - 4, r.y + h - 1).quadraticCurveTo(x, r.y + h + 7, x + 4, r.y + h - 1).closePath().fill(0xf6fbff);
      }
    }
    g.roundRect(r.x - 3, r.y + h - 2, r.w + 6, 2, 1).fill({ color: 0x9fb8d2, alpha: 0.5 });
  }

  /** 冰溜子：一层半透明的冰壳，几道亮斜纹，一看就抓不牢。 */
  private iceCrust(g: Graphics, r: Rect): void {
    rr(g, r, 10).fill({ color: 0xcfeaff, alpha: 0.45 });
    for (let k = 0; k < Math.max(2, Math.floor((r.w + r.h) / 60)); k++) {
      const x = r.x + 8 + ((k * 37) % Math.max(1, r.w - 16));
      const y = r.y + 10 + ((k * 53) % Math.max(1, r.h - 30));
      g.moveTo(x, y + 16).lineTo(x + 12, y).stroke({ width: 3, color: 0xffffff, alpha: 0.7, cap: 'round' });
    }
    rr(g, r, 10).stroke({ width: 2, color: 0xffffff, alpha: 0.6 });
  }

  // ---------------------------------------------------------------- 雪山缆车（A10）

  /** 缆绳：两头一个大轮子（站），中间一根钢缆。 */
  private cable(g: Graphics, l: LiftDef): void {
    g.moveTo(l.from.x, l.from.y).lineTo(l.to.x, l.to.y).stroke({ width: 3.5, color: 0x2a2f3a, alpha: 0.95 });
    for (const p of [l.from, l.to]) {
      g.circle(p.x, p.y, 22).fill(0x3b4352).stroke({ width: 3, color: OUTLINE });
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        g.moveTo(p.x, p.y).lineTo(p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18).stroke({ width: 2, color: 0x8a96aa });
      }
      g.circle(p.x, p.y, 5).fill(0xd3dbe6);
    }
  }

  /** 一把缆椅 / 一节缆车厢（原点是座板、地板的中心）：吊杆挂在缆绳上，椅子是红座板加一根横杆，车厢是带窗的小盒子。 */
  private chair(g: Graphics, l: LiftDef): void {
    const drop = l.drop ?? CFG.liftDrop;
    if (l.kind === 'cabin') {
      g.moveTo(0, -drop).lineTo(0, -96).stroke({ width: 4, color: 0x3b4352 });
      g.roundRect(-60, -96, 120, 102, 10).fill({ color: 0xbfe0f5, alpha: 0.28 }).stroke({ width: 4, color: 0xd8262f });
      g.roundRect(-60, -96, 120, 12, 5).fill(0xd8262f).stroke({ width: 2, color: OUTLINE, alpha: 0.7 });
      g.roundRect(-60, -6, 120, 12, 5).fill(0x8c9aab).stroke({ width: 2, color: OUTLINE, alpha: 0.7 });
      g.moveTo(0, -84).lineTo(0, -6).stroke({ width: 3, color: 0xd8262f, alpha: 0.8 });
    } else {
      g.moveTo(0, -drop).lineTo(0, -46).stroke({ width: 4, color: 0x3b4352 });
      g.moveTo(-28, -46).lineTo(-30, 0).moveTo(28, -46).lineTo(30, 0).stroke({ width: 3, color: 0x5a6676 });
      g.roundRect(-28, -50, 56, 8, 4).fill(0x8c9aab).stroke({ width: 2, color: OUTLINE, alpha: 0.8 });
      g.roundRect(-36, -6, 72, 12, 5).fill(0xd8262f).stroke({ width: 2, color: OUTLINE, alpha: 0.8 });
      g.roundRect(-32, -5, 64, 3, 1.5).fill({ color: 0xffffff, alpha: 0.4 });
    }
    g.circle(0, -drop, 5).fill(0x2a2f3a);
  }

  /** 不能抓的面：一层亮亮的斜纹，像铺了膜。 */
  private sheen(g: Graphics, r: Rect): void {
    for (let x = r.x - r.h; x < r.x + r.w; x += 34) {
      const x0 = Math.max(r.x, x);
      const x1 = Math.min(r.x + r.w, x + r.h);
      if (x1 <= x0) continue;
      g.moveTo(x0, r.y + (x0 - x)).lineTo(x1, r.y + (x1 - x)).stroke({ width: 5, color: 0xffffff, alpha: 0.14 });
    }
  }

  private chopstick(g: Graphics, r: Rect, m: MaterialStyle): void {
    const h = r.h;
    g.roundRect(r.x, r.y, r.w, h, h / 2).fill(paintFill(this.tex.wood, { x: r.x, y: r.y + 8 }));
    g.roundRect(r.x + 3, r.y + 1, r.w - 6, Math.max(3, h * 0.3), 3).fill({ color: hex(m.light), alpha: 0.7 });
    // 漆红的一头
    g.roundRect(r.x + r.w - Math.min(60, r.w * 0.22), r.y, Math.min(60, r.w * 0.22), h, h / 2).fill({ color: 0xc93a2e, alpha: 0.85 });
    g.roundRect(r.x, r.y, r.w, h, h / 2).stroke({ width: 3.5, color: mix(m.dark, INK, 0.55), alpha: 0.95 });
  }

  private peg(g: Graphics, r: Rect): void {
    if (this.world === 'space') {
      // 太空站的扶手：一根金属把杆，两头一个托架，中间两道黄色的标记
      g.roundRect(r.x - 4, r.y + r.h / 2 - 3, 8, r.h, 2).fill(0x3a4052);
      g.roundRect(r.x + r.w - 4, r.y + r.h / 2 - 3, 8, r.h, 2).fill(0x3a4052);
      g.roundRect(r.x, r.y, r.w, r.h, r.h / 2).fill(0xc8d0de).stroke({ width: 2, color: OUTLINE, alpha: 0.7 });
      for (const f of [0.3, 0.7]) g.rect(r.x + r.w * f - 3, r.y + 1, 6, r.h - 2).fill({ color: 0xf6c445, alpha: 0.9 });
      return;
    }
    // 竹竿：一节一节的，上面一道光、下面一道暗
    const rad = Math.min(r.w, r.h) * 0.36;
    g.roundRect(r.x, r.y, r.w, r.h, rad).fill(0xe3c07b);
    g.roundRect(r.x, r.y + r.h * 0.56, r.w, r.h * 0.44, rad * 0.8).fill({ color: 0x9c6f2e, alpha: 0.5 });
    g.roundRect(r.x + 4, r.y + 2.5, r.w - 8, r.h * 0.22, 2).fill({ color: 0xfff6d6, alpha: 0.9 });
    const joints = Math.floor((r.w - 30) / 74);
    for (let k = 1; k <= joints; k++) {
      const x = r.x + (r.w * k) / (joints + 1);
      g.roundRect(x - 4, r.y - 1.5, 8, r.h + 3, 3).fill(0xcf9f57).stroke({ width: 1.8, color: 0x7a5320 });
      g.rect(x - 2, r.y + 2, 2, r.h - 6).fill({ color: 0xfff1c4, alpha: 0.7 });
    }
    g.roundRect(r.x, r.y, r.w, r.h, rad).stroke({ width: 3, color: 0x4f3318 });
  }

  /** 饼干：烤焦的边、一层芝麻、几道裂缝，一看就不牢（温哥华是一块薄冰、薄板）。 */
  private cookie(g: Graphics, r: Rect, m: MaterialStyle): void {
    const van = this.world === 'van';
    const rad = Math.min(12, r.h / 2);
    const base = van ? m.base : '#ecbd70';
    const dark = van ? m.dark : '#9c5f20';
    const pale = van ? m.light : '#ffe9b8';
    g.roundRect(r.x, r.y, r.w, r.h, rad).fill(base);
    g.roundRect(r.x, r.y + r.h * 0.6, r.w, r.h * 0.4, rad * 0.8).fill({ color: hex(dark), alpha: 0.3 });
    g.roundRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6, Math.max(2, rad - 3)).stroke({ width: 5, color: hex(dark), alpha: 0.28 });
    g.roundRect(r.x + 5, r.y + 2.5, r.w - 10, Math.max(3.5, r.h * 0.2), 3).fill({ color: hex(pale), alpha: 0.9 });
    // 芝麻（冰上是小气泡）
    const n = Math.max(3, Math.floor((r.w * r.h) / 260));
    for (let k = 0; k < n; k++) {
      const x = r.x + 10 + ((k * 37 + 11) % Math.max(1, r.w - 20));
      const y = r.y + r.h * 0.38 + ((k * 23) % Math.max(1, r.h * 0.46));
      if (van) g.circle(x, y, 2).fill({ color: 0xffffff, alpha: 0.7 });
      else {
        g.ellipse(x + 0.7, y + 1, 3, 2).fill({ color: 0x7a4715, alpha: 0.5 });
        g.ellipse(x, y, 2.9, 1.9).fill(k % 4 ? 0xfff3d3 : 0x3c2413);
      }
    }
    // 裂缝：一道深的，旁边一道亮边
    for (const [f, d] of [[0.27, 1], [0.55, -1], [0.8, 1]] as const) {
      if (r.w < 90 && f === 0.55) continue;
      const x = r.x + r.w * f;
      const pts: [number, number][] = [[x, r.y + 1], [x + 5 * d, r.y + r.h * 0.34], [x - 3 * d, r.y + r.h * 0.62], [x + 4 * d, r.y + r.h - 1]];
      const line = (o: number): Graphics => g.moveTo(pts[0]![0] + o, pts[0]![1]).lineTo(pts[1]![0] + o, pts[1]![1]).lineTo(pts[2]![0] + o, pts[2]![1]).lineTo(pts[3]![0] + o, pts[3]![1]);
      line(1.8).stroke({ width: 1.6, color: hex(pale), alpha: 0.8, join: 'round' });
      line(0).stroke({ width: 2.4, color: hex(dark), alpha: 0.95, cap: 'round', join: 'round' });
    }
    g.roundRect(r.x, r.y, r.w, r.h, rad).stroke({ width: 3.5, color: mix(dark, INK, 0.5) });
  }

  // ---------------------------------------------------------------- 要命的东西（A6）

  /** 要命的东西的底子：尖的画一排尖头，烫的画一锅红油（或一炉炭），带电的画电炉丝（或黄黑电轨）。 */
  private hazard(g: Graphics, h: HazardDef): void {
    const kind = h.kind ?? 'spike';
    // 雪山的电用温哥华那种黄黑电轨（缆车的电轨漏电）
    const van = this.world === 'van' || (this.world === 'snow' && kind === 'zap');
    if (kind === 'spike') return drawSpikes(g, h, this.world, this.tex);
    if (this.world === 'kitchen') return this.kitchenHazard(g, h);
    if (this.world === 'house') return this.houseHazard(g, h);
    if (this.world === 'space') return this.spaceHazard(g, h);
    if (this.world === 'snow' && kind === 'hot') return this.campfire(g, h);
    if (kind === 'hot') {
      if (van) {
        // 夜市烤炉：铁盒子，炭火，铁网
        rr(g, h, 6).fill(0x2b2b30);
        g.roundRect(h.x + 4, h.y + 4, h.w - 8, Math.max(4, h.h - 8), 4).fill(0x5a1d12);
        for (let x = h.x + 10; x < h.x + h.w - 6; x += 18) g.circle(x, h.y + h.h * 0.55, Math.min(7, h.h * 0.25)).fill({ color: 0xff6a2c, alpha: 0.85 });
        for (let x = h.x + 6; x < h.x + h.w - 4; x += 12) g.moveTo(x, h.y + 2).lineTo(x, h.y + Math.min(12, h.h)).stroke({ width: 2, color: 0x9aa3ad, alpha: 0.8 });
        g.moveTo(h.x + 2, h.y + 3).lineTo(h.x + h.w - 2, h.y + 3).stroke({ width: 3, color: 0x9aa3ad });
        rr(g, h, 6).stroke({ width: 3, color: OUTLINE, alpha: 0.9 });
        return;
      }
      drawPot(g, h);
      return;
    }
    // 带电的
    if (van) {
      // 天车的电轨：黄黑条纹
      rr(g, h, 4).fill(0x1f1f24);
      const stripe = 22;
      for (let x = h.x - h.h; x < h.x + h.w; x += stripe * 2) {
        const x0 = Math.max(h.x, x);
        const x1 = Math.min(h.x + h.w, x + stripe);
        if (x1 > x0) g.poly([x0, h.y, x1, h.y, Math.min(h.x + h.w, x1 + h.h * 0.4), h.y + h.h, Math.min(h.x + h.w, x0 + h.h * 0.4), h.y + h.h]).fill(0xf6c445);
      }
      rr(g, h, 4).stroke({ width: 3, color: OUTLINE, alpha: 0.9 });
      return;
    }
    // 电炉丝：黑瓷板上一圈圈发红的丝
    rr(g, h, 8).fill(0x2a2226);
    const rows = Math.max(1, Math.floor(h.h / 14));
    for (let r = 0; r < rows; r++) {
      const y = h.y + (h.h / (rows + 1)) * (r + 1);
      g.moveTo(h.x + 6, y);
      for (let x = h.x + 6; x < h.x + h.w - 6; x += 10) g.lineTo(x + 5, y + (((x / 10) | 0) % 2 ? -3 : 3));
      g.stroke({ width: 3, color: 0xff7a2f, alpha: 0.95 });
    }
    rr(g, h, 8).stroke({ width: 3, color: OUTLINE, alpha: 0.9 });
  }

  /** 太空站（A10）的烫和电：推进器的喷口（喷口朝上，火在 drawHazardFx 里喷），激光栅栏（两头发射器，中间一道红光）。 */
  private spaceHazard(g: Graphics, h: HazardDef): void {
    if ((h.kind ?? 'spike') === 'hot') {
      // 喷口：上宽下窄的一只钟，底座一块深灰
      g.roundRect(h.x + h.w * 0.2, h.y + h.h * 0.65, h.w * 0.6, h.h * 0.35, 3).fill(0x2a2f3e);
      g.poly([h.x, h.y, h.x + h.w, h.y, h.x + h.w * 0.68, h.y + h.h * 0.7, h.x + h.w * 0.32, h.y + h.h * 0.7]).fill(0x4a5266).stroke({ width: 2, color: OUTLINE, alpha: 0.9 });
      g.roundRect(h.x + 3, h.y, h.w - 6, Math.min(6, h.h * 0.3), 3).fill(0x7fd8ff);
      return;
    }
    const vertical = h.h >= h.w;
    // 发射器：两头两块黑盒子，一颗红灯
    const e = Math.min(14, (vertical ? h.h : h.w) * 0.2);
    const ends: Rect[] = vertical ? [{ x: h.x - 4, y: h.y, w: h.w + 8, h: e }, { x: h.x - 4, y: h.y + h.h - e, w: h.w + 8, h: e }] : [{ x: h.x, y: h.y - 4, w: e, h: h.h + 8 }, { x: h.x + h.w - e, y: h.y - 4, w: e, h: h.h + 8 }];
    for (const r of ends) {
      rr(g, r, 3).fill(0x1a1d2a).stroke({ width: 2, color: OUTLINE, alpha: 0.9 });
      g.circle(r.x + r.w / 2, r.y + r.h / 2, 2.5).fill(0xff4d6d);
    }
  }

  /** 老宅（A10）的烫和电：铜炭盆（盆里一层红炭，火苗在 drawHazardFx 里），钉在木板上的老电线（两股拧着，绝缘皮破了）。 */
  private houseHazard(g: Graphics, h: HazardDef): void {
    if ((h.kind ?? 'spike') === 'hot') {
      const lip = Math.min(8, h.h * 0.3);
      // 三条腿、一个敞口的铜盆
      g.moveTo(h.x + h.w * 0.2, h.y + h.h * 0.7).lineTo(h.x + h.w * 0.12, h.y + h.h).moveTo(h.x + h.w * 0.8, h.y + h.h * 0.7).lineTo(h.x + h.w * 0.88, h.y + h.h).stroke({ width: 4, color: 0x3a2614, cap: 'round' });
      g.poly([h.x - 3, h.y + lip * 0.4, h.x + h.w + 3, h.y + lip * 0.4, h.x + h.w * 0.82, h.y + h.h * 0.78, h.x + h.w * 0.18, h.y + h.h * 0.78]).fill(0x8a5e2e).stroke({ width: 2.5, color: OUTLINE, alpha: 0.9 });
      g.roundRect(h.x - 4, h.y, h.w + 8, lip, lip / 2).fill(0xb98a48).stroke({ width: 2, color: OUTLINE, alpha: 0.8 });
      for (let x = h.x + 8; x < h.x + h.w - 4; x += 12) g.circle(x, h.y + lip * 0.6, Math.min(5, h.h * 0.2)).fill({ color: 0xff6a2c, alpha: 0.95 });
      return;
    }
    rr(g, h, 4).fill(0x3a2a22);
    const vertical = h.h > h.w;
    const len = vertical ? h.h : h.w;
    const mid = vertical ? h.x + h.w / 2 : h.y + h.h / 2;
    for (const [phase, color] of [[0, 0x1c1c1c], [Math.PI, 0xb86a3a]] as const) {
      for (let t = 0; t <= len; t += 6) {
        const o = Math.sin(t / 8 + phase) * Math.min(4, (vertical ? h.w : h.h) * 0.25);
        const x = vertical ? mid + o : h.x + t;
        const y = vertical ? h.y + t : mid + o;
        if (t === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke({ width: 3, color });
    }
    // 绝缘皮破开的地方：露出亮铜
    const bx = vertical ? h.x + h.w / 2 : h.x + h.w * 0.5;
    const by = vertical ? h.y + h.h * 0.5 : h.y + h.h / 2;
    g.circle(bx, by, 4).fill(0xffd27a);
    rr(g, h, 4).stroke({ width: 2.5, color: OUTLINE, alpha: 0.9 });
  }

  /** 雪山（A10）的烫：一圈石头围着的篝火，两根木柴，炭火发红（火苗在 drawHazardFx 里跳）。 */
  private campfire(g: Graphics, h: HazardDef): void {
    g.roundRect(h.x, h.y + h.h * 0.4, h.w, h.h * 0.6, 6).fill(0x4a1c10);
    for (let x = h.x + 8; x < h.x + h.w - 4; x += 14) g.circle(x, h.y + h.h * 0.62, Math.min(6, h.h * 0.3)).fill({ color: 0xff6a2c, alpha: 0.9 });
    g.moveTo(h.x + 6, h.y + h.h * 0.85).lineTo(h.x + h.w - 6, h.y + h.h * 0.35).stroke({ width: 7, color: 0x6b4226, cap: 'round' });
    g.moveTo(h.x + 6, h.y + h.h * 0.35).lineTo(h.x + h.w - 6, h.y + h.h * 0.85).stroke({ width: 7, color: 0x7a4c2c, cap: 'round' });
    for (let x = h.x; x <= h.x + h.w; x += Math.max(12, h.w / 5)) g.ellipse(x, h.y + h.h - 3, 8, 6).fill(0x8a929e).stroke({ width: 1.5, color: OUTLINE, alpha: 0.7 });
  }

  /** 后厨（A10）的烫和电：坐在火上的炒锅（锅里一层滚油，一根锅柄），灭蚊灯（黑壳子里一格格蓝紫光的电网）。 */
  private kitchenHazard(g: Graphics, h: HazardDef): void {
    if ((h.kind ?? 'spike') === 'hot') {
      const iron = 0x2b2b2e;
      // 炉架
      g.roundRect(h.x + h.w * 0.15, h.y + h.h * 0.7, h.w * 0.7, h.h * 0.3, 3).fill(0x1a1a1c);
      // 锅身：圆底，锅口正好是这块的上沿
      g.moveTo(h.x, h.y).quadraticCurveTo(h.x + h.w / 2, h.y + h.h * 1.5, h.x + h.w, h.y).closePath().fill(iron);
      g.moveTo(h.x + h.w - 6, h.y + 3).lineTo(h.x + h.w + 24, h.y - 8).stroke({ width: 6, color: iron, cap: 'round' });
      // 滚油
      const lip = Math.max(4, Math.min(9, h.h * 0.32));
      g.roundRect(h.x + 5, h.y - 1, h.w - 10, lip, lip / 2).fill(0xd8661f);
      g.roundRect(h.x + 12, h.y, h.w - 24, 2.5, 1.2).fill({ color: 0xffd08a, alpha: 0.75 });
      g.moveTo(h.x, h.y).quadraticCurveTo(h.x + h.w / 2, h.y + h.h * 1.5, h.x + h.w, h.y).stroke({ width: 3, color: OUTLINE, alpha: 0.9 });
      return;
    }
    rr(g, h, 6).fill(0x1c2430);
    g.roundRect(h.x + 4, h.y + 4, h.w - 8, Math.max(2, h.h - 8), 3).fill({ color: 0x5b63ff, alpha: 0.55 });
    for (let x = h.x + 8; x < h.x + h.w - 4; x += 7) g.moveTo(x, h.y + 4).lineTo(x, h.y + h.h - 4).stroke({ width: 1.5, color: 0xc9d0ff, alpha: 0.8 });
    rr(g, h, 6).stroke({ width: 3, color: OUTLINE, alpha: 0.9 });
  }

  // ---------------------------------------------------------------- 蒸笼（后厨，A10）

  /** 一摞竹蒸笼：几层竹圈，一道道竹篾；最上面一条留给盖子（盖子另画）。 */
  private steamer(g: Graphics, v: VentDef): void {
    const m = materialOf(v.material ?? 'bamboo');
    const lid = Math.min(12, v.h * 0.3);
    const body: Rect = { x: v.x, y: v.y + lid, w: v.w, h: v.h - lid };
    rr(g, body, 6).fill(hex(m.base));
    const tiers = Math.max(1, Math.round(body.h / 18));
    for (let k = 1; k < tiers; k++) {
      const y = body.y + (body.h * k) / tiers;
      g.moveTo(body.x + 2, y).lineTo(body.x + body.w - 2, y).stroke({ width: 3, color: hex(m.dark), alpha: 0.8 });
    }
    for (let x = body.x + 8; x < body.x + body.w - 4; x += 9) g.moveTo(x, body.y + 3).lineTo(x, body.y + body.h - 3).stroke({ width: 1, color: hex(m.detail), alpha: 0.45 });
    rr(g, body, 6).stroke({ width: 3, color: hex(m.dark), alpha: 0.9 });
  }

  /** 蒸笼盖：原点在盖子上沿的中间（物理的台面就在这），比蒸笼宽一点，中间一个把手。 */
  private steamerLid(g: Graphics, v: VentDef): void {
    const m = materialOf(v.material ?? 'bamboo');
    const lid = Math.min(12, v.h * 0.3);
    g.roundRect(-v.w / 2 - 3, 0, v.w + 6, lid, 4).fill(hex(m.light)).stroke({ width: 2.5, color: hex(m.dark), alpha: 0.9 });
    for (let x = -v.w / 2 + 6; x < v.w / 2 - 2; x += 10) g.moveTo(x, 2).lineTo(x + 4, lid - 2).stroke({ width: 1, color: hex(m.detail), alpha: 0.5 });
    g.roundRect(-8, -4, 16, 6, 3).fill(hex(m.dark));
  }

  /** 每帧：蒸笼盖快喷了跳、喷的时候抬起来，汽柱一团团往上冒（按 ventState，和物理同一个钟）。 */
  private drawVents(t: number): void {
    const g = this.steamG.clear();
    (this.level.vents ?? []).forEach((v, i) => {
      const lid = this.ventLids[i];
      if (v.until !== undefined && t >= v.until) return;
      const s = ventState(v, t);
      const cx = v.x + v.w / 2;
      if (lid) {
        const lift = s.on ? 8 * Math.min(1, s.k * 8) * Math.min(1, (1 - s.k) * 8) : 0;
        const rattle = s.warn && !this.reduced ? Math.random() : 0;
        lid.position.set(cx, v.y - lift - rattle * 3);
        lid.rotation = s.warn && !this.reduced ? (Math.random() - 0.5) * 0.12 : s.on ? 0.06 * Math.sin(t * 20) * (this.reduced ? 0 : 1) : 0;
      }
      if (s.warn) {
        // 快喷了：盖子边上漏几缕汽
        for (let k = 0; k < 3; k++) {
          const u = (t * 1.5 + k / 3) % 1;
          g.circle(cx + (k - 1) * v.w * 0.38, v.y - 4 - u * 26, 5 + u * 8).fill({ color: 0xffffff, alpha: 0.3 * (1 - u) });
        }
      }
      if (!s.on) return;
      const col = ventColumn(v);
      const a = Math.min(1, s.k * 5, (1 - s.k) * 5);
      g.rect(col.x + 6, col.y, col.w - 12, col.h).fill({ color: 0xffffff, alpha: 0.06 * a });
      const n = 9;
      for (let k = 0; k < n; k++) {
        const u = (t * 1.6 + k / n) % 1;
        const y = v.y - u * col.h;
        const x = cx + Math.sin(k * 2.3 + t * 4) * v.w * 0.22 * (0.4 + u);
        g.circle(x, y, v.w * 0.28 * (0.6 + u * 0.9)).fill({ color: 0xffffff, alpha: 0.26 * (1 - u) * a });
      }
    });
  }

  /** 会动的那一层：红油冒泡、烤炉冒火星、电丝闪、电轨打火花。 */
  private drawHazardFx(t: number): void {
    const g = this.hazardFx.clear();
    const van = this.world === 'van';
    const kitchen = this.world === 'kitchen';
    // 雪山的电用温哥华那一套颜色
    const coldZap = van || this.world === 'snow';
    const all: HazardDef[] = [...(this.level.hazards ?? [])];
    for (const m of this.level.movers ?? []) {
      if (!m.deadly) continue;
      const at = moverAt(m, t);
      all.push({ ...m, x: at.x, y: at.y, kind: m.hazard ?? 'spike' });
    }
    all.forEach((h, i) => {
      const kind = h.kind ?? 'spike';
      if (kind === 'hot') {
        const n = Math.max(2, Math.floor(h.w / 40));
        for (let k = 0; k < n; k++) {
          const u = (t * 0.9 + k * 0.37 + i * 0.21) % 1;
          const x = h.x + ((k + 0.5) * h.w) / n + Math.sin(t * 3 + k) * 4;
          if (van) {
            // 火星往上飘
            g.circle(x, h.y - u * 60, 2.2 * (1 - u)).fill({ color: 0xffb347, alpha: 1 - u });
          } else if (this.world === 'space') {
            // 推进器：一柱蓝白的火往上喷，一节节往上散
            const fx = h.x + h.w / 2 + Math.sin(t * 9 + k) * 2;
            const w0 = h.w * 0.32 * (1 - u * 0.5);
            g.ellipse(fx, h.y - u * 70, w0, 10 + 8 * (1 - u)).fill({ color: u < 0.35 ? 0xffffff : u < 0.7 ? 0x9fe8ff : 0x5b7cff, alpha: 0.8 * (1 - u) });
          } else if (this.world === 'house') {
            // 炭盆：几小簇火苗，火星往上飘
            const fx = h.x + ((k + 0.5) * h.w) / n + Math.sin(t * 6 + k * 2) * 3;
            g.ellipse(fx, h.y - u * 18, 5 * (1 - u) + 2, 10 * (1 - u) + 3).fill({ color: u < 0.45 ? 0xffd27a : 0xff6a2c, alpha: 0.9 * (1 - u) });
            g.circle(x, h.y - 6 - u * 60, 1.8 * (1 - u)).fill({ color: 0xffb347, alpha: 1 - u });
          } else if (this.world === 'snow') {
            // 篝火：火苗往上蹿，带几颗火星
            const fx = h.x + h.w / 2 + Math.sin(t * 5 + k * 2) * h.w * 0.25;
            g.ellipse(fx, h.y + h.h * 0.3 - u * 34, 7 * (1 - u) + 2, 14 * (1 - u) + 4).fill({ color: u < 0.45 ? 0xffd27a : 0xff6a2c, alpha: 0.9 * (1 - u) });
            g.circle(x, h.y - u * 70, 2 * (1 - u)).fill({ color: 0xffb347, alpha: 1 - u });
          } else if (kitchen) {
            // 炒锅：锅底的火舌往两边舔，锅里冒油烟
            const side = k % 2 ? 1 : -1;
            const fx = h.x + h.w / 2 + side * h.w * (0.25 + 0.2 * u);
            g.ellipse(fx, h.y + h.h * 0.55 - u * 14, 6 * (1 - u) + 2, 12 * (1 - u) + 4).fill({ color: u < 0.5 ? 0xffb347 : 0xff6a2c, alpha: 0.85 * (1 - u) });
            g.circle(x, h.y - 8 - u * 46, 6 + u * 12).fill({ color: 0xdedede, alpha: 0.14 * (1 - u) });
          } else {
            // 泡：在油面上鼓起来、破
            const r = 3 + 6 * Math.sin(u * Math.PI);
            g.circle(x, h.y + 6, r).stroke({ width: 1.5, color: 0xffb37a, alpha: 0.8 * (1 - u) });
            // 热气
            g.circle(x + 6, h.y - 10 - u * 50, 8 + u * 14).fill({ color: 0xffffff, alpha: 0.12 * (1 - u) });
          }
        }
        glow(g, h.x + h.w / 2, h.y, Math.max(60, h.w * 0.6), this.world === 'space' ? '#7fd8ff' : van ? '#ff7a2f' : kitchen ? '#ff8a2c' : '#ff5a3c', 0.18);
      } else if (kind === 'zap' && this.world === 'space') {
        // 激光栅栏：中间一道红光，闪
        const flick = this.reduced ? 1 : 0.7 + 0.3 * Math.abs(Math.sin(t * 31 + i));
        const vertical = h.h >= h.w;
        glow(g, h.x + h.w / 2, h.y + h.h / 2, Math.max(h.w, h.h) * 0.6, '#ff4d6d', 0.18 * flick);
        if (vertical) {
          g.rect(h.x + h.w / 2 - 3, h.y, 6, h.h).fill({ color: 0xff4d6d, alpha: 0.55 * flick });
          g.rect(h.x + h.w / 2 - 1, h.y, 2, h.h).fill({ color: 0xffffff, alpha: 0.9 * flick });
        } else {
          g.rect(h.x, h.y + h.h / 2 - 3, h.w, 6).fill({ color: 0xff4d6d, alpha: 0.55 * flick });
          g.rect(h.x, h.y + h.h / 2 - 1, h.w, 2).fill({ color: 0xffffff, alpha: 0.9 * flick });
        }
      } else if (kind === 'zap') {
        const flick = 0.55 + 0.45 * Math.abs(Math.sin(t * 23 + i));
        glow(g, h.x + h.w / 2, h.y + h.h / 2, Math.max(50, Math.max(h.w, h.h) * 0.5), coldZap ? '#7fd8ff' : kitchen ? '#8f9dff' : '#ff7a2f', 0.22 * flick);
        // 两三道电弧在上面跳
        const arcs = Math.max(1, Math.floor(h.w / 90));
        for (let k = 0; k < arcs; k++) {
          const seed = Math.floor(t * 12) + k * 7 + i * 13;
          const x0 = h.x + ((seed * 37) % Math.max(1, h.w));
          let x = x0;
          let y = h.y + h.h / 2;
          g.moveTo(x, y);
          for (let s = 0; s < 4; s++) {
            x += (((seed + s * 11) % 9) - 4) * 4;
            y -= 6 + ((seed + s) % 5) * 2;
            g.lineTo(x, y);
          }
          g.stroke({ width: 2, color: coldZap ? 0xbff0ff : kitchen ? 0xe4e8ff : 0xffd27a, alpha: flick });
        }
      }
    });
  }

  /** 会转的杆子的一根：桌上是一根筷子（红头朝外），温哥华是一根钢梁；带电的画成黄黑电杆。 */
  private spinnerArm(g: Graphics, len: number, h: number, deadly: boolean, material?: string): void {
    const r: Rect = { x: 0, y: -h / 2, w: len, h };
    if (deadly) {
      rr(g, r, 4).fill(0x1f1f24);
      for (let x = 0; x < len; x += 28) g.rect(x, -h / 2, Math.min(14, len - x), h).fill(0xf6c445);
      rr(g, r, 4).stroke({ width: 3, color: OUTLINE, alpha: 0.9 });
      return;
    }
    const m = materialOf(material ?? WORLD_MATERIAL[this.world]);
    if (this.world !== 'table' && !material) {
      rr(g, r, 5).fill(paintFill(this.tex.metal, { x: r.x, y: r.y + 40 }));
      for (let x = 14; x < len - 6; x += 30) g.circle(x, 0, 2.5).fill(0x8a96aa);
      rr(g, r, 5).stroke({ width: 3, color: hex(m.dark), alpha: 0.9 });
      return;
    }
    this.chopstick(g, r, m);
  }

  /** 转轴：桌上是一个小碟子，温哥华是一颗大螺栓。 */
  private spinnerHub(g: Graphics, h: number, deadly: boolean): void {
    const r = Math.max(12, h * 0.9);
    if (this.world === 'table' && !deadly) {
      g.circle(0, 0, r).fill(0xf5efe6).stroke({ width: 3, color: OUTLINE });
      g.circle(0, 0, r * 0.62).stroke({ width: 2, color: 0x3d6db5, alpha: 0.8 });
      return;
    }
    g.circle(0, 0, r).fill(0x3b4352).stroke({ width: 3, color: OUTLINE });
    g.circle(0, 0, r * 0.4).fill(0x8a96aa);
  }

  // ---------------------------------------------------------------- 蜡烛

  /** 弹簧蜡烛：一根胖蜡烛，顶上化了一圈往下淌，身上两道往上的箭头（踩上去会把人弹起来）。别的世界是浮标、弹垫的颜色。 */
  private candle(g: Graphics, s: Rect): void {
    const van = this.world === 'van';
    const wax = van ? 0xf08a3a : 0xe23b34;
    const deep = van ? 0x8a3f0c : 0x7d1418;
    const pale = van ? 0xffd9a8 : 0xff9a80;
    const mark = van ? 0xffffff : 0xf8cf6d;
    const { x, y, w, h } = s;
    g.roundRect(x, y, w, h, 8).fill(wax);
    // 圆柱：左边一道光，右边暗下去
    g.rect(x + w * 0.72, y + 6, w * 0.28 - 2, h - 10).fill({ color: deep, alpha: 0.42 });
    g.rect(x + w * 0.88, y + 6, w * 0.12 - 2, h - 10).fill({ color: deep, alpha: 0.35 });
    g.roundRect(x + w * 0.1, y + 26, w * 0.09, Math.max(8, h * 0.62), w * 0.045).fill({ color: 0xffffff, alpha: 0.42 });
    // 往上的箭头
    const n = Math.min(3, Math.floor((h - 46) / 30));
    for (let k = 0; k < n; k++) {
      const cy = y + 56 + k * 28;
      const cx = x + w / 2;
      const a = Math.min(16, w * 0.24);
      g.moveTo(cx - a, cy + a * 0.7).lineTo(cx, cy).lineTo(cx + a, cy + a * 0.7).stroke({ width: 6, color: mark, alpha: 0.95 - k * 0.28, cap: 'round', join: 'round' });
    }
    // 顶上化开的一圈，边上淌几滴，长短不一
    const drip = Math.max(4, Math.round(w / 15));
    g.roundRect(x - 2, y, w + 4, 13, 6).fill(pale);
    for (let k = 0; k < drip; k++) {
      const v = Math.abs(Math.sin(k * 2.7 + x * 0.013));
      const dw = (w + 2) / drip;
      g.roundRect(x - 1 + k * dw + dw * 0.14, y + 6, dw * 0.72, Math.min(h * 0.5, 9 + v * 22), dw * 0.36).fill(pale);
    }
    g.roundRect(x + 2, y + 1.5, w - 4, 4, 2).fill({ color: 0xffffff, alpha: 0.75 });
    g.roundRect(x, y, w, h, 8).stroke({ width: 3.5, color: mix(van ? '#8a3f0c' : '#7d1418', INK, 0.5) });
    // 灯芯
    g.rect(x + w / 2 - 1.5, y - 8, 3, 9).fill(0x3a2a2a);
  }

  private drawFlame(g: Graphics, w: number, t: number, k: number): void {
    g.clear();
    const sway = Math.sin(t) * 2 + Math.sin(t * 2.3) * 1.2;
    const h = 22 + Math.sin(t * 1.7) * 3 + k * 12;
    const base = Math.min(12, w * 0.3);
    g.moveTo(-base, -6).quadraticCurveTo(-base - 2, -h * 0.5, sway, -h - 8).quadraticCurveTo(base + 2, -h * 0.5, base, -6).closePath().fill({ color: 0xffb347, alpha: 0.9 });
    g.moveTo(-base * 0.5, -6).quadraticCurveTo(-base * 0.6, -h * 0.4, sway * 0.6, -h * 0.65).quadraticCurveTo(base * 0.6, -h * 0.4, base * 0.5, -6).closePath().fill({ color: 0xfff1a8, alpha: 0.95 });
    glow(g, sway * 0.3, -h * 0.4, h * 2.2, '#ffb347', 0.25);
  }

  // ---------------------------------------------------------------- 灯、旗、终点

  private drawLamps(active: number): void {
    const g = this.lamps.clear();
    (this.level.checkpoints ?? []).forEach((cp, i) => {
      const on = i <= active;
      const col = hex(on ? this.pal.lampOn : this.pal.lampOff);
      // 杆
      g.moveTo(cp.x, cp.y + 34).lineTo(cp.x, cp.y - 30).stroke({ width: 4, color: OUTLINE });
      g.ellipse(cp.x, cp.y + 34, 12, 4).fill({ color: 0x000000, alpha: 0.2 });
      if (this.world === 'table') {
        // 小灯笼
        if (on) glow(g, cp.x, cp.y - 10, 60, col, 0.35);
        g.roundRect(cp.x - 7, cp.y - 34, 14, 5, 2).fill(0xd9a441);
        g.ellipse(cp.x, cp.y - 10, 16, 20).fill(on ? 0xff5a3c : 0x6b3a3a).stroke({ width: 2, color: OUTLINE });
        g.ellipse(cp.x, cp.y - 10, 16, 20).stroke({ width: 1.2, color: col, alpha: on ? 0.7 : 0.3 });
        g.roundRect(cp.x - 7, cp.y + 9, 14, 5, 2).fill(0xd9a441);
      } else if (this.world === 'snow') {
        // 木屋的马灯：方的灯框，亮的时候一团暖光
        if (on) glow(g, cp.x, cp.y - 18, 70, col, 0.4);
        g.roundRect(cp.x - 10, cp.y - 36, 20, 6, 2).fill(0x3b4352);
        g.roundRect(cp.x - 9, cp.y - 31, 18, 22, 4).fill(on ? 0xffd27a : 0x4f5d75).stroke({ width: 2, color: OUTLINE });
        g.moveTo(cp.x - 9, cp.y - 20).lineTo(cp.x + 9, cp.y - 20).stroke({ width: 1.5, color: OUTLINE, alpha: 0.5 });
        g.roundRect(cp.x - 11, cp.y - 10, 22, 5, 2).fill(0x3b4352);
      } else if (this.world === 'space') {
        // 信标：一根短桅杆，顶上一个圆灯罩，亮的时候青色的光
        if (on) glow(g, cp.x, cp.y - 30, 70, col, 0.45);
        g.roundRect(cp.x - 12, cp.y - 20, 24, 10, 3).fill(0x3a4052).stroke({ width: 2, color: OUTLINE });
        g.circle(cp.x, cp.y - 30, 10).fill(on ? 0x7fe3ff : 0x3a4268).stroke({ width: 2, color: OUTLINE });
        g.circle(cp.x - 3, cp.y - 33, 3).fill({ color: 0xffffff, alpha: on ? 0.8 : 0.3 });
      } else if (this.world === 'house') {
        // 灯台上的油灯：一根细杆、一个灯盏，亮的时候一朵小火苗
        if (on) glow(g, cp.x, cp.y - 34, 70, col, 0.4);
        g.ellipse(cp.x, cp.y - 26, 13, 5).fill(0x8a5e2e).stroke({ width: 2, color: OUTLINE });
        if (on) {
          g.moveTo(cp.x - 4, cp.y - 30).quadraticCurveTo(cp.x - 5, cp.y - 40, cp.x, cp.y - 48).quadraticCurveTo(cp.x + 5, cp.y - 40, cp.x + 4, cp.y - 30).closePath().fill(0xffb347);
          g.ellipse(cp.x, cp.y - 35, 2.5, 5).fill(0xfff1a8);
        } else g.rect(cp.x - 1, cp.y - 34, 2, 6).fill(0x2a1a14);
      } else if (this.world === 'kitchen') {
        // 出菜口的保温灯：铁灯罩，亮的时候灯泡发橙光
        if (on) glow(g, cp.x, cp.y - 8, 70, col, 0.38);
        g.poly([cp.x - 18, cp.y - 10, cp.x - 8, cp.y - 34, cp.x + 8, cp.y - 34, cp.x + 18, cp.y - 10]).fill(0x8c9aab).stroke({ width: 2, color: OUTLINE });
        g.ellipse(cp.x, cp.y - 9, 9, 6).fill(on ? 0xffc46b : 0x5b5148).stroke({ width: 1.5, color: OUTLINE });
      } else {
        // 浮标灯
        if (on) glow(g, cp.x, cp.y - 24, 60, col, 0.35);
        g.roundRect(cp.x - 9, cp.y - 32, 18, 16, 4).fill(on ? 0x9be8ff : 0x3f4f73).stroke({ width: 2, color: OUTLINE });
        g.roundRect(cp.x - 12, cp.y - 16, 24, 8, 3).fill(0xe8413c).stroke({ width: 2, color: OUTLINE });
      }
    });
  }

  // ---------------------------------------------------------------- 老宅（A10）

  /** 钥匙开的门：一扇木门，深色的框，三道横档，一排排铜钉。 */
  private lockedDoor(g: Graphics, r: GateDef): void {
    const m = materialOf(r.material ?? 'wood');
    rr(g, r, 6).fill(paintFill(this.tex[m.texture], r));
    rr(g, r, 6).fill({ color: 0x3a1a10, alpha: 0.35 });
    const vertical = r.h >= r.w;
    const len = vertical ? r.h : r.w;
    const n = Math.max(2, Math.round(len / 110));
    for (let k = 1; k < n; k++) {
      const f = k / n;
      if (vertical) g.rect(r.x + 2, r.y + r.h * f - 4, r.w - 4, 8);
      else g.rect(r.x + r.w * f - 4, r.y + 2, 8, r.h - 4);
    }
    g.fill({ color: 0x2a140c, alpha: 0.6 });
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < 3; j++) {
        const a = (k + 0.5) / n;
        const b = (j + 1) / 4;
        const x = vertical ? r.x + r.w * b : r.x + r.w * a;
        const y = vertical ? r.y + r.h * a : r.y + r.h * b;
        g.circle(x, y, 2.6).fill(0xd8a03c);
      }
    }
    rr(g, r, 6).stroke({ width: 3, color: 0x2a140c, alpha: 0.95 });
  }

  /** 铜锁：锁身、锁梁、锁眼，(x, y) 是锁身中间。 */
  private padlock(g: Graphics, x: number, y: number): void {
    g.moveTo(x - 8, y - 4).lineTo(x - 8, y - 14).arc(x, y - 14, 8, Math.PI, 0).lineTo(x + 8, y - 4).stroke({ width: 4, color: 0x8a6a2a, cap: 'round' });
    g.roundRect(x - 14, y - 6, 28, 22, 5).fill(0xd8a03c).stroke({ width: 2.5, color: OUTLINE });
    g.roundRect(x - 11, y - 4, 22, 4, 2).fill({ color: 0xfff1b8, alpha: 0.6 });
    g.circle(x, y + 4, 3).fill(0x2a1a14);
    g.rect(x - 1.2, y + 5, 2.4, 6).fill(0x2a1a14);
  }

  /** 墙上的烛台：铁托架、一个小盏、一根白蜡烛；亮着的有火苗（每帧晃），灭着的只有一根灯芯。(x, y) 是火苗的地方。 */
  private drawSconces(sim: SimView): void {
    const g = this.sconceG.clear();
    const lamps = sim.lamps ?? [];
    if (!lamps.length) return;
    lamps.forEach((l, i) => {
      const { x, y } = l;
      g.moveTo(x, y + 30).lineTo(x - 14, y + 42).stroke({ width: 3, color: 0x2a2226, cap: 'round' });
      g.ellipse(x, y + 28, 11, 4).fill(0x8a5e2e).stroke({ width: 1.5, color: OUTLINE, alpha: 0.8 });
      g.roundRect(x - 4, y + 8, 8, 20, 2).fill(0xf3ecdd).stroke({ width: 1.5, color: OUTLINE, alpha: 0.7 });
      g.rect(x - 0.8, y + 3, 1.6, 6).fill(0x2a1a14);
      if (!l.on) return;
      const sway = this.reduced ? 0 : Math.sin(this.t * 7 + i) * 1.5;
      glow(g, x, y, 60, '#ffb347', 0.35);
      g.moveTo(x - 4, y + 4).quadraticCurveTo(x - 5, y - 4, x + sway, y - 12).quadraticCurveTo(x + 5, y - 4, x + 4, y + 4).closePath().fill(0xffb347);
      g.ellipse(x + sway * 0.4, y - 1, 2, 4).fill(0xfff1a8);
    });
  }

  // ---------------------------------------------------------------- 太空站（A10）

  /** 失重区：一块淡淡的光场，虚线框，里面浮着几颗慢慢转圈的小光点（按 sim.time 摆，手机局也对得上）。 */
  private drawFloat(t: number): void {
    const zones = this.level.zerog ?? [];
    const g = this.floatG.clear();
    if (!zones.length) return;
    zones.forEach((z, i) => {
      g.rect(z.x, z.y, z.w, z.h).fill({ color: 0x7fe3ff, alpha: 0.07 });
      const dash = 18;
      for (let x = z.x; x < z.x + z.w; x += dash * 2) {
        const x1 = Math.min(z.x + z.w, x + dash);
        g.moveTo(x, z.y).lineTo(x1, z.y).moveTo(x, z.y + z.h).lineTo(x1, z.y + z.h);
      }
      for (let y = z.y; y < z.y + z.h; y += dash * 2) {
        const y1 = Math.min(z.y + z.h, y + dash);
        g.moveTo(z.x, y).lineTo(z.x, y1).moveTo(z.x + z.w, y).lineTo(z.x + z.w, y1);
      }
      g.stroke({ width: 2, color: 0x7fe3ff, alpha: 0.35 });
      const n = Math.max(6, Math.round((z.w * z.h) / 40000));
      for (let k = 0; k < n; k++) {
        const fx = ((k * 0.618 + i * 0.37) % 1) * z.w;
        const fy = ((k * 0.382 + i * 0.21) % 1) * z.h;
        const a = (this.reduced ? 0 : t * 0.4) + k;
        g.circle(z.x + fx + Math.cos(a) * 18, z.y + fy + Math.sin(a * 1.3) * 14, 2.2).fill({ color: 0xbff0ff, alpha: 0.55 });
      }
    });
  }

  /** 拉杆：墙上一块底座（和它开的门一个颜色），一根把手；拉下去把手往下扳、灯变绿。 */
  private drawLevers(sim: SimView): void {
    const g = this.leverG.clear();
    (this.level.levers ?? []).forEach((ld, i) => {
      const r = leverRect(ld);
      const on = !!sim.levers?.[i]?.on;
      const color = this.leverColors[i] ?? 0xffd166;
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      if (this.world === 'house') {
        // The copper rim is the real lever hitbox; the suspension chain is decoration.
        const ceiling = Math.max(24, ...this.level.rects.filter((b) => b.x <= cx && b.x + b.w >= cx && b.y + b.h < cy - 60).map((b) => b.y + b.h));
        g.moveTo(cx, ceiling).lineTo(cx, cy - 34).stroke({ width: 2, color: 0x6f6250 });
        for (let y = ceiling + 8; y < cy - 34; y += 16) g.ellipse(cx, y, 3, 5).stroke({ width: 1.5, color: 0x9c8254 });
        const hw = r.w / 2;
        g.moveTo(cx, cy - 34).lineTo(cx - hw, cy).moveTo(cx, cy - 34).lineTo(cx + hw, cy).stroke({ width: 2, color: 0xb78b48 });
        g.roundRect(r.x, r.y, r.w, r.h, Math.min(5, r.h / 2)).fill(on ? 0xf2d58b : 0xa67c3e).stroke({ width: 2, color: 0xefd29a });
        g.moveTo(cx - hw, cy + r.h / 2).quadraticCurveTo(cx, cy + r.h / 2 + 18, cx + hw, cy + r.h / 2).stroke({ width: 3, color: 0xb78b48 });
        for (const x of [cx - hw * 0.7, cx, cx + hw * 0.7]) {
          g.roundRect(x - 3, r.y - 15, 6, 15, 2).fill(0xe9d8ab);
          g.ellipse(x, r.y - 19, 3, 5).fill(on ? 0xffe5a0 : 0xdfa85c);
        }
        // A green inset marks the held state without suggesting another grab point.
        g.circle(cx, cy, Math.min(3, r.h / 3)).fill(on ? 0x5bd96b : color);
        return;
      }
      // 底座：一块带螺丝的盒子，上头一颗灯，中间一道槽
      rr(g, { x: cx - 22, y: cy - 36, w: 44, h: 72 }, 9).fill(0x363d50).stroke({ width: 3.5, color: hex(INK) });
      rr(g, { x: cx - 18, y: cy - 32, w: 36, h: 64 }, 6).stroke({ width: 3, color });
      g.roundRect(cx - 5, cy - 14, 10, 40, 5).fill(0x161a26);
      for (const [dx, dy] of [[-14, -28], [14, -28], [-14, 28], [14, 28]] as const) g.circle(cx + dx, cy + dy, 2.2).fill(0x8a96ae);
      g.circle(cx, cy - 23, 6).fill(0x161a26);
      g.circle(cx, cy - 23, 4.4).fill(on ? 0x5bd96b : 0xff4d6d);
      g.circle(cx - 1.4, cy - 24.4, 1.5).fill({ color: 0xffffff, alpha: 0.85 });
      // 把手：一根横杆，两头是握的地方；没拉是平的，拉下去往下斜（物理上的把手不动，只是画法）
      const tilt = on ? 0.45 : 0;
      const hw = r.w / 2;
      const hh = r.h / 2;
      const c = Math.cos(tilt);
      const s = Math.sin(tilt);
      const at = (x: number, y: number): [number, number] => [cx + x * c - y * s, cy + x * s + y * c];
      const bar = (x0: number, x1: number, y: number, width: number, fill: number, alpha = 1): void => {
        g.moveTo(...at(x0, y)).lineTo(...at(x1, y)).stroke({ width, color: fill, alpha, cap: 'round' });
      };
      const thick = Math.min(r.h, 24);
      const e = thick / 2;
      bar(-hw + e, hw - e, 0, thick + 6, hex(INK));
      bar(-hw + e, hw - e, 0, thick, on ? lighten(color, 0.35) : 0xaab6c9);
      bar(-hw + e, hw - e, -thick * 0.24, thick * 0.2, 0xffffff, 0.7);
      for (const d of [-1, 1]) {
        const grip = Math.min(hw * 0.5, 26);
        bar(d * (hw - e), d * (hw - e - grip), 0, thick, color);
        bar(d * (hw - e), d * (hw - e - grip), -thick * 0.24, thick * 0.2, 0xffffff, 0.55);
      }
      if (hh > 14) g.circle(cx, cy, 6).fill(0x363d50).stroke({ width: 2.5, color: hex(INK) });
      if (on) glow(g, cx, cy, 50, '#' + color.toString(16).padStart(6, '0'), 0.3);
    });
  }

  /** 终点：地上升起来一柱暖光，两边软下去，底下一圈光；老远就看得见往哪爬。 */
  private drawGoal(): void {
    const gz = this.level.goal;
    const g = this.goal;
    const c = this.pal.lampOn;
    const rise = 100;
    g.rect(gz.x - gz.w * 0.12, gz.y - rise, gz.w * 1.24, gz.h + rise).fill({ texture: beamOf(c), textureSpace: 'local' });
    glow(g, gz.x + gz.w / 2, gz.y + gz.h, Math.max(90, gz.w * 0.62), c, 0.3);
  }

  /** 终点的旗：带座的旗杆、金边红旗、中间一枚印；风里一褶一褶的。光柱里往上飘着小星星。 */
  private drawFlag(): void {
    const gz = this.level.goal;
    const f = this.level.flag ?? { x: gz.x + gz.w / 2, y: gz.y + gz.h };
    const g = this.flag.clear();
    const t = this.reduced ? 0.6 : this.t;
    for (let k = 0; k < 9; k++) {
      const u = (t * (0.16 + (k % 3) * 0.05) + k * 0.37) % 1;
      const x = gz.x + ((k * 0.618) % 1) * gz.w + Math.sin(t * 1.3 + k) * 8;
      const y = gz.y + gz.h - 6 - u * (gz.h + 50);
      const r = 2.6 + (k % 3) * 1.3;
      g.moveTo(x, y - r * 2).quadraticCurveTo(x, y, x + r * 2, y).quadraticCurveTo(x, y, x, y + r * 2).quadraticCurveTo(x, y, x - r * 2, y).quadraticCurveTo(x, y, x, y - r * 2).fill({ color: 0xfff3c4, alpha: 0.95 * Math.sin(u * Math.PI) });
    }
    const ink = hex(INK);
    // 座和杆
    g.roundRect(f.x - 17, f.y - 9, 34, 10, 4).fill(0xb97a41).stroke({ width: 3, color: ink });
    g.moveTo(f.x, f.y - 8).lineTo(f.x, f.y - 124).stroke({ width: 11, color: ink, cap: 'round' });
    g.moveTo(f.x, f.y - 8).lineTo(f.x, f.y - 124).stroke({ width: 6, color: 0xf3d9a4, cap: 'round' });
    g.moveTo(f.x - 1.3, f.y - 12).lineTo(f.x - 1.3, f.y - 120).stroke({ width: 1.8, color: 0xffffff, alpha: 0.85 });
    g.circle(f.x, f.y - 128, 8).fill(0xf8c56d).stroke({ width: 3, color: ink });
    g.circle(f.x - 2.4, f.y - 130.5, 2.4).fill({ color: 0xffffff, alpha: 0.9 });
    // 旗面：顺着风一道波走过去，越往外飘得越大
    const L = 88;
    const top = f.y - 119;
    const H = 54;
    const wave = (x: number): number => Math.sin(t * 5.2 - x * 0.062) * (1.5 + x * 0.075);
    const at = (x: number, v: number): [number, number] => [f.x + 4 + x, top + H * v + wave(x) + x * 0.05];
    const N = 8;
    const cloth = (v0: number, v1: number, x0 = 0, x1 = L): void => {
      g.moveTo(...at(x0, v0));
      for (let i = 1; i <= N; i++) g.lineTo(...at(x0 + ((x1 - x0) * i) / N, v0));
      if (x1 === L && v0 === 0 && v1 === 1) g.lineTo(...at(L - 15, 0.5));
      for (let i = N; i >= 0; i--) g.lineTo(...at(x0 + ((x1 - x0) * i) / N, v1));
      g.closePath();
    };
    cloth(0, 1);
    g.fill(hex(this.pal.flag));
    // 褶子：往下走的那半边暗一点
    for (let i = 0; i < N; i++) {
      const x = (L * i) / N;
      const slope = Math.cos(t * 5.2 - (x + L / N / 2) * 0.062);
      if (Math.abs(slope) < 0.15) continue;
      const w = Math.min(L / N + 0.6, L - 15 - x);
      if (w <= 0) continue;
      cloth(0, 1, x, x + w);
      g.fill(slope > 0 ? { color: 0x5a0d10, alpha: 0.26 * slope } : { color: 0xffffff, alpha: -0.16 * slope });
    }
    for (const v of [0.12, 0.88]) {
      g.moveTo(...at(3, v));
      for (let i = 1; i <= N; i++) g.lineTo(...at(3 + ((L - 12) * i) / N, v));
      g.stroke({ width: 2.6, color: 0xf8c56d, cap: 'round', join: 'round' });
    }
    const [cx, cy] = at(38, 0.5);
    g.circle(cx, cy, 12.5).fill(0xf8c56d);
    g.circle(cx, cy, 8.6).fill(hex(this.pal.flag));
    g.circle(cx, cy, 4.6).fill(0xf8c56d);
    cloth(0, 1);
    g.stroke({ width: 3.5, color: ink, join: 'round' });
  }
}

/** 这一关画得到哪几种：台子、门、转杆自己写的，加上这个世界默认的，箱子和跷跷板的木头或钢。 */
export function paintsOf(level: Level): Paint[] {
  const world = worldOf(level.world);
  const named = [...JSON.stringify(level).matchAll(/"material":"(\w+)"/g)].map((m) => m[1]);
  return [...new Set([WORLD_MATERIAL[world], world === 'table' ? 'wood' : 'metal', ...(level.vents?.length ? ['bamboo'] : []), ...named].map((n) => materialOf(n).texture).concat((level.hazards ?? []).flatMap((h) => bedOf(h, world) ?? [])))];
}

/** 踏板和门的配对色：第几扇门一个色。 */
const LINK_COLORS = [0xff6b6b, 0x4ecdc4, 0xffd166, 0xa78bfa, 0x5bd96b, 0xff9f43];
const linkColor = (k: number): number => LINK_COLORS[k % LINK_COLORS.length] as number;
/** 往白里调一点（按下去的按钮亮一些）。 */
function lighten(c: number, k: number): number {
  const ch = (shift: number): number => {
    const v = (c >> shift) & 0xff;
    return Math.round(v + (255 - v) * k) << shift;
  };
  return ch(16) | ch(8) | ch(0);
}
