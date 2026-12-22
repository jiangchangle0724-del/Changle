// Exercise the actual host module's button listeners and the real Room phase machine.
// Only browser surfaces (DOM, drawing, audio and transport) are replaced; no browser install is needed by npm test.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { HostAction, RoomView } from '../net/protocol';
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
    pause: null as { lobby(): void; restart?(): void; stopped(): boolean } | null,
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
      room = new Room(Room.create('ABCD', 1000, { hostPlays: !!harness.opened?.hostPlays }), () => 1000);
      constructor(_code: string, private ev: { onRoom?(r: RoomView): void }) {
        this.room.connect({ role: 'host', seat: null });
        this.room.connect({ role: 'pad', seat: 'pad-00000001' }, '阿一');
        this.room.flush();
        harness.send = action => this.act(action);
        harness.addPad = (id) => {
          this.room.connect({ role: 'pad', seat: id }, id);
          this.room.flush();
          this.ev.onRoom?.(this.room.view());
        };
        queueMicrotask(() => this.ev.onRoom?.(this.room.view()));
      }
      act(action: HostAction): void {
        this.room.handle({ role: 'host', seat: null }, { t: 'act', action });
        for (const out of this.room.flush().out) {
          if ('msg' in out && out.msg.t === 'room') this.ev.onRoom?.(out.msg.room);
        }
      }
      close(): void {}
    },
  };
});
vi.mock('../i18n', () => ({ applyStatic() {}, langButton() {}, onLang() {},
  tr: (zh: string) => zh, pickLang: (name: { zh: string } | undefined, fallback: string) => name?.zh ?? fallback }));
vi.mock('../audio/sfx', () => ({ sfx: { attach() {}, countdown() {}, tick() {}, setVoice() {}, muted: true }, heardBy: () => true }));
vi.mock('../pad/look-preview', () => ({ drawLook() {} }));
// 界面的几块（3.0）：这里只测大厅的逻辑，画出来的样子归 phone-check / lobby-check
vi.mock('../ui/dom', () => ({ h: () => new harness.Element(), reducedMotion: () => true }));
vi.mock('../ui/glyphs', () => ({ star: () => new harness.Element() }));
vi.mock('../ui/hud', () => ({ mountHud: () => ({ pause: new harness.Element(), emote: new harness.Element(), set() {} }), hudOf: () => ({ show: true }), hitCount: (el: { textContent: string }, n: number) => (el.textContent = String(n)) }));
vi.mock('../ui/thumb', () => ({ mountThumb: () => ({ set() {} }), handStates: () => [{ hold: false, can: false }, { hold: false, can: false }] }));
vi.mock('../ui/settings', () => ({ enterFullscreen: async () => {} }));
vi.mock('../ui/sheet', () => ({ sheetHost() {}, closeSheets() {}, guardBack() {}, onBack() {} }));
vi.mock('../ui/pause', () => ({ openPause: (o: NonNullable<typeof harness.pause>) => ((harness.pause = o), { close() {}, redraw() {} }) }));
vi.mock('../emote-picker', () => ({ emotePicker: () => ({ isOpen: false, open() {}, close() {}, toggle() {} }) }));
vi.mock('../pad/controls', () => ({ bindControls: () => ({ aim: { x: 0, y: 0 }, grab: { l: false, r: false }, takeItem: () => false, takeSummon: () => false, reset() {} }) }));
vi.mock('../render/stage', () => ({ Stage: { create: async () => ({
  setLevel() {}, syncPlayers() {}, setPlayerStyle() {}, reset() {}, intro() {},
}) } }));

