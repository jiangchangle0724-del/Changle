// Exercise the actual host module's button listeners and the real Room phase machine.
// Only browser surfaces (DOM, drawing, audio and transport) are replaced; no browser install is needed by npm test.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FrontInput } from '../ui/front';
import type { HomeModel } from '../ui/home';
import type { ResultsActions, ResultsModel } from '../ui/results';
import type { HostAction, PadCmd, RoomView } from '../net/protocol';
import type { Sim } from '../physics/world';
import type { Level } from '../physics/level';

const harness = vi.hoisted(() => {
  class Element extends EventTarget {
    hidden = false;
    textContent = '';
    set innerHTML(_html: string) { this.childNodes = []; }
    className = '';
    title = '';
    style = { setProperty(): void {} };
    getBoundingClientRect(): { bottom: number } { return { bottom: 58 }; }
    dataset = {};
    childNodes: Element[] = [];
    classList = { toggle(): void {}, add(): void {}, remove(): void {}, contains: (): boolean => false };
    disabled = false;
    width = 0;
    height = 0;
    append(...nodes: Element[]): void { this.childNodes.push(...nodes); }
    replaceChildren(...nodes: Element[]): void { this.childNodes = nodes; }
    remove(): void {}
    setAttribute(): void {}
    querySelector(): Element { return new Element(); }
    querySelectorAll(): Element[] { return []; }
    click(): void { this.dispatchEvent(new Event('click')); }
  }
  return {
    Element,
    elements: new Map<string, Element>(),
    send: (_action: HostAction): void => {},
    addPad: (_id: string): void => {},
    deferSim: false,
    pendingSims: [] as (() => void)[],
    /** 页面地址的 ?…（手机局的测试改它）。fest=none：不管今天是不是节日（12 月测试会撞上圣诞，节日关排到最前），测试结果都一样。 */
    search: '?level=table-01&fest=none',
    /** openRoom 收到的选项。 */
    opened: null as { hostPlays?: boolean } | null,
    bodyClasses: new Set<string>(),
    /** 最近一次打开的菜单（暂停那张纸）给了哪些键。 */
    pause: null as { lobby(): void; restart?(): void; watch?(): void; stopped(): boolean } | null,
    /** 大厅那块拿到的做法（开始、命令），结算页的几个键和它最近写的东西。 */
    front: null as unknown,
    keys: null as unknown,
    result: null as unknown,
    /** 画面里每个人戴着什么帽子。 */
    hats: [] as string[],
    /** 来追我：链接带来的影子（页面里那一份），和交上去的成绩。 */
    came: null as unknown,
    runs: [] as { id: string; t: number; name: string }[],
    /** 会玩了没有；手把手教的那一层开着没有。 */
    taught: true,
    coach: { open: false, frame() {}, pass() {}, close() {} },
    /** 声音：浏览器让不让响、关着没有；大屏上「点一下屏幕，打开声音」那一条现在写什么。 */
    sound: { blocked: false, muted: false, tell: () => {}, ask: null as string | null, go: null as ((a: string) => void) | null },
    /** 连上的时候这一局已经在玩了（主机页玩到一半重开）。 */
    midway: false,
    /** 房间里一个别人都没有；回到自己房间的时候（没有另开），那是手机局的房间。 */
    nobody: false,
    plays: false,
    twice: false,
    /** 页面切出去的时候要叫的。 */
    hides: [] as (() => void)[],
    /** 竖着拿的手机转过来：叫了几次。 */
    turned: 0,
    /** 结束这局以后去了哪儿。 */
    went: [] as string[],
    /** 叫陪练那一层：他在不在探头问、正放着没有；点「看我做一遍」、「我来」。 */
    lesson: null as { asks: string | null; open: boolean; slow: boolean; call(): void; skip(): void } | null,
  };
});
vi.mock('../physics/world', async (importOriginal) => {
  const real = await importOriginal<typeof import('../physics/world')>();
  return {
    ...real,
    createSim: async (...args: Parameters<typeof real.createSim>) => {
      const sim = await real.createSim(...args);
      if (harness.deferSim) await new Promise<void>((resolve) => harness.pendingSims.push(resolve));
      return sim;
    },
  };
});
vi.mock('../net/host-link', async () => {
  const { Room } = await import('../server/room');
  return {
    openRoom: async (_base: string, opts: { hostPlays?: boolean } = {}) => {
      harness.opened = opts;
      return 'ABCD';
    },
    HostLink: class {
      peers = new Map();
      forceRelay = false;
      socketOpen = true;
      room = new Room(Room.create('ABCD', 1000, { hostPlays: harness.opened ? !!harness.opened.hostPlays : harness.plays }), () => 1000);
      constructor(readonly code: string, private ev: { onRoom?(r: RoomView): void; onFatal?(key: string): void }) {
        this.room.connect({ role: 'host', seat: null });
        if (!harness.nobody) this.room.connect({ role: 'pad', seat: 'pad-00000001' }, '阿一');
        if (harness.midway) for (const type of ['START', 'PLAY'] as const) this.room.handle({ role: 'host', seat: null }, { t: 'act', action: { type } });
        this.room.flush();
        harness.send = action => this.act(action);
        harness.addPad = (id) => {
          this.room.connect({ role: 'pad', seat: id }, id);
          this.room.flush();
          this.ev.onRoom?.(this.room.view());
        };
        // 真的房间连上来的时候会说两遍（自己连上了、又有人动了），第二遍说的还是那时候的样子，回话排在它后面
        const first = this.room.view();
        queueMicrotask(() => this.ev.onRoom?.(first));
        if (harness.twice) queueMicrotask(() => this.ev.onRoom?.(first));
      }
      act(action: HostAction): void {
        this.room.handle({ role: 'host', seat: null }, { t: 'act', action });
        for (const out of this.room.flush().out) {
          if ('msg' in out && out.msg.t === 'room') {
            const r = out.msg.room;
            if (harness.twice) queueMicrotask(() => this.ev.onRoom?.(r));
            else this.ev.onRoom?.(r);
          }
          if ('close' in out && out.close === 'host') this.ev.onFatal?.(out.key);
        }
      }
      close(): void {}
      achv(): void {}
      menu(): void {}
      status(): void {}
    },
  };
});
vi.mock('./chase-net', () => ({
  arrived: () => harness.came,
  sentList: () => [],
  noteSent() {},
  sendRun: async (id: string, r: { t: number; name: string; look: unknown }) => {
    harness.runs.push({ id, t: r.t, name: r.name });
    return { rows: [{ name: r.name, look: r.look, t: r.t, at: 1, me: true }], of: 1, won: 0, rank: 1, best: r.t };
  },
}));
vi.mock('../ui/chase', () => ({ chaseChip: () => new harness.Element(), chaseClock: (t: number) => `${t}` }));
vi.mock('../ui/chase-sheets', () => ({ openChaseBoard() {}, openNamer() {} }));
vi.mock('../i18n', () => ({ applyStatic() {}, langButton() {}, onLang() {}, getLang: () => 'zh',
  tr: (zh: string) => zh, pickLang: (name: { zh: string } | undefined, fallback: string) => name?.zh ?? fallback }));
