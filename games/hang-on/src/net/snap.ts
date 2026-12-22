/**
 * 手机局的画面快照：主机把局面压成 Snap 发出去，别的手机拼成 RemoteSim 交给同一套画面（Stage）画。
 *
 * 平滑：每来一张快照，从「现在画着的样子」到「新快照」在一个快照间隔里匀过去（比主机晚一个间隔，
 * 直连约 50 ms），所以 20 Hz 的快照画出来也是顺的。蜡烛被弹的动画、饼干的倒计时、时钟在两张之间
 * 照本地时间往前走。人数、绳数这种结构变了就直接跳过去，不匀。
 *
 * 这个文件不引物理（只要类型），手机的画面包里不会带 Rapier。
 */
import { CFG } from '../physics/config';
import { forPlayers, gateAt, leverRect, type GateDef, type Level, type Pt } from '../physics/level';
import type { Face, Rules, SimEvent } from '../physics/world';
import { ITEM_IDS, type ItemId } from '../items';
import type { FadingView, GateView, NoodleView, PlateView, PlayerView, PropView, RopeView, SimView, SpringView } from '../render/view';
import { SNAP_EVENT_SENDS, SNAP_EVENTS_MAX, type Snap } from './protocol';

export const FACES: Face[] = ['idle', 'grab', 'fly', 'scream', 'win'];
/** 外卖无人机（A9c）在干什么，快照里按下标。 */
const DRONE_PHASES = ['arrive', 'wait', 'carry', 'drop', 'leave'];
/** 一个人一行的长度：10 个标量 + 两条胳膊（各 8 个坐标 + 抓了几秒）+ 道具（A9：哪样、还剩几秒）。 */
const PLAYER_LEN = 10 + 2 * 9 + 2 + 1;
/** 快照里正在起作用的道具：0 没有，1 起是 ITEM_IDS 的下标加一。 */
const itemCode = (id: ItemId | null | undefined): number => (id ? ITEM_IDS.indexOf(id) + 1 : 0);
const itemOf = (code: number | undefined): ItemId | null => (code ? (ITEM_IDS[code - 1] ?? null) : null);
/** 拿来匀的那排数里一个人占几个：身体、速度、摇杆 6 个 + 两条胳膊 16 个。 */
const PACKED_PLAYER = 6 + 16;
/** 两张快照之间挪了这么远（像素）就不匀，直接跳过去。 */
const JUMP = 250;

const r1 = (v: number): number => Math.round(v * 10) / 10;
const r2 = (v: number): number => Math.round(v * 100) / 100;
const r3 = (v: number): number => Math.round(v * 1000) / 1000;
/** 物件的种类在快照里的号（按位置）：0 跷跷板、1 箱子、2 金元宝、3 托盘、4 钥匙、5 灯笼。 */
// 推大石头（11-26）的 boulder 加在最后（已经在用的号不动）
const PROP_KINDS: PropView['kind'][] = ['seesaw', 'crate', 'ingot', 'tray', 'key', 'lantern', 'boulder', 'flour', 'craft'];

/** 事件里的坐标、速度也只要一位小数。 */
function slim(ev: SimEvent): SimEvent {
  const o = { ...ev } as Record<string, unknown>;
  for (const key of ['x', 'y', 'speed']) if (typeof o[key] === 'number') o[key] = r1(o[key] as number);
  return o as unknown as SimEvent;
}

/**
 * 主机：把局面压成一张快照。events：最近发生的事和第一件的编号（编号一件一号，接着往下数），
 * 每张快照都带最近一小段，手机按编号去重。me：收的那部手机是第几个人（只带他自己两只手的落点）。
 */
