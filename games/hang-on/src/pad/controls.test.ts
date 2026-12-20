import { describe, expect, it } from 'vitest';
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
  getBoundingClientRect(): { left: number; top: number } {
    return { left: 0, top: 0 };
  }
  setPointerCapture(): void {}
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
    expect(parts['.stick']!.hidden).toBe(false);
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
    expect(parts['.stick']!.hidden).toBe(true);
    expect(parts['.grab:not(.r)']!.classList.contains('down')).toBe(false);
    // 复位以后新按下去照样好用
    ptr(zone, 'pointerdown', 7, 10, 10);
    ptr(zone, 'pointermove', 7, 64, 10);
    expect(controls.aim).toEqual({ x: 1, y: 0 });
  });
});
