import { describe, expect, it } from 'vitest';
import { fadePhoneControls, overlaps, phoneCameraAxis, phoneZoom, type PhoneLayout, type ViewRect } from './camera';
import { Stage } from '../render/stage';
import type { SimView } from '../render/view';

const screenPoint = (world: number, camera: number, z: number, screen: number): number => (world - camera) * z + screen / 2;

describe.each([[852, 393], [667, 375]])('phone safe camera at %i × %i', (W, H) => {
  const safe: ViewRect = { x: 16, y: 72, w: W - 264, h: H - 126 };
  it('puts a following player left of the buttons, above their middle', () => {
    const z = .6;
    const x = screenPoint(1300, phoneCameraAxis(1300, 3000, W, safe.x, safe.w, z, 60, 60), z, W);
    const y = screenPoint(800, phoneCameraAxis(800, 1800, H, safe.y, safe.h, z, 40, 80), z, H);
    expect(x).toBeCloseTo(safe.x + safe.w / 2);
    expect(y).toBeCloseTo(safe.y + safe.h / 2);
    expect(x).toBeLessThan(W / 2);
  });
  it('keeps the bottom-right player visible at the level boundary', () => {
    const z = .6;
    const x = screenPoint(2980, phoneCameraAxis(2980, 3000, W, safe.x, safe.w, z, 60, 60), z, W);
    const y = screenPoint(1760, phoneCameraAxis(1760, 1800, H, safe.y, safe.h, z, 40, 80), z, H);
    expect(x).toBeGreaterThan(safe.x);
    expect(x + 24).toBeLessThan(safe.x + safe.w);
    expect(y).toBeGreaterThan(safe.y);
    expect(y + 24).toBeLessThan(H - 54);
  });
  it('fits an entire small level/arena inside the safe area, with room on the right', () => {
    const level = { w: 900, h: 500, arena: true };
    const z = phoneZoom(level, W, H, safe, Math.min(W / level.w, H / level.h));
    const cx = phoneCameraAxis(450, level.w, W, safe.x, safe.w, z, 60, 60);
    const cy = phoneCameraAxis(250, level.h, H, safe.y, safe.h, z, 40, 80);
    expect(screenPoint(0, cx, z, W)).toBeGreaterThanOrEqual(safe.x - .001);
    expect(screenPoint(level.w, cx, z, W)).toBeLessThanOrEqual(safe.x + safe.w + .001);
    expect(screenPoint(level.h, cy, z, H)).toBeLessThanOrEqual(safe.y + safe.h + .001);
  });
  it('does not zoom out a large level just to fit its entire width', () => {
    expect(phoneZoom({ w: 3000, h: 1800 }, W, H, safe, .6)).toBe(.6);
  });
});

it('only fades overlapping controls, restores them, and clears for a dead/missing player', () => {
  const classes = [new Set<string>(), new Set<string>(), new Set<string>()];
  const layout: PhoneLayout = {
    safe: { x: 0, y: 0, w: 400, h: 300 },
    controls: classes.map((set, i) => ({
      el: { classList: { toggle: (name: string, on: boolean) => on ? set.add(name) : set.delete(name) } } as HTMLElement,
      rect: { x: 400 + 100 * i, y: 200, w: 90, h: 100 },
    })),
  };
  fadePhoneControls(layout, { x: 420, y: 240, w: 40, h: 40 });
  expect(classes.map((s) => s.has('player-behind'))).toEqual([true, false, false]);
  fadePhoneControls(layout, { x: 520, y: 240, w: 40, h: 40 });
  expect(classes.map((s) => s.has('player-behind'))).toEqual([false, true, false]);
  fadePhoneControls(layout, null);
  expect(classes.every((s) => !s.size)).toBe(true);
  expect(overlaps({ x: 0, y: 0, w: 20, h: 20 }, { x: 20, y: 20, w: 10, h: 10 })).toBe(false);
});

it('keeps the TV group-follow and arena cameras at their original targets', () => {
  // No Application/WebGL needed: exercise the production camera with a fixed TV viewport.
  const stage = Object.assign(Object.create(Stage.prototype), {
    cam: { x: 300, y: 500, z: .7, trauma: .6 }, W: 1280, H: 720,
    compact: false, reduced: false, introT: 0,
  }) as Stage;
  const sim = {
    level: { w: 3000, h: 1800, spawn: { x: 100, y: 1700 } },
    players: [{ body: { x: 500, y: 600 }, dead: false }, { body: { x: 2200, y: 1500 }, dead: false }],
    time: 0, won: false,
  } as unknown as SimView;
  stage.updateCamera(sim, 1);
  expect(stage.cam).toEqual({ x: 1350, y: 1000, z: 720 / 1260, trauma: 0 });
  sim.level.arena = true;
  stage.updateCamera(sim, 1);
  expect(stage.cam).toEqual({ x: 1500, y: 900, z: .4, trauma: 0 });
});