type Host = { LEVELS: { id: string }[]; setSide(s: 'solo' | 'multi'): void; setTier(t: 0 | 1 | 2): void; pickLevel(i: number): void; setMode(m: 'climb' | 'race' | 'last' | 'gold' | 'team'): void; phase: string; level: { id: string }; sim: Sim; openMenu(): void; phoneMode: boolean; localIndex: number; link: { room: { view(): RoomView } } };
let host: Host;
/** 照这个地址把主机页的模块从头跑一遍（电脑上：鼠标、大屏幕）。 */
async function boot(search: string): Promise<void> {
  vi.resetModules();
  harness.elements.clear();
  harness.bodyClasses.clear();
  harness.opened = null;
  vi.stubGlobal('document', {
    getElementById(id: string) {
      if (!harness.elements.has(id)) harness.elements.set(id, new harness.Element());
      return harness.elements.get(id);
    },
    createElement: () => new harness.Element(),
    querySelector: () => new harness.Element(),
    addEventListener: () => {},
    documentElement: { addEventListener: () => {} },
    body: {
      style: { setProperty() {} },
      dataset: {},
      classList: { toggle: (c: string, on: boolean) => (on ? harness.bodyClasses.add(c) : harness.bodyClasses.delete(c)), contains: (c: string) => harness.bodyClasses.has(c) },
    },
  });
  vi.stubGlobal('window', { addEventListener() {} });
  vi.stubGlobal('ResizeObserver', class { observe(): void {} });
  vi.stubGlobal('getComputedStyle', () => ({ gap: '8px' }));
  vi.stubGlobal('location', { origin: 'http://localhost', search });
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
  harness.elements.get('startBtn')!.click();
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
    harness.elements.get('startBtn')!.click();
    expect(host.phase).toBe('countdown');
    expect(harness.elements.get('countLevel')!.textContent).toMatch(new RegExp(`^${label} · `));
    expect(host.sim.rules.stamina, id).toBe(stamina);
  }
});

// C4 found nextBtn went back to the lobby; it now starts the next level's countdown straight from results.
it('结算页点下一关直接开始第 2 关倒数', async () => {
  harness.elements.get('startBtn')!.click();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(host.phase).toBe('results');
  harness.elements.get('nextBtn')!.click();
  await Promise.resolve();
  expect(host.level.id).toBe('table-02');
  expect(host.phase).toBe('countdown');
});

it('结算页点再来一次直接重开同一关的倒数', async () => {
  harness.elements.get('startBtn')!.click();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(host.phase).toBe('results');
  harness.elements.get('againBtn')!.click();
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
  harness.elements.get('startBtn')!.click();
  expect(host.phase).toBe('countdown');
  expect(harness.elements.get('touch')!.hidden).toBe(false);
  harness.send({ type: 'PLAY' });
  expect(harness.elements.get('touch')!.hidden).toBe(false);
  harness.send({ type: 'FINISH' });
  expect(host.phase).toBe('results');
  expect(harness.elements.get('touch')!.hidden).toBe(true);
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
    expect(harness.elements.get('startBtn')!.disabled).toBe(true);
    expect(harness.elements.get('levelName')!.textContent).toBe('这个人数暂无可玩的关卡');
    harness.addPad('pad-00000002');
    expect(host.LEVELS.map((l) => l.id)).toEqual(['v2-two']);
    expect(host.level.id).toBe('v2-two');
    for (let i = 0; i < 12; i++) await Promise.resolve();
    expect(harness.elements.get('startBtn')!.disabled).toBe(false);
    harness.elements.get('kbBtn')!.click();
    expect(host.LEVELS.map((l) => l.id)).toEqual(['v2-three-four']);
    harness.addPad('pad-00000003');
    expect(host.LEVELS.map((l) => l.id)).toEqual(['v2-three-four', 'v2-four']);
    host.pickLevel(1);
    expect(host.level.id).toBe('v2-four');
    harness.elements.get('kbBtn')!.click();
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
  expect(harness.elements.get('startBtn')!.disabled).toBe(true);
  expect(harness.elements.get('lobbyLine')!.textContent).toContain('至少要 2 个人');
  harness.elements.get('kbBtn')!.click();
  for (let i = 0; i < 5; i++) await Promise.resolve();
  expect(host.sim.players).toHaveLength(2);
  expect(harness.elements.get('startBtn')!.disabled).toBe(false);
  harness.elements.get('startBtn')!.click();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(host.phase).toBe('results');
  expect(harness.elements.get('nextBtn')!.textContent).toBe('换个场地');
});