vi.mock('../audio/sfx', () => ({ sfx: { start() {}, onState: (f: () => void) => void (harness.sound.tell = f), refresh() {}, get blocked() { return harness.sound.blocked; }, get muted() { return harness.sound.muted; }, set muted(v: boolean) { harness.sound.muted = v; harness.sound.tell(); }, ready: false, countdown() {}, tick() {}, crowned() {}, setVoice() {}, handleEvents() {}, audio: () => null }, heardBy: () => true }));
vi.mock('../pad/look-preview', () => ({ drawLook() {} }));
// 界面的几块（3.0）：这里只测大厅的逻辑，画出来的样子归 phone-check / lobby-check
vi.mock('../ui/dom', () => ({ h: () => new harness.Element(), reducedMotion: () => true }));
vi.mock('../ui/glyphs', () => ({ star: () => new harness.Element() }));
vi.mock('../ui/pics', () => ({ setRich: (el: { textContent: string }, t: string) => (el.textContent = t) }));
vi.mock('../ui/today', () => ({ todayChip: () => new harness.Element() }));
// 陪练的那一份用到才下（真的要去读文件）：测试里先读好，一问就有，不然哪一步读完全看这台机器快慢
vi.mock('../guides', async (real) => {
  const m = await real<typeof import('../guides')>();
  const one = await m.loadGuide('table-02');
  return { ...m, loadGuide: async (id: string) => (id === 'table-02' ? one : m.loadGuide(id)) };
});
vi.mock('../ui/hud', async (real) => ({ alongOf: (await real<typeof import('../ui/hud')>()).alongOf, mountHud: () => ({ pause: new harness.Element(), emote: new harness.Element(), back: new harness.Element(), set() {} }), hudOf: () => ({ show: true }), fallen: () => false, hitCount: (el: { textContent: string }, n: number) => (el.textContent = String(n)) }));
// 示范也一样，先读好
vi.mock('../lessons', async (real) => {
  const m = await real<typeof import('../lessons')>();
  const one = await m.loadLesson('table-04');
  return { ...m, loadLesson: async (id: string) => (id === 'table-04' ? one : m.loadLesson(id)) };
});
vi.mock('../ui/lesson', () => ({
  COACH_COLOR: '#cfe3ff',
  mountLesson: (_el: unknown, o: { call(): void; skip(): void }) => {
    const l: NonNullable<typeof harness.lesson> = { asks: null, open: false, slow: false, ...o };
    harness.lesson = l;
    return { ask: (k: string | null) => void (l.asks = k), open: (slow: boolean) => void ([l.open, l.slow] = [true, slow]), frame() {}, close: () => void (l.open = false) };
  },
}));
vi.mock('../ui/thumb', () => ({ mountThumb: () => ({ set() {}, demo() {} }), handStates: () => [{ hold: false, can: false }, { hold: false, can: false }] }));
vi.mock('../ui/settings', () => ({ enterFullscreen: async () => {}, canFullscreen: () => false, isFullscreen: () => false }));
vi.mock('../ui/sound-ask', () => ({ mountSoundAsk: (_el: unknown, o: { go(a: string): void }) => ((harness.sound.go = o.go), { set: (a: string | null) => void (harness.sound.ask = a) }) }));
vi.mock('../ui/sheet', () => ({ sheetHost() {}, closeSheets() {}, guardBack() {}, onBack() {}, sheetOpen: () => false }));
vi.mock('../ui/front', () => ({ mountFront: (_el: unknown, o: unknown) => ((harness.front = o), { set() {}, scene: () => null, spin() {}, openBoard() {}, openInvite() {}, refresh() {}, remove() {} }) }));
vi.mock('../ui/results', () => ({ mountResults: (_el: unknown, o: unknown) => ((harness.keys = o), { set: (m: unknown) => (harness.result = m), scene: () => null }) }));
vi.mock('../ui/rotate', () => ({ mountRotation: () => ({ play: () => void harness.turned++, on: false, toggle() {} }) }));
vi.mock('../ui/party', () => ({ countChips: () => [] }));
vi.mock('../ui/coach', () => ({ taught: () => harness.taught, teachAgain() {}, wayIn: () => 1, openCoach: () => ((harness.coach.open = !harness.taught), harness.coach) }));
vi.mock('../ui/full-help', () => ({ needsFullHelp: () => false, openFullHelp() {} }));
vi.mock('../ui/invite', () => ({ qrSvg: () => '' }));
vi.mock('../ui/daily-board', () => ({ boardTitle: () => '', fetchBoard: async () => ({}) }));
vi.mock('../ui/pause', () => ({ openPause: (o: NonNullable<typeof harness.pause>) => ((harness.pause = o), { close() {}, redraw() {} }) }));
vi.mock('../emote-picker', () => ({ emotePicker: () => ({ isOpen: false, open() {}, close() {}, toggle() {} }) }));
vi.mock('../pad/controls', () => ({ bindControls: () => ({ aim: { x: 0, y: 0 }, grab: { l: false, r: false }, takeItem: () => false, takeSummon: () => false, reset() {} }) }));
vi.mock('../render/stage', () => ({ Stage: { create: async () => ({
  setLevel() {}, syncPlayers() {}, dropPlayer() {}, setPlayerStyle: (i: number, st: { look: { hat: string } }) => void (harness.hats[i] = st.look.hat), reset() {}, intro() {}, handleEvents() {}, updateCamera() {}, draw() {}, timeScale: 1, reduced: true,
}) } }));