export function encodeSnap(sim: SimView, n: number, events?: { k: number; list: readonly SimEvent[] }, me = -1): Snap {
  const p = sim.players.map((pl) => {
    // 第 7 个数：0 活着，1 死了，2 比谁先到了终点
    const row = [r1(pl.body.x), r1(pl.body.y), r1(pl.body.vx), r1(pl.body.vy), r2(pl.aim.x), r2(pl.aim.y), pl.dead ? 1 : pl.done ? 2 : 0, r2(pl.deadT), Math.max(0, FACES.indexOf(pl.face)), pl.deaths];
    for (const arm of pl.arms) {
      for (let k = 0; k < 4; k++) {
        const q = arm.pts[k] ?? arm.hand;
        row.push(r1(q.x), r1(q.y));
      }
      row.push(arm.grip ? r2(arm.grip.t) : -1);
    }
    row.push(itemCode(pl.itemOn), r2(pl.itemLeft ?? 0));
    // 第 31 个数：力气（A11 手酸），没开是 1
    row.push(r2(pl.stamina ?? 1));
    return row;
  });
  const snap: Snap = {
    n,
    lv: sim.level.id,
    t: r2(sim.time),
    w: sim.won ? 1 : 0,
    cp: sim.checkpoint,
    p,
    ...(sim.layoutFor !== undefined && sim.layoutFor !== sim.players.length ? { np: sim.layoutFor } : {}),
    r: sim.ropes.map((rope) => rope.pts.flatMap((q) => [r1(q.x), r1(q.y)])),
    o: sim.props.map((o) => [r1(o.x), r1(o.y), r3(o.angle), o.w, o.h, PROP_KINDS.indexOf(o.kind)]),
    f: sim.fadings.flatMap((f) => [f.on ? 1 : 0, r2(f.left)]),
    s: sim.springs.map((s) => (Number.isFinite(s.hit) ? r2(Math.min(s.hit, 99)) : -1)),
  };
  if (sim.envelopes?.length) snap.en = sim.envelopes.reduce((m, e, k) => (e.got ? m | (1 << k) : m), 0);
  if (sim.tideY !== null && sim.tideY !== undefined) snap.td = r1(sim.tideY);
  if (sim.crumbleState?.length) snap.cb = sim.crumbleState.map((c) => (c.gone ? -1 : Number.isFinite(c.until) ? r2(c.until) : 0));
  if (sim.plates?.length) snap.pl = sim.plates.reduce((m, q, k) => (q.on ? m | (1 << k) : m), 0);
  if (sim.gates?.length) snap.gt = sim.gates.map((g) => r3(g.open));
  if (sim.gold) snap.gd = [sim.gold.need, sim.gold.holder, ...sim.gold.holdT.map(r2)];
  if (sim.rain) {
    snap.rn = [r1(sim.rain.left), ...sim.rain.caught];
    snap.rd = sim.rain.drops.flatMap((d) => [r1(d.x), r1(d.y)]);
  }
  if (sim.tray) snap.ty = [sim.tray.prop, sim.tray.spilled ? 1 : 0];
  const ic = sim.players.flatMap((p, i) => p.arms.flatMap((a, k) => (a.grip?.max !== undefined ? [i, k, r1(a.grip.max)] : [])));
  if (ic.length) snap.ic = ic;
  if (sim.keys?.length) snap.ky = sim.keys.flatMap((k) => [k.prop, (k.found ? 1 : 0) + (k.used ? 2 : 0)]);
  if (sim.hiddenRevealed?.length) snap.hr = sim.hiddenRevealed.flatMap((on, i) => on ? [i] : []);
  if (sim.flour?.length) snap.fl = sim.flour.flatMap((f) => [f.prop, f.burst ? 1 : 0]);
  if (sim.propReturns?.length) snap.pr = Array.from({ length: sim.props.length }, (_, i) => sim.propReturns?.[i] ?? 0);
  if (sim.sneezes?.length) snap.sz = sim.sneezes.flatMap((z) => [r2(z.meter), r2(Math.max(0, z.hold)), r2(z.cd)]);
  if (sim.crafts?.length) snap.cf = sim.crafts.flatMap((c) => [c.prop, c.thrust.reduce((m, on, k) => (on ? m | (1 << k) : m), 0)]);
  if (sim.flipState?.length) snap.fz = sim.flipState.flatMap((z) => [z.from, Number.isFinite(z.start) ? r3(z.start) : -1]);
  if (sim.claw) snap.cw = [r1(sim.claw.x), r1(sim.claw.len), sim.claw.closed ? 1 : 0, sim.claw.held, sim.claw.operator];
  if (sim.lamps?.length) snap.lm = sim.lamps.reduce((m, l, k) => (l.on ? m | (1 << k) : m), 0);
  if (sim.levers?.length) snap.lr = sim.levers.reduce((m, l, k) => (l.on ? m | (1 << k) : m), 0);
  if (sim.drone) snap.dr = [r1(sim.drone.x), r1(sim.drone.y), Math.max(0, DRONE_PHASES.indexOf(sim.drone.phase))];
  if (sim.noodles?.length) snap.nd = sim.noodles.map((nd) => [nd.owner, r2(nd.left), ...nd.pts.flatMap((q) => [r1(q.x), r1(q.y)])]);
  const ld = (sim.leads?.[me] ?? []).flatMap((q, k) => (q ? [k, r1(q.x), r1(q.y)] : []));
  if (ld.length) snap.ld = ld;
  if (events && events.list.length) {
    snap.e = events.list.map(slim);
    snap.ek = events.k;
  }
  return snap;
}

