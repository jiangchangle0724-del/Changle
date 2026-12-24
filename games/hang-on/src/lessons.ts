/**
 * 示范（12-24）：一个人玩卡住了，叫陪练出来把这一段做一遍给你看。放的不是光一个影子，是录好的那一趟整个局面（人、两条胳膊、
 * 箱子、门、钥匙，台子和缆车按录的时间算），自己这一局停着等，所以哪一关的哪一样机关都对得上，还看得见他两根拇指怎么按。
 * `npm run lessons` 拿 levels/ 里录好的单人回放做成 src/lessons/关.json（怎么录在 src/host/lesson-record.ts），卡住了才下那一关的。
 * 放哪一段、什么时候问他要不要看，在 src/host/lesson.ts；画在屏幕上的在 src/ui/lesson.ts。
 */
import { CFG } from './physics/config';
import type { Snap } from './net/protocol';
import type { SimEvent } from './physics/world';

/** 一秒几张：手机局发给别的手机也是这么密，两张中间匀着画。 */
export const LESSON_HZ = 20;
/** 位置记到半个像素，摇杆记到二十分之一。 */
export const FINE = 2;
const STICK = 20;

export interface LessonFile {
  /** 哪一版关卡（shadow.ts 的 stamp）、照哪一份回放录的（digest）：对不上就要重跑 `npm run lessons`。 */
  v: string;
  r: string;
  /** 一共几张。 */
  n: number;
  /** 一段一段的路：过了第几个检查点（-1 是起点）、从第几张到第几张（不含）、头一张是局里第几秒。没有好示范的那一段是空的。 */
  legs: [cp: number, from: number, to: number, t: number][];
  /** 歇得住的地方：从第几张到第几张（含），1 是站着，0 是挂着、飘着不动。 */
  rest: [from: number, to: number, stand: 0 | 1][];
  /** 第一张局面（人的那一行空着）。 */
  snap: Snap;
  /** 人：身子 x、y，表情，抓着和按着的手（位：左抓、右抓、左按、右按），摇杆 x、y，力气，两只胳膊各三个点离身子多远。 */
  me: string[];
  /** 局面里会变的数：在哪一项的第几个（几层就几个数）、放大几倍记的、一列。 */
  vary: [key: string, at: number[], times: number, col: string][];
  /** 响声和火花：第几张、什么事。 */
  ev: [at: number, e: SimEvent][];
}

// ---------------------------------------------------------------- 一列数写成一串字

