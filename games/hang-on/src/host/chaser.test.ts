/** 来追我（12-24）主机页记的账：什么时候算在追、成绩怎么交、改名、同一次只放一条链接、有人来追过怎么说。 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chase, ChaseAnswer, ChaseRow } from '../chase';
import { DEFAULT_LOOK } from '../look';
import type { Run } from './shadow';

const net = vi.hoisted(() => ({ sendChase: vi.fn(), sendRun: vi.fn(), readChase: vi.fn(), sent: [] as { id: string; level: string; t: number; at: number; seen: number }[] }));
vi.mock('./chase-net', () => ({
  sendChase: net.sendChase,
  sendRun: net.sendRun,
  readChase: net.readChase,
  chaseLink: (id: string, from: string) => `https://x/hang-on/c/${id}?from=${from}`,
  sentList: () => net.sent,
  noteSent: (s: (typeof net.sent)[number]) => void net.sent.unshift(s),
  noteSeen: (id: string, at: number) => void (net.sent = net.sent.map((s) => (s.id === id ? { ...s, seen: Math.max(s.seen, at) } : s))),
  forgetSent: (id: string) => void (net.sent = net.sent.filter((s) => s.id !== id)),
}));
vi.mock('../i18n', () => ({ tr: (zh: string) => zh, getLang: () => 'zh' }));
const { Chaser, newsText } = await import('./chaser');

const row = (name: string, t: number, at = 1, me = false): ChaseRow => ({ name, look: DEFAULT_LOOK, t, at, ...(me ? { me: true } : {}) });
const link: Chase = { id: 'ABCD2345', at: 1, level: 'table-03', v: 'v1', t: 30, cp: [], d: '', name: '小明', look: DEFAULT_LOOK, lang: 'zh', rows: [], of: 0, won: 0 };
const run: Run = { t: 25, cp: [9], d: 'AAAA', v: 'v1' };
let solo = true;
let name = '虾饺';
let now = 1_000_000;
const changed = vi.fn();
const make = (c: Chase | null = link) => new Chaser(c, { solo: (l) => solo && l === 'table-03', version: () => 'v1', me: () => ({ name, look: DEFAULT_LOOK, assist: false }), who: 'me'.repeat(8), lang: () => 'zh', changed, now: () => now });
beforeEach(() => {
  solo = true;
  name = '虾饺';
  now = 1_000_000;
  net.sent = [];
  for (const f of [net.sendChase, net.sendRun, net.readChase, changed]) f.mockReset();
});

describe('来追我：主机记的账', () => {
  it('一个人、在那一关上才算在追；来了别人、换了关先不追，回来接着追；不追了就真的没了', () => {
    const c = make();
    expect(c.active?.name).toBe('小明');
    expect(c.view()).toMatchObject({ name: '小明', t: 30, of: 0 });
    expect(c.view()?.old).toBeUndefined();
    expect(make({ ...link, v: '以前的' }).view()?.old).toBe(true);
    solo = false;
    expect([c.active, c.view()]).toEqual([null, null]);
    solo = true;
    expect(c.active).not.toBeNull();
    c.leave();
    expect(c.active).toBeNull();
    expect(changed).toHaveBeenCalled();
    expect(make(null).active).toBeNull();
  });
  it('到顶了：先写在交，交上去写榜；换一局就不带上一局的成绩', async () => {
    const c = make();
    const sim = {};
    let done: (a: ChaseAnswer) => void = () => undefined;
    net.sendRun.mockReturnValue(new Promise((r) => (done = r)));
    const going = c.finish(sim, 25);
    expect(c.view(sim)?.run).toEqual({ t: 25, state: 'sending', rank: null, best: 25 });
    expect(net.sendRun).toHaveBeenCalledWith('ABCD2345', { name: '虾饺', look: DEFAULT_LOOK, t: 25, who: 'me'.repeat(8) });
    done({ rows: [row('虾饺', 25, 5, true)], of: 1, won: 1, rank: 1, best: 25 });
    await going;
    expect(c.view(sim)).toMatchObject({ of: 1, won: 1, run: { state: 'done', rank: 1, best: 25 } });
    expect(c.view({})?.run).toBeUndefined();
  });
  it('没交上去写没交上去；改了名字拿同一份成绩再交', async () => {
    const c = make();
    const sim = {};
    net.sendRun.mockRejectedValueOnce(new Error('offline'));
    await c.finish(sim, 25);
    expect(c.view(sim)?.run?.state).toBe('failed');
    name = '阿花';
    net.sendRun.mockResolvedValueOnce({ rows: [row('阿花', 25, 5, true)], of: 1, won: 1, rank: 1, best: 25 });
    const going = c.again();
    expect(c.view(sim)?.run?.state).toBe('sending');
    await going;
    expect(net.sendRun).toHaveBeenLastCalledWith('ABCD2345', expect.objectContaining({ name: '阿花', t: 25 }));
    expect(c.view(sim)).toMatchObject({ rows: [{ name: '阿花' }], run: { state: 'done' } });
  });
  it('自己发出去的那条：写明是自己的，跑完不交', async () => {
    net.sent = [{ id: 'ABCD2345', level: 'table-03', t: 30, at: 1, seen: 0 }];
    const c = make();
    const sim = {};
    await c.finish(sim, 20);
    expect(net.sendRun).not.toHaveBeenCalled();
    expect(c.view(sim)).toMatchObject({ own: true, run: { t: 20, state: 'done', rank: null } });
    expect([c.rival, make({ ...link, id: 'BBBB3333' }).rival]).toEqual([false, true]);
  });
  it('同一次、同一个名字只放一条链接；换了名字是新的一条；放不上去就抛，下次重新放', async () => {
    const c = make(null);
    net.sendChase.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('AAAA2222').mockResolvedValueOnce('BBBB3333');
    await expect(c.link('table-03', run)).rejects.toThrow();
    expect(net.sent).toEqual([]);
    expect(await c.link('table-03', run, '小明')).toEqual({ friend: 'https://x/hang-on/c/AAAA2222?from=friend', qr: 'https://x/hang-on/c/AAAA2222?from=qr' });
    expect(net.sendChase).toHaveBeenLastCalledWith(expect.objectContaining({ level: 'table-03', t: 25, name: '虾饺', beat: '小明', lang: 'zh' }));
    await c.link('table-03', run, '小明');
    expect(net.sendChase).toHaveBeenCalledTimes(2);
    name = '阿花';
    expect((await c.link('table-03', run, '小明')).friend).toContain('BBBB3333');
    expect(net.sent.map((s) => s.id)).toEqual(['BBBB3333', 'AAAA2222']);
  });
});

describe('有人来追过', () => {
  it('一个人说是谁、快慢几秒；几个人说几个、几个追上了', () => {
    expect(newsText([row('阿花', 27.5)], 30)).toBe('阿花 追上你了！快 2.5 秒');
    expect(newsText([row('阿花', 33)], 30)).toBe('阿花 来追过你，差 3.0 秒');
    expect(newsText([row('阿花', 30.01)], 30)).toBe('阿花 和你一样快！');
    expect(newsText([row('a', 27), row('b', 33), row('c', 20)], 30)).toBe('3 个人来追过你，2 个追上了');
    expect(newsText([row('a', 37), row('b', 33)], 30)).toBe('2 个人来追过你，都没追上');
  });
  it('只说没看过的；看过就收起来，再来新的才又说；一分钟最多问一次', async () => {
    net.sent = [{ id: 'AAAA2222', level: 'table-03', t: 30, at: 1, seen: 100 }];
    net.readChase.mockResolvedValue({ ...link, id: 'AAAA2222', rows: [row('老朋友', 20, 90), row('阿花', 28, 150)], of: 2, won: 2 });
    const c = make(null);
    await c.check();
    expect(c.news).toMatchObject({ id: 'AAAA2222', level: 'table-03', text: '阿花 追上你了！快 2.0 秒', view: { own: true, of: 2 } });
    c.read();
    expect(c.news).toBeNull();
    expect(net.sent[0]?.seen).toBe(150);
    await c.check();
    expect(net.readChase).toHaveBeenCalledTimes(1);
    now += 61_000;
    await c.check();
    expect(net.readChase).toHaveBeenCalledTimes(2);
    expect(c.news).toBeNull();
  });
  it('清掉了的链接不再问；断网就下次再说', async () => {
    net.sent = [
      { id: 'GONE2222', level: 'table-03', t: 30, at: 1, seen: 0 },
      { id: 'AAAA2222', level: 'table-03', t: 30, at: 1, seen: 0 },
    ];
    net.readChase.mockRejectedValueOnce(new Error('chase 404')).mockRejectedValueOnce(new Error('offline'));
    const c = make(null);
    await c.check();
    expect(net.sent.map((s) => s.id)).toEqual(['AAAA2222']);
    expect(c.news).toBeNull();
  });
});