/**
 * 主机：最近发生的事，编号连着往下数；每张快照都带上这一段。
 * 一件事跟着 6 轮快照走完才拿掉（最多留 40 件）：按发了几轮算，不按时间，房主卡一下也丢不了。
 */
export class EventWindow {
  private list: { ev: SimEvent; left: number }[] = [];
  /** list[0] 的编号。 */
  private first = 0;

  push(events: readonly SimEvent[]): void {
    for (const ev of events) this.list.push({ ev, left: SNAP_EVENT_SENDS });
    while (this.list.length > SNAP_EVENTS_MAX) this.drop();
  }

  /** 这一轮要带的：第一件的编号和这一段事。 */
  take(): { k: number; list: SimEvent[] } {
    return { k: this.first, list: this.list.map((x) => x.ev) };
  }

  /** 这一轮快照发出去了：每件事少一轮，带够了的拿掉（先来的先够）。 */
  sent(): void {
    for (const x of this.list) x.left--;
    while (this.list.length && (this.list[0] as { left: number }).left <= 0) this.drop();
  }

  private drop(): void {
    this.list.shift();
    this.first++;
  }
}

const pt = (): Pt => ({ x: 0, y: 0 });
function newPlayer(id: number): PlayerView {
  const arm = (side: -1 | 1) => ({ side, hand: pt(), pts: [pt(), pt(), pt(), pt()], grip: null });
  return { id, color: '#fff', body: { x: 0, y: 0, vx: 0, vy: 0 }, arms: [arm(-1), arm(1)], aim: pt(), dead: false, deadT: 0, deaths: 0, face: 'idle' };
}

