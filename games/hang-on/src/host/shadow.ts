/**
 * 影子（12-22）：一个人闯关时，自己最快到顶的那一次变成一个淡淡的糯米团，从起点一起出发，过检查点说快几秒、慢几秒，
 * 又快了就换成新的这一次。记的是那一次每秒 12 张的位置和两只手，不是按键：回放不用再跑一份物理，关卡小改也放得出来。
 * 存在这台设备上（localStorage），只有自己按了「让朋友来追」才放一份到服务器上（来追我，12-24，src/chase.ts）；
 * 朋友的影子也用这里的 `Shadow` 放。关卡改过（`stamp` 变了）那一次就不算了。
 */
import type { Level, Pt } from '../physics/level';
import type { PlayerView } from '../render/view';

/** 一秒记几张。中间匀着画，12 张就够顺。 */
export const HZ = 12;
/** 一张九个字节：身子 x、y 各两个，两只手离身子多远（两像素一格）四个，抓没抓、死没死一个。 */
const BYTES = 9;
const KEY = 'hang-on:shadows';
/** 一共最多存多少个字：一分钟的一次约九千字，够放四十几关。整个 changle.ca 的游戏合用这块地方（iPhone 上五百万字节），不多占；多了先丢最久没玩的。 */
const LIMIT = 400_000;

export interface Run {
  /** 用了几秒。 */
  t: number;
  /** 每个检查点第几秒到的（跳过去的算和后一个一起到）。 */
  cp: number[];
  /** 一张一张的样子（base64）。 */
  d: string;
  /** 哪一版关卡。 */
  v: string;
  /** 开着长辈小孩模式跑的（发给朋友追的时候写明白）。 */
  easy?: true;
}