it('比谁先分两队：局面带着队，结算页的标题按比谁先写', async () => {
  host.sim.destroy();
  await boot('?mode=race&teams=1');
  harness.elements.get('kbBtn')!.click();
  for (let i = 0; i < 5; i++) await Promise.resolve();
  expect(host.sim.rules).toEqual({ mode: 'race', teams: [0, 1] });
  harness.elements.get('startBtn')!.click();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(harness.elements.get('winTitle')!.textContent).toBe('没人到终点');
  expect(harness.elements.get('againBtn')!.textContent).toBe('再来一局');
});

it('节日档切回简单后恢复普通关，换玩法不残留，单人多人都能选', async () => {
  const holiday = () => harness.elements.get('tiers')!.childNodes.find((b) => b.textContent === '🎉 节日');
  holiday()!.click();
  expect(host.LEVELS.map((l) => l.id)).toEqual(['fest-xmas', 'fest-cny', 'fest-halloween', 'fest-midautumn']);
  expect(host.level.id).toBe('fest-xmas');
  harness.elements.get('tiers')!.childNodes.find((b) => b.textContent === '简单')!.click();
  expect(host.level.id).toBe('table-01');
  holiday()!.click();
  host.setSide('multi');
  expect(host.LEVELS).toHaveLength(4);
  for (const mode of ['race', 'last', 'gold', 'team'] as const) {
    host.setMode(mode);
    expect(holiday()).toBeUndefined();
    expect(host.LEVELS.some((l) => l.id === 'fest-xmas')).toBe(false);
  }
  host.setMode('climb');
  expect(holiday()).toBeDefined();
  expect(host.LEVELS.some((l) => l.id === 'fest-xmas')).toBe(false);
});

it('节日档下一关仍是节日，第四关结算后没有跨到中等的下一关', async () => {
  harness.elements.get('tiers')!.childNodes.find((b) => b.textContent === '🎉 节日')!.click();
  for (let i = 0; i < 12; i++) await Promise.resolve();
  harness.elements.get('startBtn')!.click();
  expect(harness.elements.get('countLevel')!.textContent).toMatch(/^节日 · 🎄 /);
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(harness.elements.get('nextBtn')!.hidden).toBe(false);
  harness.elements.get('nextBtn')!.click();
  expect(host.level.id).toBe('fest-cny');
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  harness.elements.get('nextBtn')!.click();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  harness.elements.get('nextBtn')!.click();
  harness.send({ type: 'PLAY' });
  harness.send({ type: 'FINISH' });
  expect(host.level.id).toBe('fest-midautumn');
  expect(harness.elements.get('nextBtn')!.hidden).toBe(true);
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
    expect(harness.elements.get('startBtn')!.disabled).toBe(true);
    harness.elements.get('startBtn')!.click();
    expect(host.phase).toBe('lobby');
    harness.deferSim = false;
    harness.pendingSims.splice(0).forEach((resolve) => resolve());
    for (let i = 0; i < 20; i++) await Promise.resolve();
    expect(host.sim.level.id).toBe('v2-three');
    expect(host.sim.layoutFor).toBe(3);
    expect(host.sim.players).toHaveLength(3);
    expect(harness.elements.get('startBtn')!.disabled).toBe(false);
    harness.elements.get('startBtn')!.click();
    expect(host.phase).toBe('countdown');
  } finally {
    harness.deferSim = false;
    harness.pendingSims.splice(0).forEach((resolve) => resolve());
    for (let i = 0; i < 20; i++) await Promise.resolve();
    MULTI_LEVELS.splice(0, MULTI_LEVELS.length, ...saved);
  }
});