/** 别的手机：拿快照拼出来的局面，结构和 Sim 一样，Stage 直接画。 */
export class RemoteSim implements SimView {
  hiddenRevealed: boolean[] = [];
  flour: { prop: number; burst: boolean }[] = [];
  /** C31: host-owned mechanic state; empty/null when the snapshot has no such field (old hosts, old levels). */
  sneezes: { meter: number; hold: number; cd: number }[] = [];
  crafts: { prop: number; thrust: boolean[] }[] = [];
  flipState: { from: number; start: number }[] = [];
  claw: { x: number; len: number; closed: boolean; held: number; operator: number } | null = null;
  level: Level;
  time = 0;
  won = false;
  checkpoint = -1;
  players: PlayerView[] = [];
  /** 3.0：这部手机是第几个人（PhoneView 从样子名单里知道），快照里带的落点是他的。 */
  me = -1;
  leads: (readonly (Pt | null)[] | undefined)[] = [];
  ropes: RopeView[] = [];
  props: PropView[] = [];
  fadings: FadingView[] = [];
  springs: SpringView[] = [];
  noodles: NoodleView[] = [];
  envelopes: { x: number; y: number; got: boolean }[] = [];
  /** 涨潮（A12）的水面，跟着快照走。 */
  tideY: number | null = null;
  /** 会塌的台子（A12），跟着快照走。 */
  crumbleState: { until: number; gone: boolean }[] = [];
  /** 踩板门（11-13）：踏板按着没有跟着快照走（不匀）；门开到几成跟着匀，位置按关卡算。 */
  plates: PlateView[] = [];
  gates: (GateView & { def: GateDef })[] = [];
  /** 端托盘（后厨，A10）：托盘是第几个物件、点心翻了没有（不匀，位置跟着物件匀）。 */
  tray: { prop: number; spilled: boolean } | null = null;
  /** 老宅（A10）：钥匙找到没有、用掉没有（不匀，位置跟着物件匀）；墙上的灯在哪按关卡摆，亮没亮跟着快照走。 */
  keys: { prop: number; found: boolean; used: boolean }[] = [];
  lamps: { x: number; y: number; r: number; on: boolean }[] = [];
  /** 拉杆（太空站，A10）：位置按关卡摆，有没有人抓着跟着快照走。 */
  levers: PlateView[] = [];
  /** 抢金元宝（A9d）：每个人攒了几秒（不匀，快照来了就换）。 */
  gold: { holdT: number[]; need: number; holder: number } | null = null;
  rain: { drops: { x: number; y: number }[]; caught: number[]; left: number } | null = null;
  /** 外卖无人机（A9c）：位置跟着匀，来了、走了直接出现、消失。 */
  drone: { x: number; y: number; phase: string } | null = null;
  /** envelopes 是按哪一版关卡摆的（换关就重摆）。 */
  private envFor: Level | null = null;
  /** 收到过的最新序号。 */
  seq = -1;
  /** 关卡是按几个人摆的（快照的 np，没有就是人数）。 */
  layoutFor = -1;
  /** 玩法：手机局里从样子名单（Cast.mode / teams）来，画面用（坐不住时手抓久了要抖）。 */
  rules: Rules = { mode: 'climb' };
  private levelId: string;
  /** 放过的最后一件事的编号。 */
  private lastK = -1;

  private from: number[] = [];
  private to: number[] = [];
  private cur: number[] = [];
  private t0 = 0;
  private dur = 50;
  private lastAt = 0;
  private snap: Snap | null = null;

  constructor(
    private readonly find: (id: string) => Level | undefined,
    level: Level,
  ) {
    this.level = level;
    this.levelId = level.id;
  }

