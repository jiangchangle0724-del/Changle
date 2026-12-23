import { afterEach, describe, expect, it, vi } from 'vitest';
import { bindControls } from './controls';

/** 没有浏览器也能测：只做 bindControls 用到的那几样。 */
class FakeEl extends EventTarget {
  style: Record<string, string> = {};
  hidden = false;
  private readonly classes: Set<string>;
  readonly classList = {
    add: (c: string) => void this.classes.add(c),
    remove: (c: string) => void this.classes.delete(c),
    contains: (c: string) => this.classes.has(c),
  };
  constructor(classes: string[] = []) {
    super();
    this.classes = new Set(classes);
  }
  box = { left: 0, top: 0, width: 0, height: 0 };
  getBoundingClientRect(): { left: number; top: number; width: number; height: number } {
    return this.box;
  }
  setPointerCapture(): void {}
  contains(o: unknown): boolean {
    return o === this;
  }
}

function setup() {
  const parts: Record<string, FakeEl> = {
    '.stickzone': new FakeEl(),
    '.stick': new FakeEl(),
    '.knob': new FakeEl(),
    '.grab:not(.r)': new FakeEl(['grab']),
    '.grab.r': new FakeEl(['grab', 'r']),
  };
  const root = Object.assign(new FakeEl(), { querySelector: (sel: string) => parts[sel] ?? null });
  const controls = bindControls(root as unknown as HTMLElement);
  const zone = parts['.stickzone']!;
  const ptr = (el: FakeEl, type: string, id: number, x = 0, y = 0) =>
    el.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId: id, clientX: x, clientY: y }));
  return { controls, zone, parts, ptr };
}

