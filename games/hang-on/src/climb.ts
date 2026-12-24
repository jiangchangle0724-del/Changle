/**
 * 一次爬上去的样子（影子，src/host/shadow.ts 的 `Run` 去掉用时）怎么收：来追我（src/chase.ts）和每日一关的第一名
 * （src/daily.ts，12-24）都要往服务器上放影子，用的是同一套规矩。不碰 DOM、不读关卡。
 */

/** 影子一秒几张、一张几个字节（src/host/shadow.ts 的那一套）。 */
export const FRAME_HZ = 12;
export const FRAME_BYTES = 9;
/** 一次最长几秒（影子一秒一百多个字，太长的不收）。 */
export const CLIMB_MAX_S = 600;
/** 带着影子的一份最多多少个字（十分钟的影子不到九万）。 */
export const CLIMB_MAX_BODY = 100_000;

export interface Climb {
  /** 哪一版关卡（shadow.ts 的 stamp）。 */
  v: string;
  /** 每个检查点第几秒到的。 */
  cp: number[];
  /** 影子，一张九个字节（base64）。 */
  d: string;
}

const round = (n: number): number => Math.round(n * 100) / 100;

/** 收拾一份影子；不像样的、张数和用时对不上的，整个不要。t：这一次用了几秒。 */
export function cleanClimb(x: unknown, t: number): Climb | null {
  if (!x || typeof x !== 'object') return null;
  const { v, d, cp } = x as Record<string, unknown>;
  if (typeof v !== 'string' || !/^[a-z0-9]{1,8}$/.test(v)) return null;
  if (typeof d !== 'string' || d.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(d)) return null;
  const bytes = (d.length / 4) * 3 - (d.endsWith('==') ? 2 : d.endsWith('=') ? 1 : 0);
  if (bytes % FRAME_BYTES !== 0 || Math.abs(bytes / FRAME_BYTES - t * FRAME_HZ) > FRAME_HZ * 2) return null;
  if (!Array.isArray(cp) || cp.length > 24 || !cp.every((n, i) => typeof n === 'number' && Number.isFinite(n) && n >= (i ? (cp[i - 1] as number) : 0) && n <= t + 0.01)) return null;
  return { v, d, cp: (cp as number[]).map(round) };
}

/** 一关从哪儿到哪儿：哪一版、出生点、终点那一块，再快也快不过几秒（src/guides/courses.json，`npm run guide` 做）。 */
export interface Course {
  v: string;
  from: readonly [number, number];
  to: readonly [number, number, number, number];
  least: number;
}

/** 离出生点、终点这么近才算从那儿走、到了那儿；一张和下一张差得比 LEAP 远就是跳过去的（人最快一秒两千，一张不到两百）。 */
const START = 260;
const GOAL = 220;
const LEAP = 360;

/**
 * 这一次是不是真的一步步爬上去的：从出生点走、停在终点、中间没有凭空跳过一大截（摔死了回检查点的不算）。
 * 每日一关的第一名大家都看得到，挡住随手改个数交上来的；认真造假的挡不住，好在第二天就换一关。
 */
export function climbed(c: Climb, k: Course): boolean {
  const s = atob(c.d);
  const n = Math.floor(s.length / FRAME_BYTES);
  if (!n) return false;
  const int16 = (i: number): number => ((s.charCodeAt(i) << 24) >> 16) | s.charCodeAt(i + 1);
  const at = (i: number): { x: number; y: number; dead: boolean } => ({ x: int16(i * FRAME_BYTES), y: int16(i * FRAME_BYTES + 2), dead: (s.charCodeAt(i * FRAME_BYTES + 8) & 4) !== 0 });
  let was = at(0);
  if (Math.hypot(was.x - k.from[0], was.y - k.from[1]) > START) return false;
  for (let i = 1; i < n; i++) {
    const now = at(i);
    if (!was.dead && !now.dead && Math.hypot(now.x - was.x, now.y - was.y) > LEAP) return false;
    was = now;
  }
  const [x, y, w, h] = k.to;
  return was.x > x - GOAL && was.x < x + w + GOAL && was.y > y - GOAL && was.y < y + h + GOAL;
}