/** 关卡的指纹：摆法一变就变，改名字、改提示不变。 */
export function stamp(level: Level): string {
  const { name: _n, teach: _t, par: _p, ...rest } = level as Level & { name?: unknown; teach?: unknown; par?: unknown };
  const text = JSON.stringify(rest);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** 边玩边记。 */
export class Recorder {
  readonly cp: number[] = [];
  private buf = new Uint8Array(BYTES * 512);
  private n = 0;

  /** 每一步物理以后叫一次：到点了就记一张。 */
  push(time: number, p: PlayerView): void {
    while (time + 1e-6 >= this.n / HZ) {
      if ((this.n + 1) * BYTES > this.buf.length) {
        const more = new Uint8Array(this.buf.length * 2);
        more.set(this.buf);
        this.buf = more;
      }
      const v = new DataView(this.buf.buffer, this.n * BYTES, BYTES);
      v.setInt16(0, clamp(Math.round(p.body.x), -32768, 32767));
      v.setInt16(2, clamp(Math.round(p.body.y), -32768, 32767));
      p.arms.forEach((a, i) => {
        v.setInt8(4 + i * 2, clamp(Math.round((a.hand.x - p.body.x) / 2), -127, 127));
        v.setInt8(5 + i * 2, clamp(Math.round((a.hand.y - p.body.y) / 2), -127, 127));
      });
      v.setUint8(8, (p.arms[0].grip ? 1 : 0) | (p.arms[1].grip ? 2 : 0) | (p.dead ? 4 : 0));
      this.n++;
    }
  }

  /** 到了第几个检查点。前面有没踩到的，算这时候一起到。 */
  pass(index: number, time: number): void {
    for (let i = 0; i <= index; i++) this.cp[i] ??= round(time);
  }

  /** 到顶了。 */
  done(time: number, v: string): Run {
    let s = '';
    for (const b of this.buf.subarray(0, this.n * BYTES)) s += String.fromCharCode(b);
    return { t: round(time), cp: [...this.cp], d: btoa(s), v };
  }
}

const round = (t: number): number => Math.round(t * 100) / 100;

/** 肩到手的四个点：胳膊没伸直就往下坠一点。 */
function arm(body: Pt, hand: Pt, side: -1 | 1): Pt[] {
  const s = { x: body.x + side * 17, y: body.y + 2 };
  const dx = hand.x - s.x;
  const dy = hand.y - s.y;
  const sag = clamp(92 - Math.hypot(dx, dy), 0, 60) * 0.42;
  return [s, { x: s.x + dx * 0.33, y: s.y + dy * 0.33 + sag }, { x: s.x + dx * 0.7, y: s.y + dy * 0.7 + sag * 0.85 }, hand];
}

/** 放那一次。 */
export class Shadow {
  readonly t: number;
  readonly cp: readonly number[];
  private readonly buf: DataView;
  private readonly n: number;

  constructor(run: Run) {
    const s = atob(run.d);
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    this.buf = new DataView(b.buffer);
    this.n = Math.floor(b.length / BYTES);
    this.t = run.t;
    this.cp = run.cp;
  }

  /** 第几秒的样子；没记到东西是 null。过了终点就停在最后一张。 */
  at(time: number): PlayerView | null {
    if (!this.n) return null;
    const f = clamp(time * HZ, 0, this.n - 1);
    const i = Math.floor(f);
    const j = Math.min(this.n - 1, i + 1);
    const a = i * BYTES;
    const b = j * BYTES;
    const v = this.buf;
    const flags = v.getUint8(a + 8);
    // 摔死、复活是跳过去的，不匀
    const jump = ((flags ^ v.getUint8(b + 8)) & 4) !== 0 || Math.hypot(v.getInt16(b) - v.getInt16(a), v.getInt16(b + 2) - v.getInt16(a + 2)) > 160;
    const k = jump ? 0 : f - i;
    const mix = (x: number, y: number): number => x + (y - x) * k;
    const body = {
      x: mix(v.getInt16(a), v.getInt16(b)),
      y: mix(v.getInt16(a + 2), v.getInt16(b + 2)),
      vx: jump ? 0 : (v.getInt16(b) - v.getInt16(a)) * HZ,
      vy: jump ? 0 : (v.getInt16(b + 2) - v.getInt16(a + 2)) * HZ,
    };
    const one = (side: -1 | 1, o: number, bit: number): PlayerView['arms'][0] => {
      const hand = { x: body.x + 2 * mix(v.getInt8(a + o), v.getInt8(b + o)), y: body.y + 2 * mix(v.getInt8(a + o + 1), v.getInt8(b + o + 1)) };
      return { side, hand, pts: arm(body, hand, side), grip: flags & bit ? { t: 0 } : null };
    };
    const arms: PlayerView['arms'] = [one(-1, 4, 1), one(1, 6, 2)];
    return { id: 0, color: '#ffffff', body, arms, aim: { x: 0, y: 0 }, dead: (flags & 4) !== 0, deadT: 9, deaths: 0, face: arms[0].grip || arms[1].grip ? 'grab' : 'idle' };
  }
}

/**
 * 大厅里（来追我，12-24）：链接带来的那个人站在旁边，隔一会儿跳几下、举着手挥，像在喊「来追我」。
 * at 是他站的地方（身子中心），t 是第几秒；still：减弱动效，举着手站着不动。
 */
export function beckon(at: Pt, t: number, still = false): PlayerView {
  const [round, dur] = [4.6, 1.9];
  const u = t % round;
  const ease = (k: number): number => k * k * (3 - 2 * k);
  const up = still ? 1 : u > dur ? 0 : ease(Math.min(1, u / 0.24)) * ease(Math.min(1, (dur - u) / 0.32));
  const hop = still ? 0 : Math.abs(Math.sin((u / dur) * Math.PI * 4)) * 24 * up;
  const wave = still ? 0 : Math.sin(u * 13) * 9 * up;
  const breath = still ? 0 : Math.sin(t * 2.2) * 1.5;
  const body = { x: at.x, y: at.y - hop, vx: 0, vy: 0 };
  // 放下来：胳膊从两边弯出去，手搁在台面上（别像吊着那样往下坠，会画到台子里去）；举起来：伸直了晃
  const one = (side: -1 | 1): PlayerView['arms'][0] => {
    const down = [[17, 2], [33, -4 + breath], [44, 4 + breath], [46, 15]] as const;
    const high = [[17, 2], [27, -20], [34, -44], [39, -68]] as const;
    const pts = down.map(([x, y], i) => {
      const [hx, hy] = high[i] as readonly [number, number];
      return { x: body.x + side * (x + (hx - x) * up) + wave * (i / 3), y: body.y + y + (hy - y) * up };
    });
    return { side, hand: pts[3] as Pt, pts, grip: null };
  };
  return { id: 0, color: '#ffffff', body, arms: [one(-1), one(1)], aim: { x: 0, y: 0 }, dead: false, deadT: 9, deaths: 0, face: up > 0.4 ? 'win' : 'idle' };
}

// ---------------------------------------------------------------- 存在这台设备上

type Kept = Record<string, Run & { at: number }>;

function load(): Kept {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null;
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch {
    // 没有存储，或者存坏了
  }
  return {};
}

/** 这一关自己最快的一次；没有、关卡改过了是 null。 */
export function bestRun(level: Level): Run | null {
  const r = load()[level.id];
  return r && r.v === stamp(level) && typeof r.d === 'string' && r.t > 0 && Array.isArray(r.cp) ? { t: r.t, cp: r.cp, d: r.d, v: r.v, ...(r.easy ? { easy: true as const } : {}) } : null;
}

/** 丢掉最久没玩的，直到放得下；`keep` 这一关不丢。 */
export function trim(all: Kept, keep: string, limit = LIMIT): Kept {
  const size = (): number => Object.values(all).reduce((n, r) => n + r.d.length + 80, 0);
  const old = Object.keys(all)
    .filter((id) => id !== keep)
    .sort((a, b) => (all[a]?.at ?? 0) - (all[b]?.at ?? 0));
  while (size() > limit && old.length) delete all[old.shift() as string];
  return all;
}

/** 比以前快就换成这一次。返回换没换。 */
export function keepRun(id: string, run: Run, now: number): boolean {
  const all = load();
  const was = all[id];
  if (was && was.v === run.v && was.t <= run.t) return false;
  all[id] = { ...run, at: now };
  for (const limit of [LIMIT, LIMIT / 3, run.d.length + 200]) {
    try {
      localStorage.setItem(KEY, JSON.stringify(trim(all, id, limit)));
      return true;
    } catch {
      // 放不下（别的游戏也用这一块）：多丢几个再试
    }
  }
  return false;
}
