import { describe, expect, test } from 'vitest';
import { CFG } from './config';
import type { Level } from './level';
import { bouncerFrame, dartClock, MECHANICS } from './mechanics';
import { runReplay, type Replay } from './replay';
import { createSim, type PadInput, type Sim } from './world';

const dt = CFG.step;
const idle: PadInput = { ax: 0, ay: 0, gl: false, gr: false };
const grip: PadInput = { ...idle, gl: true, gr: true };
function level(extra: Partial<Level> = {}): Level {
  return { id: 'c22-test', v2: true, w: 1800, h: 1200,
    spawn: { x: 200, y: 350 }, goal: { x: 1400, y: 200, w: 300, h: 300 },
    rects: [], deathY: 1800, ...extra };
}
function run(s: Sim, seconds: number, inputs: PadInput[] = []): void {
  for (let k = 0; k < Math.round(seconds / dt); k++) {
    s.players.forEach((_, i) => s.setInput(i, inputs[i] ?? idle));
    s.step(dt);
  }
}
function pose(s: Sim, i: number, x: number, y: number, hand: { x: number; y: number }): void {
  s.teleport(i, x, y, { hands: [hand, hand] });
}

describe('C22 level ingot', () => {
  test('one hand grabs, releases with velocity, another player catches it airborne using inputs', async () => {
    const s = await createSim(level({ ingot: { x: 300, y: 300, required: true } }), 2);
    try {
      const prop = s.props[s.cargo!.prop]!;
      pose(s, 0, 220, 340, { x: 300, y: 300 });
      pose(s, 1, 470, 340, { x: 390, y: 300 });
      run(s, dt * 2, [grip, idle]);
      expect(s.players[0]!.arms.filter((a) => a.grip?.prop === s.cargo!.prop)).toHaveLength(1);
      // Initial swing momentum is a fixture, joints/grab/release/catch are real inputs.
      for (const rb of [prop.rb, s.players[0]!.rb, ...s.players[0]!.arms.flatMap((a) => a.segs)]) rb.setLinvel({ x: 650, y: -100 }, true);
      run(s, dt, [idle, grip]);
      expect(s.players[0]!.arms.every((a) => !a.grip)).toBe(true);
      expect(prop.rb.linvel().x).toBeGreaterThan(400);
      let caught = false;
      for (let k = 0; k < 45; k++) {
        run(s, dt, [idle, { ax: -1, ay: -0.4, gl: true, gr: true }]);
        if (s.players[1]!.arms.some((a) => a.grip?.kind === 'prop' && a.grip.prop === s.cargo!.prop)) { caught = true; break; }
      }
      expect(caught).toBe(true);
      expect(s.players[1]!.ground).toBe(false);
      expect(s.players.map((p) => p.deaths)).toEqual([0, 0]);
    } finally { s.destroy(); }
  });

  test('required cargo blocks scripted replay victory until inside the goal; optional cargo does not', async () => {
    const frames = Array.from({ length: 4 }, () => [idle]);
    const lv = level({ spawn: { x: 1500, y: 300 }, ingot: { x: 400, y: 300, required: true } });
    const replay: Replay = { level: lv.id, dt, players: 1, frames };
    expect((await runReplay(lv, replay)).won).toBe(false);
    expect((await runReplay({ ...lv, ingot: { x: 1500, y: 400, required: true } }, replay)).won).toBe(true);
    expect((await runReplay({ ...lv, ingot: { x: 400, y: 300 } }, replay)).won).toBe(true);
    // Escort's former 30 px goal padding must not count for required cargo.
    expect((await runReplay({ ...lv, ingot: { x: 1390, y: 400, required: true } }, replay)).won).toBe(false);
  });

  test('lost cargo returns to the last activated checkpoint it actually visited', async () => {
    const s = await createSim(level({ checkpoints: [{ x: 600, y: 400 }], ingot: { x: 610, y: 400, required: true } }), 1);
    try {
      s.teleport(0, 600, 400);
      run(s, dt);
      expect(s.cargo!.cp).toBe(0);
      const p = s.props[s.cargo!.prop]!;
      p.rb.setTranslation({ x: 1000, y: 2000 }, true);
      run(s, CFG.keyBack + dt);
      expect(p.x).toBeCloseTo(645, 0);
      expect(p.y).toBeLessThan(400);
    } finally { s.destroy(); }
  });
});

