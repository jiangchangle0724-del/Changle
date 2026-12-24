/**
 * 房间那条线（socket.ts）：断了自己回来；断了没人说的也看得出来（12-24）。假的 WebSocket，钟在测试手里。
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ServerMsg } from './protocol';
import { RoomSocket } from './socket';

class Fake {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 3;
  static all: Fake[] = [];
  readyState = 0;
  sent: string[] = [];
  /** 问「?」回不回（老的房间服务器不回）；问 ping 回不回。 */
  static auto = true;
  static pong = true;
  /** 线已经不通了：发出去的没有人听，也没有人说断了。 */
  dead = false;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) {
    Fake.all.push(this);
  }
  send(d: string): void {
    this.sent.push(d);
    if (this.dead) return;
    const back = d === '?' ? (Fake.auto ? '!' : '') : d.includes('"ping"') && Fake.pong ? '{"t":"pong","id":0,"at":1}' : '';
    if (back) setTimeout(() => this.dead || this.onmessage?.({ data: back }), 80);
  }
  close(): void {
    this.readyState = 3;
  }
  through(): void {
    this.readyState = 1;
    this.onopen?.();
  }
  lost(): void {
    this.readyState = 3;
    this.onclose?.();
  }
}
const last = (): Fake => Fake.all[Fake.all.length - 1]!;
const heard = new Map<string, Set<() => void>>();
const happen = (type: string): void => [...(heard.get(type) ?? [])].forEach((f) => f());
const listen = {
  addEventListener: (t: string, f: () => void) => void (heard.get(t) ?? heard.set(t, new Set()).get(t)!).add(f),
  removeEventListener: (t: string, f: () => void) => void heard.get(t)?.delete(f),
};
const page = { visibilityState: 'visible', ...listen };
/** 页面自己卡住了多久（钟一下子往前跳，中间的定时都没跑）。 */
let stall = 0;
let said: boolean[] = [];
let msgs: ServerMsg[] = [];
let line: RoomSocket;