  /** 收到一张快照（now：performance.now()）。返回要放的声音和特效；旧的、关卡找不到的不要。 */
  apply(s: Snap, now: number): SimEvent[] {
    if (s.n <= this.seq) return [];
    // 关卡按主机摆的人数摆；关卡或人数变了才重摆（没有人数范围的关原样拿来，还是同一个对象）
    const np = s.np ?? s.p.length;
    let lv = this.level;
    if (s.lv !== this.levelId || np !== this.layoutFor) {
      const base = this.find(s.lv);
      if (!base) return [];
      lv = forPlayers(base, np);
    }
    const levelChanged = lv !== this.level;
    this.levelId = s.lv;
    this.layoutFor = np;
    // 先把正在匀的推到这一刻：画面一帧比快照慢（慢手机）时，从「现在该在的地方」接着匀，别回到上一帧
    if (this.snap) this.lerp(now);
    this.seq = s.n;
    this.level = lv;
    const shape = this.reshape(s, levelChanged);
    const next = this.pack(s);
    if (shape || this.cur.length !== next.length) {
      // 结构变了（有人进出、换关）：直接跳到新样子
      this.from = next.slice();
      this.cur = next.slice();
    } else {
      this.from = this.cur.slice();
      // 一个人一下子挪得很远（复活、再来一次）：这个人直接过去，别从半空滑过整关
      for (let i = 0; i < s.p.length; i++) {
        const o = i * PACKED_PLAYER;
        if (Math.hypot((next[o] ?? 0) - (this.cur[o] ?? 0), (next[o + 1] ?? 0) - (this.cur[o + 1] ?? 0)) < JUMP) continue;
        for (let j = o; j < o + PACKED_PLAYER; j++) this.from[j] = this.cur[j] = next[j] as number;
      }
    }
    this.to = next;
    if (!shape && s.pr) {
      let offset = s.p.length * PACKED_PLAYER + s.r.reduce((sum, r) => sum + r.length, 0);
      s.o.forEach((_, i) => {
        if ((s.pr?.[i] ?? 0) !== (this.snap?.pr?.[i] ?? 0)) {
          for (let k = offset; k < offset + 3; k++) this.from[k] = this.cur[k] = next[k]!;
        }
        offset += 3;
      });
    }
    this.dur = this.lastAt ? Math.max(30, Math.min(200, now - this.lastAt)) : 50;
    this.lastAt = now;
    this.t0 = now;
    this.snap = s;
    this.discrete(s, 0);
    this.write();
    // 同一件事跟着几张快照走：编号放过的不再放
    const out: SimEvent[] = [];
    if (s.e && typeof s.ek === 'number') {
      s.e.forEach((ev, j) => {
        const k = (s.ek as number) + j;
        if (k <= this.lastK) return;
        this.lastK = k;
        out.push(ev);
      });
    }
    return out;
  }

  /**
   * 每帧调：把连续的量匀到这一刻，计时类的照本地时间往前走。
   * now 和 apply 的 now 要是同一个钟（performance.now()）：requestAnimationFrame 给的时间是这一帧开始的时候，
   * 画得慢的手机上会比刚收到的快照还早，那样就一直匀不动。
   */
  advance(now: number): void {
    if (!this.snap) return;
    this.lerp(now);
    this.write();
    this.discrete(this.snap, Math.max(0, Math.min(0.5, (now - this.t0) / 1000)));
  }

  /** 把要匀的那排数推到 now 这一刻（不写回对象）。 */
  private lerp(now: number): void {
    const k = Math.max(0, Math.min(1, (now - this.t0) / this.dur));
    for (let i = 0; i < this.to.length; i++) {
      const a = this.from[i] as number;
      const b = this.to[i] as number;
      this.cur[i] = a + (b - a) * k;
    }
  }