describe('phone controls', () => {
  it('stick follows the thumb and centres when it lifts', () => {
    const { controls, zone, ptr } = setup();
    ptr(zone, 'pointerdown', 1, 100, 100);
    ptr(zone, 'pointermove', 1, 154, 100);
    expect(controls.aim).toEqual({ x: 1, y: 0 });
    ptr(zone, 'pointerup', 1);
    expect(controls.aim).toEqual({ x: 0, y: 0 });
  });

  // 12-13 Steve：摇杆藏起来时拇指还按着，抬手到不了摇杆区，下一关新按下去全被挡掉，aim 停在右下
  it('a new touch takes the stick over when the old one never lifted', () => {
    const { controls, zone, parts, ptr } = setup();
    ptr(zone, 'pointerdown', 1, 100, 100);
    ptr(zone, 'pointermove', 1, 140, 140);
    expect(controls.aim.x).toBeGreaterThan(0.5);
    // 没有 pointerup：下一关又按下去
    ptr(zone, 'pointerdown', 2, 60, 60);
    expect(controls.aim).toEqual({ x: 0, y: 0 });
    ptr(zone, 'pointermove', 2, 60, 114);
    expect(controls.aim).toEqual({ x: 0, y: 1 });
    // 旧手指的消息不再算
    ptr(zone, 'pointermove', 1, 200, 60);
    expect(controls.aim).toEqual({ x: 0, y: 1 });
    expect(parts['.stick']!.classList.contains('on')).toBe(true);
  });

  it('losing pointer capture centres the stick', () => {
    const { controls, zone, ptr } = setup();
    ptr(zone, 'pointerdown', 3, 100, 100);
    ptr(zone, 'pointermove', 3, 100, 46);
    expect(controls.aim).toEqual({ x: 0, y: -1 });
    ptr(zone, 'lostpointercapture', 3);
    expect(controls.aim).toEqual({ x: 0, y: 0 });
  });

  it('reset centres the stick and lets go of both hands', () => {
    const { controls, zone, parts, ptr } = setup();
    ptr(zone, 'pointerdown', 4, 100, 100);
    ptr(zone, 'pointermove', 4, 154, 154);
    ptr(parts['.grab:not(.r)']!, 'pointerdown', 5);
    ptr(parts['.grab.r']!, 'pointerdown', 6);
    expect(controls.grab).toEqual({ l: true, r: true });
    controls.reset();
    expect(controls.aim).toEqual({ x: 0, y: 0 });
    expect(controls.grab).toEqual({ l: false, r: false });
    expect(parts['.stick']!.classList.contains('on')).toBe(false);
    expect(parts['.grab:not(.r)']!.classList.contains('down')).toBe(false);
    // 复位以后新按下去照样好用
    ptr(zone, 'pointerdown', 7, 10, 10);
    ptr(zone, 'pointermove', 7, 64, 10);
    expect(controls.aim).toEqual({ x: 1, y: 0 });
  });

  // 3.0：推过头了圆心跟着走，往回一推马上反向
  it('drags the centre along so turning back answers at once', () => {
    const { controls, zone, ptr } = setup();
    ptr(zone, 'pointerdown', 1, 100, 100);
    ptr(zone, 'pointermove', 1, 300, 100);
    expect(controls.aim).toEqual({ x: 1, y: 0 });
    // 圆心现在在 244：往回挪到 200 就已经是反方向的满格
    ptr(zone, 'pointermove', 1, 200, 100);
    expect(controls.aim).toEqual({ x: -1, y: 0 });
  });

  it('a tiny wobble does not count, and three quarters of the ring is already full', () => {
    const { controls, zone, ptr } = setup();
    ptr(zone, 'pointerdown', 1, 100, 100);
    ptr(zone, 'pointermove', 1, 103, 100);
    expect(controls.aim).toEqual({ x: 0, y: 0 });
    ptr(zone, 'pointermove', 1, 142, 100);
    expect(controls.aim).toEqual({ x: 1, y: 0 });
  });

  // 一根拇指在两只手套上滚：左 → 两只 → 右，中间不会有一下两只都松开
  it('one thumb rolls from the left glove over both to the right one', () => {
    const { controls, parts, ptr } = setup();
    const l = parts['.grab:not(.r)']!;
    parts['.grab:not(.r)']!.box = { left: 0, top: 40, width: 80, height: 80 };
    parts['.grab.r']!.box = { left: 78, top: 0, width: 80, height: 80 };
    ptr(l, 'pointerdown', 1, 40, 80);
    expect(controls.grab).toEqual({ l: true, r: false });
    ptr(l, 'pointermove', 1, 79, 60);
    expect(controls.grab).toEqual({ l: true, r: true });
    ptr(l, 'pointermove', 1, 118, 40);
    expect(controls.grab).toEqual({ l: false, r: true });
    // 滑到外面去了，近的那只还握着
    ptr(l, 'pointermove', 1, 260, 40);
    expect(controls.grab).toEqual({ l: false, r: true });
    ptr(l, 'pointerup', 1);
    expect(controls.grab).toEqual({ l: false, r: false });
  });

  it('two fingers hold one hand each; lifting one keeps the other', () => {
    const { controls, parts, ptr } = setup();
    const l = parts['.grab:not(.r)']!;
    const r = parts['.grab.r']!;
    ptr(l, 'pointerdown', 1);
    ptr(r, 'pointerdown', 2);
    expect(controls.grab).toEqual({ l: true, r: true });
    ptr(l, 'pointerup', 1);
    expect(controls.grab).toEqual({ l: false, r: true });
  });
});