/** 差得不多的一个字就够（中间那个字是 0）；避开引号、反斜杠和下面当记号的三个。 */
const ABC = Array.from({ length: 90 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => !'\\{}~'.includes(c)).slice(0, 87).join('');
const MID = 43;

/** 和前一个差多少，一个数一个字；连着好几个没变的缩成 `~` 加一个字，差得太多的写在花括号里（36 进制）。 */
export function packCol(col: readonly number[]): string {
  let out = '';
  let was = 0;
  let same = 0;
  const flush = (): void => {
    for (; same > 2; same -= Math.min(same, 86)) out += `~${ABC[Math.min(same, 86)]}`;
    out += (ABC[MID] as string).repeat(Math.max(0, same));
    same = 0;
  };
  for (const v of col) {
    const d = v - was;
    was = v;
    if (d === 0) {
      same++;
      continue;
    }
    flush();
    out += Math.abs(d) <= MID ? ABC[MID + d] : `{${d.toString(36)}}`;
  }
  flush();
  return out;
}

export function unpackCol(s: string, n: number): Int32Array {
  const out = new Int32Array(n);
  let v = 0;
  let i = 0;
  for (let k = 0; k < s.length && i < n; k++) {
    const c = s[k] as string;
    if (c === '~') {
      for (let left = ABC.indexOf(s[++k] as string); left > 0 && i < n; left--) out[i++] = v;
      continue;
    }
    if (c === '{') {
      const end = s.indexOf('}', k);
      v += parseInt(s.slice(k + 1, end), 36);
      k = end;
    } else v += ABC.indexOf(c) - MID;
    out[i++] = v;
  }
  return out;
}

/** 一份回放的指纹。 */
export function digest(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

// ---------------------------------------------------------------- 放

export interface Leg {
  cp: number;
  from: number;
  to: number;
  t: number;
}
/** 他手底下：摇杆推哪儿，左右手套按没按。 */
export interface Fingers {
  ax: number;
  ay: number;
  l: boolean;
  r: boolean;
}

/** 解开的一份：第几张的局面、第几张他在哪、按着什么。 */
export class Tape {
  readonly n: number;
  readonly legs: readonly Leg[];
  readonly rest: LessonFile['rest'];
  /** 身子在哪（像素）。 */
  readonly x: Float32Array;
  readonly y: Float32Array;
  /** 从头走到第几张，一共走了多远。 */
  private readonly miles: Float32Array;
  private readonly me: Int32Array[];
  private readonly vary: { key: string; at: number[]; times: number; col: Int32Array }[];

  constructor(private readonly file: LessonFile) {
    this.n = file.n;
    this.legs = file.legs.map(([cp, from, to, t]) => ({ cp, from, to, t }));
    this.rest = file.rest;
    this.me = file.me.map((s) => unpackCol(s, file.n));
    this.vary = file.vary.map(([key, at, times, s]) => ({ key, at, times, col: unpackCol(s, file.n) }));
    this.x = Float32Array.from(this.me[0] as Int32Array, (v) => v / FINE);
    this.y = Float32Array.from(this.me[1] as Int32Array, (v) => v / FINE);
    this.miles = new Float32Array(file.n);
    for (let i = 1; i < file.n; i++) this.miles[i] = (this.miles[i - 1] as number) + (this.joined(i) ? Math.hypot((this.x[i] as number) - (this.x[i - 1] as number), (this.y[i] as number) - (this.y[i - 1] as number)) : 0);
  }

  /** 第 i 张在哪一段路上。 */
  legOf(i: number): Leg {
    return this.legs.find((l) => i >= l.from && i < l.to) ?? (this.legs[this.legs.length - 1] as Leg);
  }
  /** 过了第 cp 个检查点以后的那一段；录的时候跳过去的检查点算在前一段里；没有好示范的是 null。 */
  legAfter(cp: number): Leg | null {
    const l = this.legs.reduce<Leg | null>((a, b) => (b.cp <= cp && (!a || b.cp >= a.cp) ? b : a), null);
    return l && l.to > l.from ? l : null;
  }
  /** 第 i 张是局里第几秒。 */
  time(i: number): number {
    const l = this.legOf(i);
    return l.t + (i - l.from) / LESSON_HZ;
  }
  /** 第 i 张和前一张是不是接着的（中间没有剪掉摔了的那一趟）。 */
  joined(i: number): boolean {
    return i > 0 && Math.abs(this.time(i) - this.time(i - 1) - 1 / LESSON_HZ) < 1e-3;
  }

  /** 从第 a 张走到第 b 张，路上一共走了多远（像素）。 */
  road(a: number, b: number): number {
    return Math.max(0, (this.miles[b] as number) - (this.miles[a] as number));
  }
  /** 录到第 i 张，钥匙找到了、用掉了没有（位），门开到几成。 */
  done(i: number): { keys: number[]; gates: number[] } {
    const all = (key: 'ky' | 'gt'): number[] => (this.file.snap[key] ?? []).map((v, k) => {
      const c = this.vary.find((x) => x.key === key && x.at[0] === k);
      return c ? (c.col[i] as number) / c.times : v;
    });
    return { keys: all('ky').filter((_, k) => k % 2 === 1), gates: all('gt') };
  }

  /** 第 i 张他手底下按着什么。 */
  fingers(i: number): Fingers {
    const bits = this.col(3, i);
    return { ax: this.col(4, i) / STICK, ay: this.col(5, i) / STICK, l: (bits & 4) !== 0, r: (bits & 8) !== 0 };
  }

  /** 从第 from 张到第 to 张，他的手一次次抓在哪儿：第几张抓上的，哪只手（0 左 1 右），手心的位置。 */
  grabs(from: number, to: number): { at: number; hand: 0 | 1; x: number; y: number }[] {
    const out: { at: number; hand: 0 | 1; x: number; y: number }[] = [];
    for (let i = from; i <= to; i++) {
      for (const hand of [0, 1] as const) {
        const bit = 1 << hand;
        if (!(this.col(3, i) & bit) || (i > from && this.col(3, i - 1) & bit)) continue;
        out.push({ at: i, hand, x: (this.x[i] as number) + this.col(11 + hand * 6, i) / FINE, y: (this.y[i] as number) + this.col(12 + hand * 6, i) / FINE });
      }
    }
    return out;
  }

  /** 第 i 张的局面，和手机局里主机发来的快照一个样，交给 RemoteSim（src/net/snap.ts）就能画。 */
  snap(i: number): Snap {
    const s = JSON.parse(JSON.stringify(this.file.snap)) as Snap;
    for (const v of this.vary) put(s as unknown as Record<string, unknown>, v.key, v.at, (v.col[i] as number) / v.times);
    s.n = i;
    s.t = this.time(i);
    s.cp = this.legOf(i).cp;
    s.p = [this.row(i)];
    return s;
  }

  /** 第 from 张以后、到第 to 张（含）为止出的事。 */
  events(from: number, to: number): SimEvent[] {
    return this.file.ev.flatMap(([at, e]) => (at > from && at <= to ? [e] : []));
  }

  private col(k: number, i: number): number {
    return (this.me[k] as Int32Array)[i] as number;
  }
  /** 快照里人的那一行（src/net/snap.ts 的 encodeSnap）；速度、抓了几秒没有记，从前后几张算出来。 */
  private row(i: number): number[] {
    const [x, y] = [this.x[i] as number, this.y[i] as number];
    const a = this.joined(i) ? i - 1 : i;
    const b = i + 1 < this.n && this.joined(i + 1) ? i + 1 : i;
    const dt = Math.max(1, b - a) / LESSON_HZ;
    const v = (c: Float32Array): number => ((c[b] as number) - (c[a] as number)) / dt;
    const f = this.fingers(i);
    const row = [x, y, v(this.x), v(this.y), f.ax, f.ay, 0, 0, this.col(2, i), 0];
    for (const arm of [0, 1]) {
      row.push(x + (arm ? 1 : -1) * CFG.shoulderDX, y + CFG.shoulderDY);
      for (let k = 0; k < 6; k += 2) row.push(x + this.col(7 + arm * 6 + k, i) / FINE, y + this.col(8 + arm * 6 + k, i) / FINE);
      row.push(this.held(arm, i));
    }
    row.push(0, 0, this.col(6, i) / 50);
    return row;
  }
  /** 这只手抓了几秒；没抓是 -1。往回数，数到没抓的那一张。 */
  private held(arm: number, i: number): number {
    const bit = 1 << arm;
    let k = i;
    while (k >= 0 && (this.col(3, k) & bit) !== 0 && i - k < 400) k--;
    return k === i ? -1 : (i - k - 1) / LESSON_HZ;
  }
}

/** 把一个数放回局面里：at 是空的就是这一项自己，不然一层一层往里数。 */
function put(o: Record<string, unknown>, key: string, at: readonly number[], v: number): void {
  if (!at.length) {
    o[key] = v;
    return;
  }
  let list = o[key] as unknown[];
  for (const k of at.slice(0, -1)) list = list[k] as unknown[];
  list[at[at.length - 1] as number] = v;
}

const files = import.meta.glob('./lessons/*.json', { import: 'default' }) as Record<string, () => Promise<LessonFile>>;

/** 这一关有没有示范（只看名单，不下载）。 */
export const hasLesson = (level: string): boolean => `./lessons/${level}.json` in files;
/** 这一关的示范；没有、下不来是 null。 */
export async function loadLesson(level: string): Promise<LessonFile | null> {
  try {
    return (await files[`./lessons/${level}.json`]?.()) ?? null;
  } catch {
    return null;
  }
}