  /** 人数、绳子、物件、饼干、蜡烛的个数和快照对不上就重建；建了返回 true。 */
  private reshape(s: Snap, force: boolean): boolean {
    let changed = force;
    if (this.players.length !== s.p.length) {
      const old = this.players;
      this.players = s.p.map((_, i) => {
        const p = old[i] ?? newPlayer(i);
        p.id = i;
        return p;
      });
      changed = true;
    }
    if (force || this.ropes.length !== s.r.length || this.ropes.some((r, i) => r.pts.length * 2 !== (s.r[i]?.length ?? 0))) {
      this.ropes = s.r.map((flat) => {
        const pts = Array.from({ length: flat.length / 2 }, pt);
        return { anchor: pts[0] ?? pt(), pts, handle: pts[pts.length - 1] ?? pt() };
      });
      changed = true;
    }
    if (force || this.props.length !== s.o.length) {
      this.props = s.o.map((o) => ({ kind: PROP_KINDS[o[5] ?? 1] ?? 'crate', w: o[3] ?? 0, h: o[4] ?? 0, x: 0, y: 0, angle: 0 }));
      changed = true;
    }
    const fd = this.level.fading ?? [];
    if (force || this.fadings.length !== s.f.length / 2) {
      this.fadings = Array.from({ length: s.f.length / 2 }, (_, i) => {
        const d = fd[i];
        return { x: d?.x ?? 0, y: d?.y ?? 0, w: d?.w ?? 0, h: d?.h ?? 0, on: true, left: 0 };
      });
      changed = true;
    }
    const nd = s.nd ?? [];
    if (force || this.noodles.length !== nd.length || this.noodles.some((n, i) => n.pts.length * 2 + 2 !== (nd[i]?.length ?? 0) || n.owner !== nd[i]?.[0])) {
      this.noodles = nd.map((row) => ({ owner: row[0] ?? 0, left: 0, pts: Array.from({ length: Math.max(0, row.length - 2) / 2 }, pt) }));
      changed = true;
    }
    const gd = this.level.gates ?? [];
    const gt = s.gt ?? [];
    if (force || this.gates.length !== gt.length) {
      this.gates = gt.map((_, i) => {
        const d = gd[i] as GateDef;
        return { def: d, x: d?.x ?? 0, y: d?.y ?? 0, w: d?.w ?? 0, h: d?.h ?? 0, open: 0 };
      });
      changed = true;
    }
    if (force || !!this.claw !== !!s.cw) {
      this.claw = s.cw ? { x: 0, len: 0, closed: false, held: -1, operator: -1 } : null;
      changed = true;
    }
    if (force || !!this.drone !== !!s.dr) {
      this.drone = s.dr ? { x: 0, y: 0, phase: 'arrive' } : null;
      changed = true;
    }
    const pd = this.level.plates ?? [];
    if (force || this.plates.length !== pd.length) {
      this.plates = pd.map((d) => ({ x: d.x, y: d.y, w: d.w, h: d.h, on: false }));
      changed = true;
    }
    const vd = this.level.levers ?? [];
    if (force || this.levers.length !== vd.length) {
      this.levers = vd.map((d) => ({ ...leverRect(d), on: false }));
      changed = true;
    }
    const ld = this.level.lamps ?? [];
    if (force || this.lamps.length !== ld.length) {
      this.lamps = ld.map((d) => ({ x: d.x, y: d.y, r: d.r ?? CFG.lampR, on: !d.off }));
      changed = true;
    }
    const sd = this.level.springs ?? [];
    if (force || this.springs.length !== s.s.length) {
      this.springs = s.s.map((_, i) => {
        const d = sd[i];
        return { x: d?.x ?? 0, y: d?.y ?? 0, w: d?.w ?? 0, h: d?.h ?? 0, hit: Infinity };
      });
      changed = true;
    }
    return changed;
  }

  /** 要匀的数摊成一排：身体、速度、摇杆、胳膊的点；绳子的点；物件的位置和角度。 */
  private pack(s: Snap): number[] {
    const out: number[] = [];
    for (const row of s.p) {
      for (let i = 0; i < 6; i++) out.push(row[i] ?? 0);
      for (let a = 0; a < 2; a++) for (let i = 0; i < 8; i++) out.push(row[10 + a * 9 + i] ?? 0);
    }
    for (const flat of s.r) for (const v of flat) out.push(v);
    for (const o of s.o) out.push(o[0] ?? 0, o[1] ?? 0, o[2] ?? 0);
    for (const row of s.nd ?? []) for (let i = 2; i < row.length; i++) out.push(row[i] ?? 0);
    for (const v of s.gt ?? []) out.push(v);
    if (s.dr) out.push(s.dr[0], s.dr[1]);
    // C31 claw cart and cable glide like the drone
    if (s.cw) out.push(s.cw[0] ?? 0, s.cw[1] ?? 0);
    // 时间也跟着匀：会动的平台按时间画，和匀过的人对得上（站在上面不抖）
    out.push(s.t);
    return out;
  }