// 12-23：浏览器有时候再也不发 pointer 事件（菜单里滑过一下以后），touch 事件一直在，还说得出屏幕上有哪几根手指
describe('fingers come from touch events', () => {
  afterEach(() => void vi.unstubAllGlobals());

  function touchSetup() {
    const win = Object.assign(new EventTarget(), { ontouchstart: null });
    vi.stubGlobal('window', win);
    const s = setup();
    const on = new Map<number, { identifier: number; target: FakeEl; clientX: number; clientY: number }>();
    /** 像浏览器那样：先到 window（捕获），再到手指按下的那个键；touches 是现在屏幕上的全部。 */
    const fire = (type: string, changed: { identifier: number; target: FakeEl; clientX: number; clientY: number }[], reach = true) => {
      const make = () => Object.assign(new Event(type, { cancelable: true }), { changedTouches: changed, touches: [...on.values()] });
      if (reach) win.dispatchEvent(make());
      for (const el of new Set(changed.map((t) => t.target))) el.dispatchEvent(make());
    };
    const down = (el: FakeEl, id: number, x = 0, y = 0) => {
      const t = { identifier: id, target: el, clientX: x, clientY: y };
      on.set(id, t);
      fire('touchstart', [t]);
    };
    const move = (id: number, x: number, y: number) => {
      const t = { ...on.get(id)!, clientX: x, clientY: y };
      on.set(id, t);
      fire('touchmove', [t]);
    };
    /** seen：页面听没听见抬起来（系统手势有时候把它吞了）。 */
    const up = (id: number, seen = true) => {
      const t = on.get(id)!;
      on.delete(id);
      if (seen) fire('touchend', [t]);
    };
    return { ...s, win, on, fire, down, move, up, l: s.parts['.grab:not(.r)']!, r: s.parts['.grab.r']! };
  }

  it('stick and gloves work without a single pointer event', () => {
    const { controls, zone, l, down, move, up } = touchSetup();
    down(zone, 1, 100, 100);
    move(1, 154, 100);
    down(l, 2);
    expect(controls.aim).toEqual({ x: 1, y: 0 });
    expect(controls.grab).toEqual({ l: true, r: false });
    up(1);
    expect(controls.aim).toEqual({ x: 0, y: 0 });
    expect(controls.grab).toEqual({ l: true, r: false });
    up(2);
    expect(controls.grab).toEqual({ l: false, r: false });
  });

  it('a lift nobody heard is made good by the next touch anywhere', () => {
    const { controls, zone, r, l, down, move, up } = touchSetup();
    down(zone, 1, 100, 100);
    move(1, 154, 100);
    down(r, 2);
    up(1, false);
    up(2, false);
    expect(controls.grab.r).toBe(true);
    down(l, 3);
    expect(controls.aim).toEqual({ x: 0, y: 0 });
    expect(controls.grab).toEqual({ l: true, r: false });
  });

  it('one finger is not counted twice when the browser sends pointer events as well', () => {
    const { controls, r, down, up } = touchSetup();
    const ptr = (type: string) => r.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId: 9, pointerType: 'touch', clientX: 0, clientY: 0 }));
    ptr('pointerdown');
    down(r, 1);
    expect(controls.grab.r).toBe(true);
    // 抬起来的 pointerup 没来，touchend 来了
    up(1);
    expect(controls.grab.r).toBe(false);
  });

  it('two fingers landing at once each go to their own place', () => {
    const { controls, zone, r, on, fire } = touchSetup();
    const a = { identifier: 1, target: zone, clientX: 100, clientY: 100 };
    const b = { identifier: 2, target: r, clientX: 700, clientY: 300 };
    on.set(1, a);
    on.set(2, b);
    fire('touchstart', [a, b]);
    expect(controls.grab).toEqual({ l: false, r: true });
    expect(controls.aim).toEqual({ x: 0, y: 0 });
    const c = { ...a, clientX: 154 };
    on.set(1, c);
    fire('touchmove', [c, b]);
    expect(controls.aim).toEqual({ x: 1, y: 0 });
  });

  it('a mouse still works on a screen that can be touched', () => {
    const { controls, zone } = touchSetup();
    const mouse = (type: string, x: number, y: number) => zone.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y }));
    mouse('pointerdown', 100, 100);
    mouse('pointermove', 154, 100);
    expect(controls.aim).toEqual({ x: 1, y: 0 });
    mouse('pointerup', 154, 100);
    expect(controls.aim).toEqual({ x: 0, y: 0 });
  });

  it('after the menu closes, a finger that never left the glove counts again', () => {
    const { controls, r, down, up } = touchSetup();
    down(r, 1);
    controls.reset();
    expect(controls.grab.r).toBe(false);
    controls.resume();
    expect(controls.grab.r).toBe(true);
    up(1);
    expect(controls.grab.r).toBe(false);
    controls.resume();
    expect(controls.grab.r).toBe(false);
  });
});