beforeEach(() => {
  vi.useFakeTimers();
  const now = performance.now.bind(performance);
  vi.spyOn(performance, 'now').mockImplementation(() => now() + stall);
  vi.stubGlobal('WebSocket', Fake);
  vi.stubGlobal('document', page);
  vi.stubGlobal('addEventListener', listen.addEventListener);
  vi.stubGlobal('removeEventListener', listen.removeEventListener);
  Object.assign(Fake, { all: [], auto: true, pong: true });
  heard.clear();
  page.visibilityState = 'visible';
  [stall, said, msgs] = [0, [], []];
  line = new RoomSocket(() => 'wss://test/room', (m) => msgs.push(m), (o) => said.push(o));
});
afterEach(() => {
  line.close();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('断了自己回来：等得一次比一次久，最多两秒；断着的时候只说一次', () => {
  last().through();
  const at: number[] = [];
  for (let i = 0; i < 6; i++) {
    const n = Fake.all.length;
    last().lost();
    let ms = 0;
    while (Fake.all.length === n) vi.advanceTimersByTime(50), (ms += 50);
    at.push(ms);
  }
  expect(at).toEqual([400, 800, 1600, 2000, 2000, 2000]);
  last().through();
  expect(said).toEqual([true, false, true]);
});

it('去连的那一下没有下文：六秒不等了，重来；接连几次的多等一会儿；连上过就从头数', () => {
  last().through();
  last().lost();
  vi.advanceTimersByTime(400);
  const waits: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [n, stuck] = [Fake.all.length, last()];
    let ms = 0;
    while (Fake.all.length === n) vi.advanceTimersByTime(50), (ms += 50);
    expect(stuck.readyState).toBe(3);
    waits.push(ms);
  }
  expect(waits).toEqual([6150, 9150, 14150, 14150]);
  // 不要了的那一条后来才通、后来才说话：不听
  const old = Fake.all[Fake.all.length - 2]!;
  old.through();
  old.onmessage?.({ data: '{"t":"fatal","key":"ended"}' });
  expect(said).toEqual([true, false]);
  expect(msgs).toEqual([]);
  last().through();
  expect(said).toEqual([true, false, true]);
  last().lost();
  vi.advanceTimersByTime(400);
  const n = Fake.all.length;
  vi.advanceTimersByTime(6200);
  expect(Fake.all.length).toBe(n + 1);
});

it('通着的线一直不动它；哑了的（没人说断了）十来秒看得出来，马上重连', () => {
  last().through();
  vi.advanceTimersByTime(10 * 60_000);
  expect(Fake.all).toHaveLength(1);
  // 十分钟问了一百五十来声，回的「!」不当成消息
  expect(last().sent.filter((x) => x === '?').length).toBeGreaterThan(140);
  expect(last().sent.filter((x) => x === '?').length).toBeLessThan(160);
  expect(msgs).toEqual([]);
  last().dead = true;
  vi.advanceTimersByTime(5000);
  expect(Fake.all).toHaveLength(1);
  vi.advanceTimersByTime(6000);
  expect(Fake.all).toHaveLength(2);
  expect(said).toEqual([true, false]);
  last().through();
  vi.advanceTimersByTime(60_000);
  expect(Fake.all).toHaveLength(2);
  expect(said).toEqual([true, false, true]);
});

it('老的房间服务器不会回「!」：不冤枉它', () => {
  Fake.auto = false;
  last().through();
  vi.advanceTimersByTime(5 * 60_000);
  expect(Fake.all).toHaveLength(1);
  expect(said).toEqual([true]);
});

it('页面自己卡住十几秒（下东西、手机太慢）：不当成断线', () => {
  last().through();
  vi.advanceTimersByTime(5000);
  stall += 15_000;
  vi.advanceTimersByTime(5000);
  expect(Fake.all).toHaveLength(1);
});

it('收起来的时候不问；回来马上问一声：有回音就接着用，三秒半没有就重连', () => {
  last().through();
  vi.advanceTimersByTime(1000);
  page.visibilityState = 'hidden';
  happen('visibilitychange');
  const n = last().sent.length;
  vi.advanceTimersByTime(60_000);
  expect(last().sent).toHaveLength(n);
  page.visibilityState = 'visible';
  happen('visibilitychange');
  vi.advanceTimersByTime(20_000);
  expect(Fake.all).toHaveLength(1);
  // 老的房间服务器也会回这一声
  expect(last().sent).toContain('{"t":"ping","id":0}');
  page.visibilityState = 'hidden';
  happen('visibilitychange');
  last().dead = true;
  vi.advanceTimersByTime(60_000);
  expect(Fake.all).toHaveLength(1);
  page.visibilityState = 'visible';
  happen('visibilitychange');
  vi.advanceTimersByTime(3300);
  expect(Fake.all).toHaveLength(1);
  vi.advanceTimersByTime(500);
  expect(Fake.all).toHaveLength(2);
  // 还在连的时候又回来一次：扔掉重开，不等
  happen('visibilitychange');
  expect(Fake.all).toHaveLength(3);
  expect(Fake.all[1]!.readyState).toBe(3);
});

it('手机说没网了：马上当断了；说网回来了：不等退避，通着的不动它', () => {
  last().through();
  happen('online');
  expect(Fake.all).toHaveLength(1);
  happen('offline');
  expect(said).toEqual([true, false]);
  vi.advanceTimersByTime(200);
  last().lost();
  vi.advanceTimersByTime(100);
  const n = Fake.all.length;
  happen('online');
  expect(Fake.all).toHaveLength(n + 1);
  last().through();
  expect(said).toEqual([true, false, true]);
});

it('房间说结束了、自己关了：什么钟都不再走，也不再听', () => {
  last().through();
  last().onmessage?.({ data: '{"t":"fatal","key":"ended"}' });
  expect(msgs).toEqual([{ t: 'fatal', key: 'ended' }]);
  last().lost();
  vi.advanceTimersByTime(60_000);
  expect(Fake.all).toHaveLength(1);
  const other = new RoomSocket(() => 'wss://test/room', () => {}, () => {});
  other.close();
  line.close();
  expect([...heard.values()].every((s) => s.size === 0)).toBe(true);
  vi.advanceTimersByTime(60_000);
  happen('online');
  expect(Fake.all).toHaveLength(2);
  expect(vi.getTimerCount()).toBe(0);
});

it('改名字：马上断开再连一次', () => {
  last().through();
  line.kick();
  expect(Fake.all).toHaveLength(2);
  expect(Fake.all[0]!.readyState).toBe(3);
  last().through();
  expect(said).toEqual([true, false, true]);
  expect(line.send({ t: 'ping', id: 3 })).toBe(true);
});