type Host = { LEVELS: { id: string }[]; setSide(s: 'solo' | 'multi'): void; setTier(t: 0 | 1 | 2): void; pickLevel(i: number): void; setMode(m: 'climb' | 'race' | 'last' | 'gold' | 'team'): void; phase: string; level: { id: string }; sim: Sim; openMenu(): void; setKeyboard(): void; home(): HomeModel | null; phoneMode: boolean; localIndex: number; link: { room: { view(): RoomView } } };
let host: Host;
/** 大厅的「开始」、菜单上的命令、结算页的键：和点它们一样。 */
const front = (): FrontInput => harness.front as FrontInput;
const cmd = (c: PadCmd): void => front().cmd(c);
const keys = (): ResultsActions => harness.keys as ResultsActions;
const result = (): ResultsModel => harness.result as ResultsModel;
/** 大厅的大键现在写什么、按了做什么（真的 startOf，数是主机给的）。 */
async function key(): Promise<{ text: string; act: string | null }> {
  const { startOf } = await vi.importActual<typeof import('../ui/home')>('../ui/home');
  const m = host.home()!;
  return startOf(m.menu, { ...(m.busy ? { busy: true } : {}), tv: !host.phoneMode });
}
/** 照这个地址把主机页的模块从头跑一遍（电脑上：鼠标、大屏幕）。 */
async function boot(search: string): Promise<void> {
  vi.resetModules();
  harness.elements.clear();
  harness.bodyClasses.clear();
  harness.opened = null;
  harness.turned = 0;
  harness.went = [];
  harness.hides = [];
  Object.assign(harness.sound, { blocked: false, muted: false, tell: () => {}, ask: null, go: null });
  vi.stubGlobal('document', {
    getElementById(id: string) {
      if (!harness.elements.has(id)) harness.elements.set(id, new harness.Element());
      return harness.elements.get(id);
    },
    createElement: () => new harness.Element(),
    querySelector: () => new harness.Element(),
    addEventListener: (type: string, f: () => void) => void (type === 'visibilitychange' && harness.hides.push(f)),
    documentElement: { addEventListener: () => {} },
    body: {
      style: { setProperty() {} },
      dataset: {},
      classList: { toggle: (c: string, on: boolean) => (on ? harness.bodyClasses.add(c) : harness.bodyClasses.delete(c)), contains: (c: string) => harness.bodyClasses.has(c) },
    },
  });
  // 物理引擎走一步要看 window.performance 的钟（newSim 里的 loosen 会先走一步），没有它整个引擎就崩了
  vi.stubGlobal('window', { addEventListener() {}, performance });
  vi.stubGlobal('ResizeObserver', class { observe(): void {} });
  vi.stubGlobal('getComputedStyle', () => ({ gap: '8px' }));
  vi.stubGlobal('location', { origin: 'http://localhost', search, assign: (to: string) => void harness.went.push(to) });
  vi.stubGlobal('history', { state: null, replaceState() {}, pushState() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('screen', { width: 1920, height: 1080 });
  vi.stubGlobal('requestAnimationFrame', vi.fn());
  vi.stubGlobal('addEventListener', vi.fn());
  await import('./main');
  for (let i = 0; i < 12; i++) await Promise.resolve();
  host = (window as unknown as { hangOn: Host }).hangOn;
}
beforeEach(async () => {
  vi.useFakeTimers();
  await boot(harness.search);
});
afterEach(() => {
  host?.sim.destroy();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('真实开始按钮经过房间阶段机进入倒数，菜单里的回大厅返回 lobby', async () => {
  expect(host.phase).toBe('lobby');
  front().start();
  expect(host.phase).toBe('countdown');
  expect(harness.elements.get('countLevel')!.textContent).toMatch(/^简单 · 1\. /);
  host.openMenu();
  harness.pause!.lobby();
  await Promise.resolve();
  expect(host.phase).toBe('lobby');
});

it('老困难在中等大厅开局仍用 hard 手酸；原中等和 v2 的规则也不变', async () => {
  for (const [id, label, stamina] of [
    ['table-14', '中等', 'hard'], ['kitchen-29', '中等', 'hard'],
    ['van-07', '中等', 'medium'], ['kitchen-212', '困难', 'hard'],
  ] as const) {
    host.sim.destroy();
    await boot(`?side=solo&level=${id}&fest=none`);
    expect(host.level.id).toBe(id);
    front().start();
    expect(host.phase).toBe('countdown');
    expect(harness.elements.get('countLevel')!.textContent).toMatch(new RegExp(`^${label} · `));
    expect(host.sim.rules.stamina, id).toBe(stamina);
  }
});

// C4 found nextBtn went back to the lobby; it now starts the next level's countdown straight from results.
it('结算页点下一关直接开始第 2 关倒数', async () => {
  front().start();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(host.phase).toBe('results');
  keys().next();
  await Promise.resolve();
  expect(host.level.id).toBe('table-02');
  expect(host.phase).toBe('countdown');
});

it('结算页点再来一次直接重开同一关的倒数', async () => {
  front().start();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(host.phase).toBe('results');
  keys().again();
  await Promise.resolve();
  expect(host.level.id).toBe('table-01');
  expect(host.phase).toBe('countdown');
});

it('手机局（?phone=1）：开的是房主也玩的房间，房主排在手柄后面拿 0 号颜色，倒数时出触屏手柄', async () => {
  host.sim.destroy();
  await boot('?level=table-01&phone=1');
  expect(host.phoneMode).toBe(true);
  expect(harness.bodyClasses.has('phone')).toBe(true);
  expect(harness.opened).toEqual({ hostPlays: true });
  // 一部手机进来了：房间给它 1 号颜色（0 号留给房主），房主排最后、草莓粉
  expect(host.link.room.view().seats.map((s) => s.color)).toEqual([1]);
  expect(host.sim.players).toHaveLength(2);
  expect(host.localIndex).toBe(1);
  expect(host.sim.players[1]!.color).toBe('#F28CA6');
  front().start();
  expect(host.phase).toBe('countdown');
  expect(harness.elements.get('touch')!.hidden).toBe(false);
  harness.send({ type: 'PLAY' });
  expect(harness.elements.get('touch')!.hidden).toBe(false);
  harness.send({ type: 'FINISH' });
  expect(host.phase).toBe('results');
  expect(harness.elements.get('touch')!.hidden).toBe(true);
});

it('手机局：倒数那一下把竖着拿的手机转过来；玩到一半重开这一页，一进来就是在玩，也要转', async () => {
  host.sim.destroy();
  await boot('?level=table-01&phone=1');
  expect(harness.turned).toBe(0);
  front().start();
  expect(harness.turned).toBe(1);
  harness.send({ type: 'PLAY' });
  expect(harness.turned).toBe(1);
  harness.send({ type: 'FINISH' });
  keys().again();
  expect(harness.turned).toBe(2);
  // 重开：房间那边已经在玩了
  host.sim.destroy();
  harness.midway = true;
  await boot('?level=table-01&phone=1');
  harness.midway = false;
  expect(host.phase).toBe('playing');
  expect(harness.turned).toBe(1);
});

it('联机桌：主人在自己手机上「大家一起回桌上」，大屏结束这局、回桌子的大屏页；不是桌子开的房不理', async () => {
  cmd({ do: 'table' });
  await vi.advanceTimersByTimeAsync(1000);
  expect(harness.went).toEqual([]);
  host.sim.destroy();
  await boot('?level=table-01&phone=0&room=ABCD&table=T1&fest=none');
  front().start();
  harness.send({ type: 'PLAY' });
  expect(host.phase).toBe('playing');
  cmd({ do: 'table' });
  expect(host.link.room.view().phase).toBe('ended');
  await vi.advanceTimersByTimeAsync(1000);
  expect(harness.went).toEqual(['/tv/T1']);
});

it('大屏的声音：浏览器不让响就在屏幕上说、菜单里也写着；响了就收；手机上关得掉、开得了；手机局不说', async () => {
  expect(harness.sound.ask).toBe(null);
  expect(host.home()!.menu.sound).toBe('on');
  harness.sound.blocked = true;
  harness.sound.tell();
  expect(harness.sound.ask).toBe('sound');
  expect(host.home()!.menu.sound).toBe('tap');
  harness.sound.blocked = false;
  harness.sound.tell();
  expect(harness.sound.ask).toBe(null);
  cmd({ do: 'sound', on: false });
  expect(harness.sound.ask).toBe('off');
  expect(host.home()!.menu.sound).toBe('off');
  cmd({ do: 'sound', on: true });
  expect(host.home()!.menu.sound).toBe('on');
  cmd({ do: 'sound', on: false });
  harness.sound.go!('off');
  expect(harness.sound.muted).toBe(false);
  host.sim.destroy();
  await boot('?level=table-01&phone=1');
  harness.sound.blocked = true;
  harness.sound.tell();
  expect(harness.sound.ask).toBe(null);
  expect(host.home()!.menu.sound).toBeUndefined();
  cmd({ do: 'sound', on: false });
  expect(harness.sound.muted).toBe(false);
});

it('电脑上打开不是手机局', () => {
  expect(host.phoneMode).toBe(false);
  expect(harness.bodyClasses.has('phone')).toBe(false);
  expect(harness.opened).toEqual({ hostPlays: false });
  expect(host.localIndex).toBe(-1);
});

it('大厅人数变化立即过滤 v2 关；移走不匹配的已选关，空池禁用开始', async () => {
  const { LEVELS, MULTI_LEVELS } = await import('../levels');
  const saved = MULTI_LEVELS.splice(0);
  const make = (id: string, players: [number, number]): Level => ({ ...LEVELS[0]!, id, v2: true, tier: 2, players });
  try {
    MULTI_LEVELS.push(make('v2-two', [2, 2]), make('v2-three-four', [3, 4]), make('v2-four', [4, 4]));
    host.setSide('multi');
    host.setTier(2);
    expect(host.LEVELS).toEqual([]);
    expect((await key()).act).not.toBe('start');
    expect(host.home()!.menu.canStart).toBe(false);
    expect(host.home()!.menu.level.name.zh).toBe('这个人数暂无可玩的关卡');
    harness.addPad('pad-00000002');
    expect(host.LEVELS.map((l) => l.id)).toEqual(['v2-two']);
    expect(host.level.id).toBe('v2-two');
    for (let i = 0; i < 12; i++) await Promise.resolve();
    expect((await key()).act).toBe('start');
    host.setKeyboard();
    expect(host.LEVELS.map((l) => l.id)).toEqual(['v2-three-four']);
    harness.addPad('pad-00000003');
    expect(host.LEVELS.map((l) => l.id)).toEqual(['v2-three-four', 'v2-four']);
    host.pickLevel(1);
    expect(host.level.id).toBe('v2-four');
    host.setKeyboard();
    expect(host.LEVELS.map((l) => l.id)).toEqual(['v2-three-four']);
    expect(host.level.id).toBe('v2-three-four');
    harness.send({ type: 'KICK', seat: 'pad-00000003' });
    expect(host.LEVELS.map((l) => l.id)).toEqual(['v2-two']);
    expect(host.level.id).toBe('v2-two');
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(host.sim.level.id).toBe('v2-two');
    expect(host.sim.players).toHaveLength(2);
  } finally {
    MULTI_LEVELS.splice(0, MULTI_LEVELS.length, ...saved);
  }
});

// A7：开局前选玩法。比谁先、坐不住至少 2 个人；坐不住用场地；比谁先分两队时局面带着队。
it('坐不住：关卡换成场地，一个人开不了，键盘加入凑够两个就能开', async () => {
  host.sim.destroy();
  await boot('?mode=last');
  expect(host.level.id).toBe('arena-01');
  expect(host.sim.rules.mode).toBe('last');
  expect(await key()).toMatchObject({ text: '还差 1 个人', act: 'invite' });
  host.setKeyboard();
  for (let i = 0; i < 5; i++) await Promise.resolve();
  expect(host.sim.players).toHaveLength(2);
  expect((await key()).act).toBe('start');
  front().start();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(host.phase).toBe('results');
  expect(result().r.mode).toBe('last');
  expect(result().hasNext).toBe(true);
});

it('比谁先分两队：局面带着队，结算页的标题按比谁先写', async () => {
  host.sim.destroy();
  await boot('?mode=race&teams=1');
  host.setKeyboard();
  for (let i = 0; i < 5; i++) await Promise.resolve();
  expect(host.sim.rules).toMatchObject({ mode: 'race', teams: [0, 1] });
  front().start();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  const { resultsTitle } = await import('../results');
  expect(resultsTitle(result().r, (i) => result().people[i]!.name)).toBe('没人到终点');
  expect(result().people).toHaveLength(2);
});

it('节日档切回简单后恢复普通关，换玩法不残留，单人多人都能选', async () => {
  // 有节日这一档才有 holiday（map.ts 照它出「节日」那个键）
  const holiday = () => host.home()!.menu.holiday;
  expect(holiday()).toBe(false);
  cmd({ do: 'holiday' });
  expect(holiday()).toBe(true);
  expect(host.LEVELS.map((l) => l.id)).toEqual(['fest-xmas', 'fest-cny', 'fest-halloween', 'fest-midautumn']);
  expect(host.level.id).toBe('fest-xmas');
  cmd({ do: 'tier', tier: 0 });
  expect(host.level.id).toBe('table-01');
  cmd({ do: 'holiday' });
  host.setSide('multi');
  expect(host.LEVELS).toHaveLength(4);
  for (const mode of ['race', 'last', 'gold', 'team'] as const) {
    host.setMode(mode);
    expect(holiday()).toBe(false);
    expect(host.LEVELS.some((l) => l.id === 'fest-xmas')).toBe(false);
  }
  host.setMode('climb');
  expect(holiday()).toBe(false);
  expect(host.LEVELS.some((l) => l.id === 'fest-xmas')).toBe(false);
});

it('节日档下一关仍是节日，第四关结算后没有跨到中等的下一关', async () => {
  cmd({ do: 'holiday' });
  for (let i = 0; i < 12; i++) await Promise.resolve();
  front().start();
  expect(harness.elements.get('countLevel')!.textContent).toMatch(/^节日 · 🎄 /);
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(result().hasNext).toBe(true);
  keys().next();
  expect(host.level.id).toBe('fest-cny');
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  keys().next();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  keys().next();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(host.level.id).toBe('fest-midautumn');
  expect(result().hasNext).toBe(false);
});

it('人数 3→2→3、旧建局尚未返回时不能抢先开始；等待后跑的是三人关', async () => {
  const { LEVELS, MULTI_LEVELS } = await import('../levels');
  const saved = MULTI_LEVELS.splice(0);
  const make = (id: string, players: [number, number]): Level => ({ ...LEVELS[0]!, id, v2: true, tier: 2, players });
  try {
    MULTI_LEVELS.push(make('v2-two', [2, 2]), make('v2-three', [3, 3]));
    harness.addPad('pad-00000002');
    harness.addPad('pad-00000003');
    host.setSide('multi');
    host.setTier(2);
    for (let i = 0; i < 12; i++) await Promise.resolve();
    expect(host.sim.level.id).toBe('v2-three');
    expect(host.sim.layoutFor).toBe(3);
    harness.deferSim = true;
    harness.send({ type: 'KICK', seat: 'pad-00000003' });
    for (let i = 0; i < 6; i++) await Promise.resolve();
    expect(harness.pendingSims).toHaveLength(1);
    harness.addPad('pad-00000003');
    expect(host.level.id).toBe('v2-three');
    expect((await key()).act).toBeNull();
    front().start();
    expect(host.phase).toBe('lobby');
    harness.deferSim = false;
    harness.pendingSims.splice(0).forEach((resolve) => resolve());
    for (let i = 0; i < 20; i++) await Promise.resolve();
    expect(host.sim.level.id).toBe('v2-three');
    expect(host.sim.layoutFor).toBe(3);
    expect(host.sim.players).toHaveLength(3);
    expect((await key()).act).toBe('start');
    front().start();
    expect(host.phase).toBe('countdown');
  } finally {
    harness.deferSim = false;
    harness.pendingSims.splice(0).forEach((resolve) => resolve());
    for (let i = 0; i < 20; i++) await Promise.resolve();
    MULTI_LEVELS.splice(0, MULTI_LEVELS.length, ...saved);
  }
});

// ---------------------------------------------------------------- 派对夜（12-23）

const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
/** 让主循环走一小会儿（一帧 50 毫秒）。 */
async function frames(n: number): Promise<void> {
  const raf = requestAnimationFrame as unknown as { mock: { calls: [(t: number) => void][] } };
  for (let i = 0; i < n; i++) {
    vi.advanceTimersByTime(50);
    raf.mock.calls.at(-1)![0](performance.now());
    await Promise.resolve();
  }
}
/** 开打这一局，照种类弄出个结果：第 1 个人（这台设备上用键盘的）总是最好。 */
async function playRound(): Promise<string> {
  await settle();
  harness.send({ type: 'PLAY' });
  const kind = host.sim.rules.mode;
  await frames(3);
  const s = host.sim as unknown as { time: number; rain: { caught: number[]; left: number }; gold: { holdT: number[] }; teleport(i: number, x: number, y: number): void; level: Level; won: boolean };
  if (kind === 'rain') Object.assign(s.rain, { caught: [2, 5], left: 0.01 });
  else if (kind === 'gold') Object.assign(s.gold, { holdT: [3, 6] });
  else if (kind === 'last') s.teleport(0, 640, 1200);
  else {
    // 往前挪一截，另一个不动
    const cp = s.level.checkpoints![0]!;
    s.teleport(1, cp.x, cp.y);
  }
  if (kind !== 'rain' && kind !== 'last') s.time = 179.9;
  await frames(8);
  expect(s.won, kind).toBe(true);
  // 庆祝 2.6 秒才出记分板，再等它爬一会儿
  await frames(80);
  expect(host.phase, kind).toBe('results');
  return kind;
}
const night = () => result().party!;
const total = (i: number): number => night().rows[i]!.got.reduce<number>((a, b) => a + (b ?? 0), 0);

it('派对夜：一个人开不了；两个人打满五局，每局记分，领先的在画面里戴皇冠，最后有冠军；再来一晚从头记', async () => {
  host.sim.destroy();
  await boot('?render=0&fest=none');
  cmd({ do: 'party', on: true });
  await settle();
  expect(host.home()!.menu.party).toMatchObject({ on: true, at: 0 });
  expect(await key()).toMatchObject({ text: '还差 1 个人', act: 'invite' });
  host.setKeyboard();
  await settle();
  expect(await key()).toMatchObject({ text: '开始派对', act: 'start' });
  expect(host.home()!.menu.party!.rows.map((r) => r.key)).toEqual(['pad-00000001', 'local']);
  front().start();
  expect(harness.elements.get('countLevel')!.textContent).toBe('第 1 局 · 接红包');
  const kinds = [await playRound()];
  expect(night()).toMatchObject({ on: true, at: 1 });
  expect(night().rows.map((r) => r.got)).toEqual([[1], [2]]);
  expect(result().hasNext).toBe(true);
  expect(harness.hats[1], '第一局还没人领先').not.toBe('crown');
  for (let n = 2; n <= 5; n++) {
    // 老页面上那个键写的是「再来一局」：在派对夜里也是接着打，不会把刚打完的再打一遍
    cmd({ do: n % 2 ? 'again' : 'next' });
    expect(host.phase).toBe('countdown');
    expect(harness.elements.get('countLevel')!.textContent).toMatch(n === 5 ? /^压轴局 · 比谁先$/ : new RegExp(`^第 ${n} 局 · `));
    kinds.push(await playRound());
    expect(harness.hats[1], '领先的戴着皇冠').toBe('crown');
    expect(night().at).toBe(n);
  }
  expect(kinds[0]).toBe('rain');
  expect(kinds[2]).toBe('climb');
  expect(kinds[4]).toBe('race');
  expect([...kinds].sort()).toEqual(['climb', 'gold', 'last', 'race', 'rain']);
  // 四局各 2 比 1，一起闯关时间到了没到顶各 1 分，压轴翻倍 4 比 2
  expect([total(0), total(1)]).toEqual([1 + 1 + 1 + 1 + 2, 2 + 2 + 1 + 2 + 4]);
  expect(result().hasNext).toBe(false);
  expect(night().rows[1]!.award, '冠军有皇冠').toBeUndefined();
  expect(night().rows[0]!.award).toBeDefined();
  expect(night().gift, '打完一晚送一次扭蛋').toBe(6);
  await frames(30);
  keys().again();
  expect(host.phase).toBe('countdown');
  expect(harness.elements.get('countLevel')!.textContent).toBe('第 1 局 · 接红包');
  harness.send({ type: 'LOBBY' });
  await settle();
  expect(host.home()!.menu.party).toMatchObject({ on: true, at: 0 });
  expect(host.home()!.menu.party!.rows.map((r) => r.got)).toEqual([[], []]);
});

it('派对夜打到一半回大厅：接着打；去玩了别的也留着；按「不打了」才不要', async () => {
  host.sim.destroy();
  await boot('?render=0&fest=none&level=table-03');
  host.setKeyboard();
  await settle();
  const was = host.home()!.menu;
  cmd({ do: 'party', on: true });
  await settle();
  front().start();
  await playRound();
  // 分还在往上爬：太早按的「下一局」不算
  harness.send({ type: 'LOBBY' });
  await settle();
  expect(host.home()!.menu.party).toMatchObject({ on: true, at: 1 });
  expect(await key()).toMatchObject({ text: '接着打', act: 'start' });
  // 地图里看到的还是平常那一串关
  expect(host.home()!.menu).toMatchObject({ mode: was.mode, side: 'multi' });
  expect(host.home()!.menu.list!.length).toBeGreaterThan(1);
  const pick = host.home()!.menu.list![1]!.id;
  cmd({ do: 'pick', id: pick });
  await settle();
  expect(host.level.id).toBe(pick);
  expect(host.sim.rules.mode).toBe('climb');
  expect(host.home()!.menu.party).toMatchObject({ on: false, at: 1 });
  front().start();
  expect(harness.elements.get('countLevel')!.textContent).toMatch(/^简单 · /);
  harness.send({ type: 'LOBBY' });
  await settle();
  cmd({ do: 'party', on: true });
  await settle();
  expect(host.home()!.menu.party).toMatchObject({ on: true, at: 1 });
  expect(host.home()!.menu.party!.rows.map((r) => r.got)).toEqual([[1], [2]]);
  front().start();
  expect(harness.elements.get('countLevel')!.textContent).toMatch(/^第 2 局 · /);
  harness.send({ type: 'LOBBY' });
  await settle();
  cmd({ do: 'party', on: false });
  await settle();
  expect(host.home()!.menu.party).toEqual({ on: false, at: 0, rounds: [], rows: [] });
  expect(host.level.id).toBe(pick);
});

it('派对夜记分板刚出来就按「下一局」不算；半路来的人从最低的分起步，走了的留着账', async () => {
  host.sim.destroy();
  await boot('?render=0&fest=none');
  host.setKeyboard();
  await settle();
  cmd({ do: 'party', on: true });
  await settle();
  front().start();
  await settle();
  harness.send({ type: 'PLAY' });
  await frames(3);
  Object.assign((host.sim as unknown as { rain: object }).rain, { caught: [1, 4], left: 0.01 });
  for (let i = 0; i < 80 && host.phase !== 'results'; i++) await frames(1);
  expect(host.phase).toBe('results');
  cmd({ do: 'next' });
  expect(host.phase, '还在往上爬').toBe('results');
  harness.addPad('pad-00000002');
  await frames(30);
  const late = result().party!.rows.find((r) => r.key === 'pad-00000002')!;
  expect(late).toMatchObject({ head: 1, got: [null] });
  harness.send({ type: 'KICK', seat: 'pad-00000001' });
  await frames(2);
  expect(result().party!.rows.find((r) => r.key === 'pad-00000001')).toMatchObject({ off: true, got: [1] });
  cmd({ do: 'next' });
  expect(host.phase).toBe('countdown');
});

// ---------------------------------------------------------------- 玩到一半有人来、有人走（12-24）

type Body = { body: { x: number }; dead: boolean; out: boolean; deaths: number };
const bodies = (): Body[] => (host.sim as unknown as { players: Body[] }).players;
const tp = (i: number, x: number, y: number): void => (host.sim as unknown as { teleport(i: number, x: number, y: number): void }).teleport(i, x, y);
const order = (): string[] => (host as unknown as { seatOrder: string[] }).seatOrder;
/** 名单上这个人现在站在哪儿（取整，刚放下的时候会挪一两像素）。 */
const xOf = (key: string): number => Math.round(bodies()[order().indexOf(key)]!.body.x / 10) * 10;

it('玩到一半有人进来：谁都还是自己那个身体，新来的从起点开始；有人走了也一样', async () => {
  host.sim.destroy();
  await boot('?render=0&fest=none&level=table-01');
  harness.addPad('pad-00000002');
  host.setKeyboard();
  await settle();
  front().start();
  await settle();
  harness.send({ type: 'PLAY' });
  await frames(2);
  expect(order()).toEqual(['pad-00000001', 'pad-00000002', 'local']);
  tp(0, 500, 500);
  tp(1, 700, 500);
  tp(2, 900, 500);
  bodies().forEach((p, i) => (p.deaths = i + 1));
  await frames(1);
  // 手机局里房主排在最后：以前新来的一个人就把他挤到新身体里，一下子回到起点
  harness.addPad('pad-00000003');
  await frames(1);
  expect(host.localIndex).toBe(2);
  expect([xOf('pad-00000001'), xOf('pad-00000002'), xOf('local')]).toEqual([500, 700, 900]);
  expect(xOf('pad-00000003')).toBeLessThan(300);
  // 头一个走了：后面的人不换身体，摔了几次也还是自己的
  harness.send({ type: 'KICK', seat: 'pad-00000001' });
  await frames(1);
  expect(order()).toEqual(['pad-00000002', 'local', 'pad-00000003']);
  expect(host.localIndex).toBe(1);
  expect([xOf('pad-00000002'), xOf('local')]).toEqual([700, 900]);
  expect(bodies().map((p) => p.deaths)).toEqual([2, 3, 0]);
  // 结算的时候走的先留着：名次说的是刚打完的那一局；下一局照座位重新排，关卡也按剩下的人数摆
  harness.send({ type: 'FINISH' });
  harness.send({ type: 'KICK', seat: 'pad-00000002' });
  await frames(1);
  expect(result().r.deaths).toEqual([2, 3, 0]);
  expect(order()).toHaveLength(3);
  keys().again();
  await settle();
  expect(order()).toEqual(['pad-00000003', 'local']);
  expect(host.sim).toMatchObject({ layoutFor: 2 });
  expect(bodies()).toHaveLength(2);
});

it('抢元宝打到一半有人来、有人走：赢了几局还是自己的', async () => {
  host.sim.destroy();
  await boot('?render=0&fest=none&side=multi&mode=gold');
  harness.addPad('pad-00000002');
  host.setKeyboard();
  await settle();
  front().start();
  await settle();
  harness.send({ type: 'PLAY' });
  await frames(2);
  const gold = (): { holdT: number[]; holder: number } => (host.sim as unknown as { gold: { holdT: number[]; holder: number } }).gold;
  const win = async (key: string): Promise<void> => {
    // 这一步走完他正好抱满
    const s = host.sim as unknown as { step(dt: number): void; end(who: number[]): void };
    const step = s.step.bind(s);
    s.step = (dt) => {
      s.step = step;
      step(dt);
      s.end([order().indexOf(key)]);
    };
    // 过两秒换一张场地，接着下一局
    await frames(2);
    await vi.advanceTimersByTimeAsync(2500);
    await settle();
    await frames(2);
  };
  const wins = (): Record<string, number> => {
    const g = (host as unknown as { goldWins: number[] }).goldWins;
    return Object.fromEntries(order().map((k, i) => [k, g[i] ?? 0]));
  };
  await win('local');
  await win('local');
  await win('pad-00000002');
  expect(gold().holdT).toHaveLength(3);
  expect(wins()).toEqual({ 'pad-00000001': 0, 'pad-00000002': 1, local: 2 });
  harness.addPad('pad-00000003');
  await win('local');
  expect(wins()).toEqual({ 'pad-00000001': 0, 'pad-00000002': 1, local: 3, 'pad-00000003': 0 });
  harness.send({ type: 'KICK', seat: 'pad-00000001' });
  await frames(1);
  expect(wins()).toEqual({ 'pad-00000002': 1, local: 3, 'pad-00000003': 0 });
});

it('派对夜接红包接到一半有人来、有人走：接到几个还是自己的，分也对得上人', async () => {
  host.sim.destroy();
  await boot('?render=0&fest=none');
  harness.addPad('pad-00000002');
  host.setKeyboard();
  await settle();
  cmd({ do: 'party', on: true });
  await settle();
  front().start();
  await settle();
  harness.send({ type: 'PLAY' });
  await frames(3);
  const rain = (): { caught: number[]; left: number } => (host.sim as unknown as { rain: { caught: number[]; left: number } }).rain;
  rain().caught = [1, 4, 9];
  harness.addPad('pad-00000003');
  await frames(2);
  harness.send({ type: 'KICK', seat: 'pad-00000001' });
  await frames(2);
  expect(order()).toEqual(['pad-00000002', 'local', 'pad-00000003']);
  rain().left = 0.01;
  for (let i = 0; i < 80 && host.phase !== 'results'; i++) await frames(1);
  const got = Object.fromEntries(result().party!.rows.map((r) => [r.key, r.got[0]]));
  expect(got).toMatchObject({ local: 3, 'pad-00000002': 2, 'pad-00000003': 1 });
});

it('坐不住打到一半才来的人：这一局先看着，没有白捡一个「撑到最后」', async () => {
  host.sim.destroy();
  await boot('?render=0&fest=none&side=multi&mode=last');
  host.setKeyboard();
  await settle();
  front().start();
  await settle();
  harness.send({ type: 'PLAY' });
  (host.sim as unknown as { time: number }).time = 5;
  await frames(2);
  harness.addPad('pad-00000002');
  await frames(2);
  expect(order()).toEqual(['pad-00000001', 'local', 'pad-00000002']);
  expect(bodies()[2]).toMatchObject({ dead: true, out: true, deaths: 0 });
  expect((host.sim as unknown as { won: boolean }).won).toBe(false);
  tp(0, 640, 1300);
  await frames(6);
  expect(host.sim).toMatchObject({ won: true, winners: [1] });
});

it('来追我：开到他发来的那一关，影子跟着一起出发；到顶交一份成绩；来了别人、去了下一关就不追', async () => {
  const { LEVELS } = await import('../levels');
  const { stamp } = await import('./shadow');
  const at = LEVELS.findIndex((l) => l.id === 'van-07');
  const l = LEVELS[at]!;
  // 两秒的影子，站着没动
  const frames2 = btoa('\0'.repeat(25 * 9));
  harness.came = { id: 'ABCD2345', at: 1, level: l.id, v: stamp(l), t: 2, cp: [], d: frames2, name: '小明', look: {}, lang: 'zh', rows: [], of: 0, won: 0 };
  harness.runs = [];
  try {
    host.sim.destroy();
    await boot('?render=0&fest=none&phone=1&mode=race&side=multi&daily=1');
    const ghost = (): { name: string; rival?: boolean } | null => (host as unknown as { stage: { ghost: { name: string; rival?: boolean } | null } }).stage.ghost;
    const chase = () => host.home()?.menu.chase;
    // 链接带来的关说了算，地址上别的（玩法、每日一关）不管；这时候房间里还有一部手机，两个人就不追
    expect(host.level.id === l.id || host.home()!.menu.side === 'multi').toBe(true);
    expect(chase()).toBeUndefined();
    harness.send({ type: 'KICK', seat: 'pad-00000001' });
    await settle();
    expect(host.level.id).toBe(l.id);
    expect(chase()).toMatchObject({ name: '小明', t: 2, of: 0 });
    expect((await key()).text).toBe('开始追');
    front().start();
    await settle();
    harness.send({ type: 'PLAY' });
    await frames(4);
    expect(ghost()).toMatchObject({ name: '小明', rival: true });
    (host.sim as unknown as { time: number }).time = 3.5;
    const g = host.sim.level.goal;
    tp(0, g.x + g.w / 2, g.y + g.h / 2);
    for (let i = 0; i < 40 && !(host.sim as unknown as { won: boolean }).won; i++) await frames(1);
    await settle();
    expect(harness.runs).toHaveLength(1);
    expect(harness.runs[0]).toMatchObject({ id: 'ABCD2345' });
    expect(harness.runs[0]!.t).toBeGreaterThan(3.4);
    expect(harness.runs[0]!.name).not.toBe('房主');
    harness.send({ type: 'FINISH' });
    await settle();
    expect(result().chase).toMatchObject({ name: '小明', of: 1, run: { state: 'done', rank: 1 } });
    expect(result().canChase).toBe(true);
    keys().next();
    await settle();
    expect(host.level.id).not.toBe(l.id);
    expect(host.home()).toBeNull();
    await frames(2);
    expect(ghost()?.rival).toBeUndefined();
  } finally {
    harness.came = null;
  }
});

it('来追我：链接过期、那一关已经没有了，就是平常的大厅', async () => {
  for (const came of ['gone', { id: 'ABCD2345', level: 'table-999', t: 2, d: 'AAAA' }]) {
    harness.came = came;
    host.sim.destroy();
    await boot('?render=0&fest=none&phone=1');
    harness.send({ type: 'KICK', seat: 'pad-00000001' });
    await settle();
    expect(host.home()?.menu.chase).toBeUndefined();
    expect(host.level.id).toBe('table-01');
  }
  harness.came = null;
});

it('来追我：第一次玩的人先学，他的影子在起点旁边等着；学会了回到起点、停一下，再一起出发', async () => {
  const { LEVELS } = await import('../levels');
  const { stamp } = await import('./shadow');
  const l = LEVELS.find((x) => x.id === 'table-03')!;
  harness.came = { id: 'ABCD2345', at: 1, level: l.id, v: stamp(l), t: 2, cp: [], d: btoa('\0'.repeat(25 * 9)), name: '小明', look: {}, lang: 'zh', rows: [], of: 0, won: 0 };
  harness.taught = false;
  harness.runs = [];
  try {
    host.sim.destroy();
    await boot('?render=0&fest=none&phone=1');
    harness.send({ type: 'KICK', seat: 'pad-00000001' });
    await settle();
    const ghost = (): { rival?: boolean; stand?: boolean } | null => (host as unknown as { stage: { ghost: { rival?: boolean; stand?: boolean } | null } }).stage.ghost;
    const time = (): number => (host.sim as unknown as { time: number }).time;
    front().start();
    await settle();
    harness.send({ type: 'PLAY' });
    await frames(60);
    expect(harness.coach.open).toBe(true);
    expect(time()).toBeGreaterThan(2.5);
    expect(ghost()).toMatchObject({ rival: true, stand: true });
    const learning = host.sim;
    harness.taught = true;
    harness.coach.open = false;
    await frames(1);
    await settle();
    expect(host.sim).not.toBe(learning);
    await frames(10);
    // 停一下：钟还没走，影子已经站到起跑线上
    expect(time()).toBe(0);
    expect(ghost()).toMatchObject({ rival: true });
    expect(ghost()?.stand).toBeUndefined();
    await frames(30);
    expect(time()).toBeGreaterThan(0.3);
    expect(time()).toBeLessThan(1.2);
  } finally {
    harness.came = null;
    harness.taught = true;
    harness.coach.open = false;
  }
});

/** 一个假的今天的榜：存着这几个人，交上来的排进去；和服务器一样回。posts 是交上去的。 */
function fakeBoard(names: [string, number][]): { posts: Record<string, unknown>[] } {
  const posts: Record<string, unknown>[] = [];
  const list: Record<string, unknown>[] = names.map(([n, t]) => ({ names: [n], players: 1, seconds: t, falls: 0, at: t * 1000 }));
  const board = () => {
    list.sort((a, b) => (a.seconds as number) - (b.seconds as number));
    const at = list.findIndex((e) => e.me);
    return { rank: at < 0 ? null : at + 1, best: at < 0 ? undefined : list[at]!.seconds };
  };
  vi.stubGlobal('fetch', async (url: URL, init?: { method?: string; body?: string }) => {
    if (!String(url).includes('/hang-on/api/daily')) return new Response(null, { status: 404 });
    if (init?.method === 'POST') {
      const b = JSON.parse(init.body!) as Record<string, unknown>;
      posts.push(b);
      const old = list.findIndex((e) => e.me);
      if (old >= 0) list.splice(old, 1);
      list.push({ names: b.names, players: 1, seconds: b.seconds, falls: b.falls, at: 77, look: b.look, me: true });
      const { rank, best } = board();
      return Response.json({ side: 'solo', rank, of: list.length, best: true, solo: list, fastest: best });
    }
    const { rank, best } = board();
    return Response.json({ day: '', level: '', solo: list, multi: [], count: { solo: list.length, multi: 0 }, mine: { solo: rank, multi: null }, ...(best ? { best } : {}) });
  });
  return { posts };
}
type Ghost = { name: string; rival?: boolean; stand?: boolean } | null;
const ghostNow = (): Ghost => (host as unknown as { stage: { ghost: Ghost } }).stage.ghost;
/** 等榜问回来（假的钟走一秒，联网的那几步是真的异步）。 */
async function asked(): Promise<void> {
  await vi.advanceTimersByTimeAsync(1600);
  await settle();
}
/** 一个人的手机局；日子定在 12 月 28 日（那天是碗沿小缝，没有照钟走的机关）。 */
async function alone(search = ''): Promise<void> {
  host.sim.destroy();
  vi.setSystemTime(Date.UTC(2026, 11, 28, 20));
  await boot(`?render=0&fest=none&phone=1${search}`);
  harness.send({ type: 'KICK', seat: 'pad-00000001' });
  await settle();
  await asked();
}

it('每日一关：大厅里一条说第一名还空着，点了由陪练带路；到顶就是第一名、戴上皇冠；「别的关」回到原来那一关', async () => {
  const { posts } = fakeBoard([]);
  await alone('&level=van-07&side=solo&tier=1');
  expect(host.level.id).toBe('van-07');
  expect(host.home()).toMatchObject({ strip: { kind: 'empty' } });
  // 头一回打开随便给的一身（可能正好就戴着皇冠）
  const own = harness.hats[0];
  cmd({ do: 'daily' });
  await settle();
  await asked();
  expect(host.level.id).toBe('table-02');
  expect(host.home()!.strip).toBeUndefined();
  expect(host.home()!.menu.daily).toMatchObject({ on: true, lead: null, today: { top: null, of: 0 } });
  expect((await key()).text).toBe('开始');
  await frames(2);
  expect(ghostNow()).toMatchObject({ name: '陪练', stand: true, rival: true });
  front().start();
  await settle();
  harness.send({ type: 'PLAY' });
  await frames(20);
  expect(ghostNow()).toMatchObject({ name: '陪练', rival: true });
  expect(harness.hats[0]).not.toBe('crown');
  const g = host.sim.level.goal;
  tp(0, g.x + g.w / 2, g.y + g.h / 2);
  for (let i = 0; i < 40 && !(host.sim as unknown as { won: boolean }).won; i++) await frames(1);
  await asked();
  expect(posts).toHaveLength(1);
  expect(posts[0]).toMatchObject({ day: '2026-12-28', level: 'table-02', players: 1, climb: { v: expect.any(String) } });
  expect(posts[0]!.names).not.toContain('房主');
  expect(harness.hats[0]).toBe('crown');
  harness.send({ type: 'FINISH' });
  await settle();
  expect(result().today).toMatchObject({ of: 1, top: { me: true }, run: { state: 'done', rank: 1, had: 'none' } });
  expect(result()).toMatchObject({ hasNext: false, board: true, canChase: true });
  keys().lobby();
  await settle();
  expect(host.home()!.menu.daily!.today).toMatchObject({ top: { me: true, rank: 1 } });
  // 自己就是第一名：没有要追的，也不用陪练
  await frames(2);
  expect(ghostNow()).toBeNull();
  cmd({ do: 'daily', on: false });
  await settle();
  expect(host.level.id).toBe('van-07');
  expect(host.home()).toMatchObject({ strip: { kind: 'mine' }, menu: { tier: 1, side: 'solo' } });
  expect(harness.hats[0]).toBe(own);
});

it('每日一关：有第一名就追他，他戴着皇冠；来了第二个人就是平常的每日一关，走了接着追', async () => {
  const { posts } = fakeBoard([['阿花', 1], ['小明', 300]]);
  await alone('&daily=1');
  expect(host.home()!.menu.daily).toMatchObject({ on: true, today: { top: { name: '阿花', t: 1 }, of: 2 }, lead: { name: '阿花' } });
  expect((await key()).text).toBe('开始追');
  await frames(2);
  expect(ghostNow()).toMatchObject({ name: '阿花', stand: true, look: { hat: 'crown' } });
  harness.addPad('pad-00000002');
  await settle();
  await frames(2);
  expect(host.home()!.menu.daily!.today).toBeUndefined();
  expect(ghostNow()).toBeNull();
  harness.send({ type: 'KICK', seat: 'pad-00000002' });
  await settle();
  await frames(2);
  expect(ghostNow()).toMatchObject({ name: '阿花' });
  front().start();
  await settle();
  harness.send({ type: 'PLAY' });
  await frames(40);
  const g = host.sim.level.goal;
  tp(0, g.x + g.w / 2, g.y + g.h / 2);
  for (let i = 0; i < 40 && !(host.sim as unknown as { won: boolean }).won; i++) await frames(1);
  await asked();
  // 比他慢：影子不用传，皇冠还是他的
  expect(posts[0]).not.toHaveProperty('climb');
  expect(harness.hats[0]).not.toBe('crown');
  harness.send({ type: 'FINISH' });
  await settle();
  expect(result().today).toMatchObject({ run: { rank: 2, had: 'other', him: { name: '阿花', t: 1 } }, mine: { rank: 2 } });
});

it('每日一关：问不到榜（断网）也照样玩，陪练带路', async () => {
  vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('offline')));
  await alone('&daily=1');
  expect(host.home()!.menu.daily!.today).toEqual({ of: 0 });
  await frames(2);
  expect(ghostNow()).toMatchObject({ name: '陪练' });
});

/** 叫陪练（12-24）：一个人闯关、在一个地方摔了三次。 */
async function stuckOn(level: string, falls = 3): Promise<void> {
  await alone(`&level=${level}`);
  front().start();
  await settle();
  harness.send({ type: 'PLAY' });
  await frames(6);
  for (let k = 0; k < falls; k++) {
    const l = host.sim.level;
    tp(0, l.spawn.x + 120, l.spawn.y);
    await frames(4);
    tp(0, l.spawn.x + 120, l.deathY + 30);
    await frames(30);
  }
}
const now = (): { time: number; won: boolean; teleport(i: number, x: number, y: number): void } => host.sim as unknown as { time: number; won: boolean; teleport(i: number, x: number, y: number): void };

it('叫陪练：一个地方摔了三次他才探头问；点了这一局停着、换成他的样子，放完换回自己接着走，键变成再看一遍', async () => {
  await stuckOn('table-04', 2);
  expect(harness.lesson!.asks).toBeNull();
  const l = host.sim.level;
  tp(0, l.spawn.x + 120, l.deathY + 30);
  await frames(30);
  expect(harness.lesson!.asks).toBe('first');
  const own = harness.hats[0];
  const t = now().time;
  harness.lesson!.call();
  await frames(3);
  expect(harness.lesson!).toMatchObject({ open: true, asks: null, slow: false });
  expect(harness.hats[0]).toBe('chef');
  // 自己停在原地，淡淡地留在画面里
  expect(ghostNow()).toMatchObject({ name: '你' });
  await frames(20);
  expect(now().time).toBe(t);
  for (let i = 0; i < 500 && harness.lesson!.open; i++) await frames(1);
  expect(harness.lesson!.open).toBe(false);
  expect(harness.hats[0]).toBe(own);
  await frames(30);
  expect(now().time).toBeGreaterThan(t);
  expect(harness.lesson!.asks).toBe('again');
  // 再看一遍放慢；看到一半点「我来」就收
  harness.lesson!.call();
  await frames(10);
  expect(harness.lesson!).toMatchObject({ open: true, slow: true });
  harness.lesson!.skip();
  expect(harness.lesson!.open).toBe(false);
  expect(harness.hats[0]).toBe(own);
});

it('叫陪练：他正做着的时候有朋友进来，这一局不能停着，马上收；回大厅也收；两个人玩不出来', async () => {
  await stuckOn('table-04');
  harness.lesson!.call();
  await frames(3);
  expect(harness.lesson!.open).toBe(true);
  harness.addPad('pad-00000002');
  await settle();
  await frames(2);
  expect(harness.lesson!.open).toBe(false);
  const t = now().time;
  await frames(40);
  expect(now().time).toBeGreaterThan(t);
  expect(harness.lesson!.asks).toBeNull();
  harness.send({ type: 'KICK', seat: 'pad-00000002' });
  await settle();
  harness.send({ type: 'LOBBY' });
  await settle();
  await frames(2);
  front().start();
  await settle();
  harness.send({ type: 'PLAY' });
  await frames(6);
  // 新的一局从头数；暂停那张纸里一直叫得出来
  expect(harness.lesson!.asks).toBeNull();
  host.openMenu();
  expect(harness.pause!.watch).toBeTypeOf('function');
  harness.pause!.watch!();
  await frames(2);
  expect(harness.lesson!.open).toBe(true);
  harness.send({ type: 'LOBBY' });
  await settle();
  await frames(2);
  expect(harness.lesson!.open).toBe(false);
});

// ---------------------------------------------------------------- 主人出去再回来（12-31，carry.ts）
describe('主人的手机就是主机：网页被系统收掉、又打开', () => {
  class Store {
    readonly m = new Map<string, string>();
    getItem = (k: string): string | null => this.m.get(k) ?? null;
    setItem = (k: string, v: string): void => void this.m.set(k, v);
    removeItem = (k: string): void => void this.m.delete(k);
  }
  let tab: Store;
  const kept = (): { code: string; others: boolean; pick: { level: string; side: string; tier: number }; party?: { at: number; on: boolean } } | null => JSON.parse(tab.getItem('hang-on:carry') ?? 'null');
  /** 房间服务器怎么说。 */
  let room: object;
  let asked: string[];
  /** 切出去、关页面的那一下（主机页在 document、window 上听着）。 */
  const leavePage = (): void => harness.hides.forEach((f) => f());
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 60; i++) await Promise.resolve();
  };
  /** 重新打开这一页；room：房间那边现在怎么样。 */
  async function reopen(search: string, o: { midway?: boolean; nobody?: boolean; plays?: boolean } = {}): Promise<void> {
    host.sim.destroy();
    Object.assign(harness, { midway: !!o.midway, nobody: !!o.nobody, plays: o.plays ?? true, twice: true });
    await boot(search);
    await settle();
    Object.assign(harness, { midway: false, nobody: false, plays: false, twice: false });
  }
  beforeEach(() => {
    tab = new Store();
    asked = [];
    room = { exists: true, phase: 'playing' };
    vi.stubGlobal('sessionStorage', tab);
    vi.stubGlobal('localStorage', new Store());
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
      return { ok: url.includes('/api/rooms/'), json: async () => room };
    });
  });

  it('回到原来的房间、原来那一关，大家重新倒数一次；不另开房间', async () => {
    await reopen('?phone=1&fest=none');
    expect(harness.opened).toEqual({ hostPlays: true });
    host.setTier(1);
    host.pickLevel(2);
    await settle();
    const was = host.level.id;
    front().start();
    expect(host.phase).toBe('countdown');
    harness.send({ type: 'PLAY' });
    expect(kept()).toMatchObject({ code: 'ABCD', others: true, pick: { level: was, side: 'multi', tier: 1 } });

    await reopen('?phone=1&fest=none', { midway: true });
    expect(asked).toContain('/hang-on/api/rooms/ABCD');
    expect(harness.opened).toBeNull();
    expect(host.level.id).toBe(was);
    expect(host.phase).toBe('countdown');
    expect(host.sim.level.id).toBe(was);
    expect(host.sim.players).toHaveLength(2);
    expect(harness.turned).toBeGreaterThan(0);
  });

  it('一个人玩的：回到大厅，还是那一关，等他自己按开始', async () => {
    await reopen('?phone=1&fest=none', { nobody: true });
    host.setTier(1);
    host.pickLevel(1);
    await settle();
    const was = host.level.id;
    front().start();
    harness.send({ type: 'PLAY' });
    expect(kept()).toMatchObject({ others: false, pick: { level: was } });
    await reopen('?phone=1&fest=none', { midway: true, nobody: true });
    expect(harness.opened).toBeNull();
    expect(host.phase).toBe('lobby');
    expect(host.level.id).toBe(was);
    expect(host.sim.players).toHaveLength(1);
    // 大厅照手机怎么拿就怎么排，不横过来
    expect(harness.turned).toBe(0);
  });

  it('派对夜打到一半：比分都在，接着打该打的那一局', async () => {
    await reopen('?phone=1&render=0&fest=none');
    cmd({ do: 'party', on: true });
    await settle();
    front().start();
    await playRound();
    keys().next();
    await settle();
    harness.send({ type: 'PLAY' });
    const party = (): { at: number; rows: { key: string; got: (number | null)[] }[]; rounds: { id: string }[] } => (host as unknown as { party: never }).party;
    const before = JSON.parse(JSON.stringify(party())) as ReturnType<typeof party>;
    expect(before.at).toBe(1);
    expect(before.rows.map((r) => r.got.length)).toEqual([1, 1]);
    await reopen('?phone=1&render=0&fest=none', { midway: true });
    expect(harness.opened).toBeNull();
    expect(party()).toEqual(before);
    expect(host.phase).toBe('countdown');
    expect(host.level.id).toBe(before.rounds[1]!.id);
    expect(harness.elements.get('countLevel')!.textContent).toMatch(/^第 2 局 · /);
  });

  it('抢元宝打到第三局：谁赢了几局还算着', async () => {
    await reopen('?phone=1&fest=none');
    cmd({ do: 'mode', mode: 'gold' });
    await settle();
    front().start();
    harness.send({ type: 'PLAY' });
    const c = JSON.parse(tab.getItem('hang-on:carry')!) as { gold: object };
    expect(c.gold).toMatchObject({ round: 1, wins: { 'pad-00000001': 0, local: 0 } });
    tab.setItem('hang-on:carry', JSON.stringify({ ...c, gold: { round: 3, time: 40, wins: { 'pad-00000001': 0, local: 2 }, deaths: {} } }));
    await reopen('?phone=1&fest=none', { midway: true });
    expect(host.phase).toBe('countdown');
    expect((host as unknown as { goldWins: number[] }).goldWins).toEqual([0, 2]);
    // 只接这一场：再来一场从头算
    harness.send({ type: 'PLAY' });
    harness.send({ type: 'FINISH' });
    keys().again();
    expect((host as unknown as { goldWins: number[] }).goldWins).toEqual([0, 0]);
  });

  it('那个房间没了：照常开一个新的，记着的擦掉', async () => {
    await reopen('?phone=1&fest=none');
    leavePage();
    expect(kept()?.code).toBe('ABCD');
    room = { exists: false, phase: 'over' };
    await reopen('?phone=1&fest=none');
    expect(harness.opened).toEqual({ hostPlays: true });
    expect(host.phase).toBe('lobby');
  });

  it('联机桌来的：码在地址里，不用问，关卡照样接着', async () => {
    await reopen('?phone=1&fest=none&room=ABCD&table=T1');
    host.setTier(1);
    host.pickLevel(1);
    await settle();
    const was = host.level.id;
    leavePage();
    asked = [];
    await reopen('?phone=1&fest=none&room=ABCD&table=T1');
    expect(asked.filter((u) => u.includes('/api/rooms/'))).toEqual([]);
    expect(harness.opened).toBeNull();
    expect(host.level.id).toBe(was);
  });

  it('按左上角的大厅：房间跟着关，别人马上知道；不再认这个房间，也不闪一下「房间已经结束」', async () => {
    await reopen('?phone=1&fest=none');
    leavePage();
    expect(kept()?.code).toBe('ABCD');
    front().away!();
    expect(host.link.room.view().phase).toBe('ended');
    expect(kept()).toBeNull();
    expect(harness.elements.get('fatal')!.hidden).toBe(true);
    vi.advanceTimersByTime(400);
    expect(harness.went).toEqual(['/']);
  });
});