  /** 把匀好的数写回对象。 */
  private write(): void {
    const c = this.cur;
    let i = 0;
    for (const p of this.players) {
      p.body.x = c[i++] as number;
      p.body.y = c[i++] as number;
      p.body.vx = c[i++] as number;
      p.body.vy = c[i++] as number;
      p.aim.x = c[i++] as number;
      p.aim.y = c[i++] as number;
      for (const arm of p.arms) {
        for (const q of arm.pts) {
          q.x = c[i++] as number;
          q.y = c[i++] as number;
        }
        const h = arm.pts[3] as Pt;
        arm.hand.x = h.x;
        arm.hand.y = h.y;
      }
    }
    for (const rope of this.ropes) {
      for (const q of rope.pts) {
        q.x = c[i++] as number;
        q.y = c[i++] as number;
      }
    }
    for (const o of this.props) {
      o.x = c[i++] as number;
      o.y = c[i++] as number;
      o.angle = c[i++] as number;
    }
    for (const n of this.noodles) {
      for (const q of n.pts) {
        q.x = c[i++] as number;
        q.y = c[i++] as number;
      }
    }
    for (const g of this.gates) {
      g.open = c[i++] as number;
      if (g.def) {
        const at = gateAt(g.def, g.open);
        g.x = at.x;
        g.y = at.y;
      }
    }
    if (this.drone) {
      this.drone.x = c[i++] as number;
      this.drone.y = c[i++] as number;
    }
    if (this.claw) {
      this.claw.x = c[i++] as number;
      this.claw.len = c[i++] as number;
    }
    this.time = c[i++] as number;
  }

