import { describe, expect, it } from 'vitest';
import { ANCHOR, clearOf, EDGE, edgeSpot, fadePhoneControls, overlaps, phoneAxis, phoneZoom, type PhoneLayout } from './camera';
import { Stage } from '../render/stage';
import type { SimView } from '../render/view';

const screenPoint = (world: number, camera: number, z: number, screen: number): number => (world - camera) * z + screen / 2;

describe.each([[852, 393], [667, 375]])('phone camera at %i × %i', (W, H) => {
  const z = 0.9;
  const x = (at: number, extent = 3000): number => screenPoint(at, phoneAxis(at, extent, W, W * ANCHOR.x, z, W * EDGE, W * EDGE), z, W);
  const y = (at: number, extent = 1800): number => screenPoint(at, phoneAxis(at, extent, H, H * ANCHOR.y, z, 54 + 40 * z, 80 * z), z, H);

  it('keeps a walking player near the middle, a little low, clear of both thumbs', () => {
    expect(x(1300)).toBeCloseTo(W * ANCHOR.x);
    expect(y(800)).toBeCloseTo(H * ANCHOR.y);
    // 摇杆圈到左边 170 px，手套从右边 200 px 开始
    expect(x(1300)).toBeGreaterThan(175);
    expect(x(1300)).toBeLessThan(W - 205);
  });

  // 12-22：开局时人在左手拇指底下
  it('starts a level with the player out from under the left thumb', () => {
    expect(x(150)).toBeGreaterThan(175 + 24);
    expect(x(60)).toBeGreaterThan(175 + 24);
  });

  it('keeps the player in view at the far end and at the bottom', () => {
    expect(x(2980)).toBeLessThan(W - 40);
    expect(y(1760)).toBeLessThan(H - 24);
  });

  it('shows a whole arena below the top bar and does not shrink a big level to fit', () => {
    const arena = { w: 1600, h: 900, arena: true };
    const za = phoneZoom(arena, W, H, z);
    expect(arena.w * za).toBeLessThanOrEqual(W + 0.001);
    expect(arena.h * za).toBeLessThanOrEqual(H - 54 + 0.001);
    expect(phoneZoom({ w: 3000, h: 1800 }, W, H, z)).toBe(z);
  });

  it('centres a level narrower than the screen', () => {
    expect(phoneAxis(100, 200, W, W * ANCHOR.x, 1, 0, 0)).toBe(100);
  });
});

it('only fades overlapping controls, restores them, and clears for a dead/missing player', () => {
  const classes = [new Set<string>(), new Set<string>(), new Set<string>()];
  const layout: PhoneLayout = {
    controls: classes.map((set, i) => ({
      el: { classList: { toggle: (name: string, on: boolean) => (on ? set.add(name) : set.delete(name)) } } as unknown as HTMLElement,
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

it('points at a teammate off the screen from the edge, not at one in view', () => {
  const pad = { x: 30, top: 80, bottom: 30 };
  expect(edgeSpot({ x: 400, y: 200 }, 852, 393, pad)).toBeNull();
  const right = edgeSpot({ x: 2000, y: 196.5 }, 852, 393, pad)!;
  expect(right.x).toBeCloseTo(822);
  expect(right.y).toBeCloseTo(196.5);
  expect(right.angle).toBeCloseTo(0);
  const up = edgeSpot({ x: 426, y: -900 }, 852, 393, pad)!;
  expect(up.y).toBeCloseTo(80);
});

it('moves a sign at the edge out from under the gloves, the short way, and keeps where it points', () => {
  // 844×390 的手机上两只手套和道具键（线上量的）
  const keys = [{ x: 667, y: 295, w: 76, h: 76 }, { x: 743, y: 256, w: 80, h: 80 }, { x: 672, y: 218, w: 60, h: 60 }];
  const box = { x: 667 - 30, y: 218 - 30, w: 823 - 667 + 60, h: 371 - 218 + 60 };
  const pad = { x: 40, top: 96, bottom: 44 };
  for (let deg = 0; deg < 360; deg += 3) {
    const a = (deg * Math.PI) / 180;
    const at = edgeSpot({ x: 422 + Math.cos(a) * 3000, y: 195 + Math.sin(a) * 3000 }, 844, 390, pad)!;
    const out = clearOf(at, keys, 844);
    expect(out.angle).toBe(at.angle);
    expect(out.x > box.x && out.x < box.x + box.w && out.y > box.y && out.y < box.y + box.h, `${deg}`).toBe(false);
    expect(out.x > 39.9 && out.x < 804.1 && out.y > 95.9 && out.y < 346.1, `${deg} ${out.x},${out.y}`).toBe(true);
    // 本来就看得见的不动
    if (!(at.x > box.x && at.x < box.x + box.w && at.y > box.y && at.y < box.y + box.h)) expect(out).toBe(at);
  }
  // 往右、往右下：停在手套上面一点；往下偏右：挪到手套左边
  expect(clearOf({ x: 804, y: 300, angle: 0.4 }, keys, 844)).toEqual({ x: 804, y: 188, angle: 0.4 });
  expect(clearOf({ x: 690, y: 346, angle: 1 }, keys, 844)).toEqual({ x: 637, y: 346, angle: 1 });
  // 左手模式：键在左边，往右挪
  const left = keys.map((k) => ({ ...k, x: 844 - k.x - k.w }));
  expect(clearOf({ x: 154, y: 346, angle: 2 }, left, 844)).toEqual({ x: 207, y: 346, angle: 2 });
  // 电视上没有手套
  const tv = { x: 804, y: 300, angle: 0 };
  expect(clearOf(tv, [], 844)).toBe(tv);
});

it('keeps the TV following the group and centres arenas', () => {
  // No Application/WebGL needed: exercise the production camera with a fixed TV viewport.
  const stage = Object.assign(Object.create(Stage.prototype), {
    cam: { x: 300, y: 500, z: 0.7, trauma: 0.6 }, W: 1280, H: 720,
    compact: false, reduced: false, introT: 0,
  }) as Stage;
  const sim = {
    level: { w: 3000, h: 1800, spawn: { x: 100, y: 1700 } },
    players: [{ body: { x: 500, y: 600 }, dead: false }, { body: { x: 2200, y: 1500 }, dead: false }],
    time: 0, won: false,
  } as unknown as SimView;
  stage.updateCamera(sim, 1);
  expect(stage.cam).toEqual({ x: 1350, y: 1000, z: 720 / 1260, trauma: 0 });
  // 开局：人在画面里靠左两成的地方，不贴边
  sim.players = [{ body: { x: 120, y: 900 }, dead: false }] as unknown as SimView['players'];
  stage.updateCamera(sim, 1);
  expect(screenPoint(120, stage.cam.x, stage.cam.z, 1280)).toBeGreaterThan(1280 * 0.2);
  sim.level.arena = true;
  stage.updateCamera(sim, 1);
  expect(stage.cam).toEqual({ x: 1500, y: 900, z: 0.4, trauma: 0 });
});