describe('C22 ungrabbable angled boards', () => {
  test.each([-45, 0, 45])('body launches along the %i degree normal', async (angle) => {
    const b = { x: 500, y: 500, w: 200, angle, power: 1200 };
    const s = await createSim(level({ bouncers: [b] }), 1);
    try {
      const { normal } = bouncerFrame(b);
      const x = b.x + normal.x * 42, y = b.y + normal.y * 42;
      s.teleport(0, x, y, { hands: [{ x, y: y - 60 }, { x, y: y - 60 }] });
      for (const rb of [s.players[0]!.rb, ...s.players[0]!.arms.flatMap((a) => a.segs)]) rb.setLinvel({ x: -normal.x * 200, y: -normal.y * 200 }, true);
      let launched = false;
      for (let k = 0; k < 80; k++) {
        run(s, dt);
        const v = s.players[0]!.rb.linvel();
        if (v.x * normal.x + v.y * normal.y > 1000) {
          expect(v.x * normal.x + v.y * normal.y).toBeCloseTo(b.power, 3);
          launched = true;
          break;
        }
      }
      expect(launched).toBe(true);
    } finally { s.destroy(); }
  });
  test('hands cannot grab either face of a board, ordinary platforms remain grabbable', async () => {
    const s = await createSim(level({ bouncers: [{ x: 400, y: 300, w: 180, angle: 30, power: 1000 }],
      rects: [{ x: 700, y: 290, w: 180, h: 20 }] }), 1);
    try {
      pose(s, 0, 320, 350, { x: 400, y: 300 });
      run(s, dt, [grip]);
      expect(s.players[0]!.arms.every((a) => !a.grip)).toBe(true);
      pose(s, 0, 620, 350, { x: 700, y: 300 });
      run(s, dt, [grip]);
      expect(s.players[0]!.arms.some((a) => a.grip?.kind === 'terrain')).toBe(true);
    } finally { s.destroy(); }
  });
});

describe('C22 fair, nonlethal darts', () => {
  const dart = { x: 50, y: 300, vx: 1000, vy: 0, period: 1, phase: 0 };
  test('a full half-second warning before first/repeated shots, including wrapped phases', async () => {
    const s = await createSim(level({ darts: [dart] }), 0);
    try {
      run(s, 0.5 - dt);
      expect(dartClock(dart, s.time).warn).toBe(false);
      run(s, dt);
      expect(dartClock(dart, s.time).warn).toBe(true);
      expect(s.darts).toHaveLength(0);
      run(s, 0.5);
      expect(s.darts).toHaveLength(1);
      run(s, 1);
      expect(s.darts).toHaveLength(2);
      for (const phase of [-3.9, 0, 0.8, 3.9]) {
        const c = dartClock({ ...dart, phase }, 0);
        expect(c.next).toBeGreaterThanOrEqual(MECHANICS.dartWarn);
      }
    } finally { s.destroy(); }
  });
  test.each(['body', 'arm'])('a %s hit releases both grips, prevents immediate regrab, and adds 350 px/s without death', async (part) => {
    const lv = level({ darts: [{ ...dart, x: 50, y: part === 'body' ? 350 : 275, vx: 12000, period: 0.5 }],
      rects: [{ x: 260, y: 240, w: 40, h: 20 }, { x: 340, y: 240, w: 40, h: 20 }] });
    const s = await createSim(lv, 1);
    try {
      s.teleport(0, 320, 350, { hands: [{ x: 280, y: 250 }, { x: 360, y: 250 }] });
      run(s, dt * 2, [grip]);
      expect(s.players[0]!.arms.every((a) => a.grip)).toBe(true);
      let hit = false;
      for (let k = 0; k < 90; k++) {
        run(s, dt, [grip]);
        if (s.players[0]!.arms.every((a) => a.slipCd > 0)) { hit = true; break; }
      }
      expect(hit).toBe(true);
      expect(s.players[0]!.arms.every((a) => !a.grip)).toBe(true);
      expect(s.players[0]!.body.vx).toBeGreaterThan(300);
      expect(s.players[0]!.dead).toBe(false);
      expect(s.players[0]!.deaths).toBe(0);
      run(s, dt, [grip]);
      expect(s.players[0]!.arms.every((a) => !a.grip)).toBe(true);
    } finally { s.destroy(); }
  });
  test('swept collision stops at a thin wall before a player; expired platforms do not block', async () => {
    const wall = { x: 160, y: 200, w: 2, h: 400 };
    for (const until of [undefined, 0.1]) {
      const s = await createSim(level({ darts: [{ ...dart, vx: 20000, period: 0.5 }], rects: [{ ...wall, until }, { x: 240, y: 324, w: 300, h: 50 }] }), 1);
      try {
        // Keep target at dart height without changing the projectile clock.
        s.players[0]!.rb.setGravityScale(0, true);
        s.teleport(0, 300, 300);
        run(s, 0.5 + dt * 2);
        expect(s.darts).toHaveLength(0);
        expect(s.players[0]!.body.vx > 300).toBe(until !== undefined);
      } finally { s.destroy(); }
    }
  });
});

