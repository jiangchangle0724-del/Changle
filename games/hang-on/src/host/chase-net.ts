/**
 * 来追我（12-24，src/chase.ts）主机页这一头：读链接带来的影子，发影子、交成绩，记着这台设备自己发过哪几条。
 * 不碰画面。发不出去就抛，按键的那一头说。
 */
import { CHASE_RE, type Chase, type ChaseAnswer, type ChaseIn, type ChaseRun } from '../chase';

/** 服务器写在页面里的那一份（worker.ts 的 chasePage）；不是从链接来的是 null，链接过期了是 'gone'。 */
export function arrived(): Chase | 'gone' | null {
  const el = document.getElementById('chase');
  if (!el) return null;
  try {
    const c = JSON.parse(el.textContent ?? '') as Partial<Chase>;
    return typeof c.id === 'string' && CHASE_RE.test(c.id) && typeof c.level === 'string' && typeof c.t === 'number' && typeof c.d === 'string' ? (c as Chase) : 'gone';
  } catch {
    return 'gone';
  }
}

async function ask<T>(path: string, body?: unknown): Promise<T> {
  const url = new URL(`/hang-on/api/chase${path}`, location.origin);
  const r = await fetch(url, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`chase ${r.status}`);
  return (await r.json()) as T;
}
/** 网断一下很平常：过一秒半再试一次。 */
async function twice<T>(go: () => Promise<T>): Promise<T> {
  try {
    return await go();
  } catch {
    await new Promise((done) => setTimeout(done, 1500));
    return go();
  }
}

/** 放一个影子，回它的编号。 */
export const sendChase = async (c: ChaseIn): Promise<string> => (await twice(() => ask<{ id: string }>('', c))).id;
/** 追完交一份。 */
export const sendRun = (id: string, r: ChaseRun): Promise<ChaseAnswer> => twice(() => ask<ChaseAnswer>(`/${id}`, r));
/** 看一条链接现在怎么样了。 */
export const readChase = (id: string): Promise<Chase> => ask<Chase>(`/${id}`);

/** 发给朋友的地址：from 是从哪来的（计数用）。 */
export const chaseLink = (id: string, from: 'friend' | 'qr'): string => `${location.origin}/hang-on/c/${id}?from=${from}`;

// ---------------------------------------------------------------- 自己发过的

/** 这台设备发出去的一条：哪一关、几秒、什么时候发的；seen：看到过的最后一份成绩是什么时候交的（服务器的钟）。 */
export interface Sent {
  id: string;
  level: string;
  t: number;
  at: number;
  seen: number;
}
const KEY = 'hang-on:sent';
const KEEP = 6;

export function sentList(): Sent[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Sent[];
    return Array.isArray(v) ? v.filter((s) => s && typeof s.id === 'string' && CHASE_RE.test(s.id)) : [];
  } catch {
    return [];
  }
}
function save(list: Sent[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, KEEP)));
  } catch {
    // 记不住就记不住：只是不会告诉他谁追过
  }
}
/** 发出去了一条（新的在前）。 */
export const noteSent = (s: Sent): void => save([s, ...sentList().filter((x) => x.id !== s.id)]);
/** 看过了：再有新的成绩才说。 */
export const noteSeen = (id: string, at: number): void => save(sentList().map((s) => (s.id === id ? { ...s, seen: Math.max(s.seen, at) } : s)));
/** 清掉了的不再问。 */
export const forgetSent = (id: string): void => save(sentList().filter((s) => s.id !== id));
