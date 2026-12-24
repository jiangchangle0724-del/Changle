/**
 * 大厅里的糯米团（3.0）：没人碰的时候自己动一动，挥挥手、左右看看、伸个懒腰，每个人错开；有人在屏幕上拖，就往手指那边伸手。
 * 只给方向，不抓东西：站在起点上不会掉下去。算出来的是普通的手柄输入，物理照常跑，手臂自己会甩。
 */
import { CFG } from '../physics/config';
import type { Level, Pt } from '../physics/level';
import type { PadInput } from '../physics/world';

const none = (ax = 0, ay = 0): PadInput => ({ ax, ay, gl: false, gr: false });
/** 一个动作多长、摇杆怎么走（u 从 0 到 1）。 */
const ACTS: { dur: number; at: (u: number, side: number) => [number, number] }[] = [
  // 挥手：举起来左右摆三下
  { dur: 1.7, at: (u, s) => [s * 0.35 + Math.sin(u * Math.PI * 6) * 0.55, -0.9] },
  // 伸懒腰
  { dur: 1.3, at: (u) => [0, -Math.sin(u * Math.PI)] },
  // 往一边指
  { dur: 1.1, at: (u, s) => [s * Math.sin(u * Math.PI), -0.25 * Math.sin(u * Math.PI)] },
  // 甩一圈
  { dur: 1.2, at: (u, s) => [Math.sin(u * Math.PI * 2) * s, -Math.cos(u * Math.PI * 2) * 0.9] },
];

/** 不用记状态：照时间和第几个人算出这一刻该做什么（同一刻问几次都一样）。 */
export function idleInput(i: number, t: number): PadInput {
  // 每个人自己的节奏：六秒多一轮，每轮挑一个动作
  const beat = 6.2 + (i % 3) * 1.1;
  const at = t + 1.4 + i * 1.7;
  const round = Math.floor(at / beat);
  const into = at - round * beat;
  const seed = Math.abs(Math.sin((round + 1) * 12.9898 + (i + 1) * 78.233) * 43758.5453);
  const act = ACTS[Math.floor(seed * 7) % ACTS.length] as (typeof ACTS)[number];
  const side = Math.floor(seed * 13) % 2 ? 1 : -1;
  if (into > act.dur) return none();
  const [x, y] = act.at(into / act.dur, side);
  const len = Math.hypot(x, y);
  return len > 1 ? none(x / len, y / len) : none(x, y);
}

/** 站着占多宽（半个身子加一点）、站多开（两条胳膊互相碰不到）。 */
const HALF = 34;
const GAP = 92;
/** 刚进来的人从多高掉下来。 */
export const DROP = 240;

/**
 * 大厅里站哪儿：起点那块台子上一字排开（开局的起点挨得很近，几个人叠成一团，名字也压在一起）。
 * 台子窄就挨近一点；窄得站不开、起点不在台子上，就照原来的位置。
 */
export function standSpots(level: Level, n: number): Pt[] {
  const { spawn, rects } = level;
  const floor = rects.filter((r) => !r.hidden && r.x <= spawn.x && r.x + r.w >= spawn.x && r.y >= spawn.y).sort((a, b) => a.y - b.y)[0];
  const same = Array.from({ length: n }, (_, i) => ({ x: spawn.x + i * 44, y: spawn.y }));
  if (!floor || floor.y - spawn.y > 120) return same;
  let left = floor.x + HALF;
  let right = floor.x + floor.w - HALF;
  // 台子上有墙、台阶、箱子、要命的东西：到它跟前为止
  const inWay = [...rects.filter((r) => r !== floor), ...(level.hazards ?? []), ...(level.crates ?? [])];
  for (const r of inWay) {
    if (r.y >= floor.y || r.y + r.h <= floor.y - 70) continue;
    if (r.x + r.w <= spawn.x) left = Math.max(left, r.x + r.w + HALF);
    else if (r.x >= spawn.x) right = Math.min(right, r.x - HALF);
  }
  const gap = n > 1 ? Math.min(GAP, (right - left) / (n - 1)) : 0;
  if (right < left || (n > 1 && gap < 44)) return same;
  const wide = gap * (n - 1);
  const x0 = Math.max(left, Math.min(right - wide, spawn.x - wide / 2));
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * gap, y: spawn.y }));
}
/** 站在起点那块平地上的 x 这儿，身子中心在哪；脚下没有台子、埋在墙里、贴着要命的东西，就是 null。 */
function footing(level: Level, x: number): Pt | null {
  const { spawn, rects } = level;
  const R = CFG.bodyR;
  const floor = rects.filter((r) => !r.hidden && r.x <= x - R && r.x + r.w >= x + R && r.y >= spawn.y).sort((a, b) => a.y - b.y)[0];
  if (!floor || floor.y - spawn.y > 120) return null;
  const y = floor.y - R;
  const hit = (r: { x: number; y: number; w: number; h: number }): boolean => r.x < x + R && r.x + r.w > x - R && r.y < y + R - 1 && r.y + r.h > y - R;
  return rects.some((r) => r !== floor && hit(r)) || (level.hazards ?? []).some(hit) || (level.crates ?? []).some(hit) ? null : { x, y };
}
/** 来追我（12-24）：大厅里照两个人站开，自己在左、他的影子在右；站不开就不站（回 null）。 */
export function besideSpots(level: Level): { me: Pt; ghost: Pt } | null {
  const [me, him] = standSpots(level, 2);
  const ghost = me && him && him.x - me.x >= 66 ? footing(level, him.x) : null;
  return me && ghost ? { me, ghost } : null;
}
/** 来追我：教新来的人的时候他在哪儿等。站在起点后面，不挡着要走的那边；后面没地方就站前面一点。dir：往哪边走。 */
export const waitSpot = (level: Level, dir: 1 | -1): Pt | null => footing(level, level.spawn.x - dir * 84) ?? footing(level, level.spawn.x + dir * 104);
/** 头上空着没有：空着才从上面掉下来。 */
export const clearAbove = (level: Level, p: Pt): boolean => !level.rects.some((r) => r.x < p.x + HALF && r.x + r.w > p.x - HALF && r.y < p.y - 24 && r.y + r.h > p.y - DROP - 40);