  /** 不匀的：死没死、表情、抓没抓、检查点、饼干、蜡烛；since 是这张快照到现在几秒。时钟跟着匀（write）。 */
  private discrete(s: Snap, since: number): void {
    this.won = s.w === 1;
    this.checkpoint = s.cp;
    if (this.drone && s.dr) this.drone.phase = DRONE_PHASES[s.dr[2]] ?? 'wait';
    this.gold = s.gd ? { need: s.gd[0] ?? 5, holder: s.gd[1] ?? -1, holdT: s.gd.slice(2) } : null;
    if (s.rn) {
      const rd = s.rd ?? [];
      const drops: { x: number; y: number }[] = [];
      for (let k = 0; k + 1 < rd.length; k += 2) drops.push({ x: rd[k] as number, y: rd[k + 1] as number });
      this.rain = { left: s.rn[0] ?? 0, caught: s.rn.slice(1), drops };
    } else this.rain = null;
    this.tray = s.ty ? { prop: s.ty[0], spilled: s.ty[1] === 1 } : null;
    const revealed = new Set(s.hr ?? []);
    this.hiddenRevealed = this.level.rects.some((r) => r.hidden) ? this.level.rects.map((r, i) => !r.hidden || revealed.has(i)) : [];
    this.flour = Array.from({ length: Math.floor((s.fl?.length ?? 0) / 2) }, (_, i) => ({ prop: s.fl![i * 2]!, burst: s.fl![i * 2 + 1] === 1 }));
    const sz = s.sz ?? [];
    this.sneezes = Array.from({ length: Math.floor(sz.length / 3) }, (_, i) => ({ meter: sz[i * 3] ?? 0, hold: Math.max(0, (sz[i * 3 + 1] ?? 0) - since), cd: Math.max(0, (sz[i * 3 + 2] ?? 0) - since) }));
    const cf = s.cf ?? [];
    this.crafts = Array.from({ length: Math.floor(cf.length / 2) }, (_, i) => {
      const bits = cf[i * 2 + 1] ?? 0;
      return { prop: cf[i * 2] ?? 0, thrust: (this.level.crafts?.[i]?.handles ?? []).map((_, k) => (bits & (1 << k)) !== 0) };
    });
    const fz = s.fz ?? [];
    this.flipState = Array.from({ length: Math.floor(fz.length / 2) }, (_, i) => ({ from: fz[i * 2] ?? 1, start: (fz[i * 2 + 1] ?? -1) < 0 ? Infinity : fz[i * 2 + 1]! }));
    if (this.claw && s.cw) {
      this.claw.closed = s.cw[2] === 1;
      this.claw.held = s.cw[3] ?? -1;
      this.claw.operator = s.cw[4] ?? -1;
    }
    const ky = s.ky ?? [];
    this.keys = Array.from({ length: Math.floor(ky.length / 2) }, (_, k) => ({ prop: ky[k * 2] ?? 0, found: ((ky[k * 2 + 1] ?? 0) & 1) !== 0, used: ((ky[k * 2 + 1] ?? 0) & 2) !== 0 }));
    const lm = s.lm ?? 0;
    this.lamps.forEach((l, k) => (l.on = (lm & (1 << k)) !== 0));
    const lr = s.lr ?? 0;
    this.levers.forEach((l, k) => (l.on = (lr & (1 << k)) !== 0));
    this.tideY = s.td ?? null;
    const ld = s.ld ?? [];
    const mine: (Pt | null)[] = [null, null];
    for (let k = 0; k + 2 < ld.length; k += 3) mine[ld[k] === 1 ? 1 : 0] = { x: ld[k + 1] as number, y: ld[k + 2] as number };
    this.leads = [];
    if (this.me >= 0) this.leads[this.me] = mine;
    this.crumbleState = (s.cb ?? []).map((v) => ({ until: v > 0 ? v : Infinity, gone: v < 0 }));
    const pl = s.pl ?? 0;
    this.plates.forEach((q, k) => (q.on = (pl & (1 << k)) !== 0));
    // 红包：位置在关卡里，拿没拿到跟着快照走；这一局没有红包（不写 en）就不画
    const en = s.en;
    if (en === undefined) {
      this.envelopes = [];
      this.envFor = null;
    } else {
      if (this.envFor !== this.level) {
        this.envFor = this.level;
        this.envelopes = (this.level.envelopes ?? []).map((d) => ({ x: d.x, y: d.y, got: false }));
      }
      this.envelopes.forEach((e, k) => (e.got = (en & (1 << k)) !== 0));
    }
    s.p.forEach((row, i) => {
      const p = this.players[i];
      if (!p) return;
      p.dead = row[6] === 1;
      p.done = row[6] === 2;
      p.deadT = (row[7] ?? 0) + (p.dead ? since : 0);
      p.face = FACES[row[8] ?? 0] ?? 'idle';
      p.deaths = row[9] ?? 0;
      p.arms.forEach((arm, a) => {
        const g = row[10 + a * 9 + 8] ?? -1;
        arm.grip = g >= 0 ? { t: g + since } : null;
      });
      p.itemOn = itemOf(row[28]);
      p.itemLeft = Math.max(0, (row[29] ?? 0) - since);
      // 老版本的主机不发力气：当满的
      p.stamina = row[30] ?? 1;
    });
    // 冰溜子（雪山）：抓着它的手最多抓几秒
    const ic = s.ic ?? [];
    for (let k = 0; k + 2 < ic.length; k += 3) {
      const grip = this.players[ic[k] ?? -1]?.arms[ic[k + 1] ?? -1]?.grip;
      if (grip) grip.max = ic[k + 2];
    }
    (s.nd ?? []).forEach((row, i) => {
      const n = this.noodles[i];
      if (n) n.left = Math.max(0, (row[1] ?? 0) - since);
    });
    this.fadings.forEach((f, i) => {
      f.on = s.f[i * 2] === 1;
      f.left = Math.max(0, (s.f[i * 2 + 1] ?? 0) - since);
    });
    this.springs.forEach((sp, i) => {
      const h = s.s[i] ?? -1;
      sp.hit = h < 0 ? Infinity : h + since;
    });
  }
}

/** 一个人一行有多长（测试用）。 */
export const SNAP_PLAYER_LEN = PLAYER_LEN;