describe('C22 paired body tethers', () => {
  test('scripted opposing pulls cannot separate two seated players beyond 260 px; hands stay free', async () => {
    const s = await createSim(level({ tethers: [[0, 1], [2, 3]], zerog: [{ x: 0, y: 0, w: 1800, h: 1200 }] }), 2);
    try {
      let longest = 0;
      for (let k = 0; k < 360; k++) {
        run(s, dt, [{ ...idle, ax: -1 }, { ...idle, ax: 1 }]);
        const [a, b] = s.players;
        longest = Math.max(longest, Math.hypot(a!.body.x - b!.body.x, a!.body.y - b!.body.y));
      }
      expect(longest).toBeGreaterThan(250);
      expect(longest).toBeLessThanOrEqual(260.5);
      expect(s.players.every((p) => p.arms.every((a) => !a.grip))).toBe(true);
      s.setPlayers(1);
      run(s, dt);
      s.setPlayers(2);
      run(s, dt);
      expect(s.players).toHaveLength(2);
    } finally { s.destroy(); }
  });
  test('all four mechanics reproduce the same result across fixed-step and batched replay input', async () => {
    const lv = level({ ingot: { x: 320, y: 300, required: true },
      bouncers: [{ x: 450, y: 600, w: 200, angle: 30, power: 1000 }],
      darts: [{ x: 20, y: 380, vx: 1500, vy: 50, period: 0.7, phase: 0.1 }], tethers: [[0, 1]] });
    const frames = Array.from({ length: 180 }, (_, k) => [
      { ...idle, ax: k % 30 < 15 ? -1 : 1, gl: k % 7 < 3 },
      { ...idle, ax: 1, gr: k % 9 < 4 },
    ]);
    const replay: Replay = { level: lv.id, dt: 1 / 60, players: 2, frames };
    expect(await runReplay(lv, replay)).toEqual(await runReplay(lv, replay));
    const a = await createSim(lv, 2), b = await createSim(lv, 2);
    try {
      for (const input of frames) {
        input.forEach((v, i) => { a.setInput(i, v); b.setInput(i, v); });
        a.step(dt); a.step(dt); b.step(dt * 2);
      }
      expect(a.players.map((p) => p.body)).toEqual(b.players.map((p) => p.body));
      expect(a.darts).toEqual(b.darts);
      expect(a.props.map((p) => [p.x, p.y])).toEqual(b.props.map((p) => [p.x, p.y]));
    } finally { a.destroy(); b.destroy(); }
  });
});
