/**
 * 来追我（12-24，src/chase.ts）存在房间服务器上的那一半：一条链接一个盒子（Durable Object，和每日一关的榜同一个类，
 * 名字是 `c:编号`）。影子发上来就不变了；追过的人一台设备留最快的一次，最多留 KEEP_RUNS 个。
 * 多久没人追就清掉由盒子的闹钟管（worker.ts）。
 */
import { faster, type Chase, type ChaseAnswer, type ChaseBoard, type ChaseIn, type ChaseRow, type ChaseRun } from '../chase';
import type { BoardStore } from './board';

/** 一条链接最多记几个人。 */
export const KEEP_RUNS = 100;
/** 给出去前几名。 */
export const SHOW_RUNS = 8;

type Kept = Omit<ChaseRow, 'me'> & { who: string };
type Sent = ChaseIn & { id: string; at: number };

/** 放一个新的影子；这个编号有人用了是 false。 */
export async function makeChase(store: BoardStore, id: string, c: ChaseIn, now: number): Promise<boolean> {
  if (await store.get('c')) return false;
  await store.put<Sent>('c', { ...c, id, at: now });
  return true;
}

const boardOf = (runs: Kept[], his: number, who?: string): ChaseBoard => ({
  rows: runs.slice(0, SHOW_RUNS).map(({ who: w, ...r }) => (who && w === who ? { ...r, me: true as const } : r)),
  of: runs.length,
  won: runs.filter((r) => r.t < his).length,
});

/** 点开链接：影子和追过的人；没有（清掉了、编号不对）是 null。不带发的人的 who。 */
export async function readChase(store: BoardStore): Promise<Chase | null> {
  const c = await store.get<Sent>('c');
  if (!c) return null;
  const { who: _who, ...open } = c;
  return { ...open, ...boardOf((await store.get<Kept[]>('runs')) ?? [], c.t) };
}

/** 追完交一份：这台设备更快才换成绩；名字、样子总是用最新的（在榜上改名就是再交一次）。发的人自己又跑了一遍的不进榜（榜上是来追他的人）。 */
export async function addRun(store: BoardStore, r: ChaseRun, now: number): Promise<ChaseAnswer | null> {
  const c = await store.get<Sent>('c');
  if (!c) return null;
  const runs = (await store.get<Kept[]>('runs')) ?? [];
  const at = runs.findIndex((x) => x.who === r.who);
  const old = runs[at];
  if (r.who !== c.who && (!old || r.t < old.t)) {
    if (old) runs.splice(at, 1);
    runs.push({ ...r, at: now });
    runs.sort(faster);
    if (runs.length > KEEP_RUNS) runs.length = KEEP_RUNS;
    await store.put('runs', runs);
  } else if (old && (old.name !== r.name || JSON.stringify(old.look) !== JSON.stringify(r.look))) {
    runs[at] = { ...old, name: r.name, look: r.look };
    await store.put('runs', runs);
  }
  const rank = runs.findIndex((x) => x.who === r.who);
  return { ...boardOf(runs, c.t, r.who), rank: rank < 0 ? null : rank + 1, best: runs[rank]?.t ?? r.t };
}
