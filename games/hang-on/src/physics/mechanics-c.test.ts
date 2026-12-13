import { describe, expect, test } from 'vitest';
import { encodeSnap, RemoteSim } from '../net/snap';
import { CFG } from './config';
import type { CraftDef, Level, Pt } from './level';
import { flipGravity, flipReady, flipWarning, MECHANICS_C, sneezeDecay, sneezeDir } from './mechanics-c';
import { createSim, type PadInput, type Sim, type SimEvent } from './world';

const dt = CFG.step;
const idle: PadInput = { ax: 0, ay: 0, gl: false, gr: false };
const hold: PadInput = { ...idle, gl: true, gr: true };
const left: PadInput = { ...idle, gl: true };
const level = (extra: Partial<Level> = {}): Level => ({ id: 'c31-test', w: 1800, h: 1200,
  spawn: { x: 200, y: 350 }, goal: { x: 1500, y: 100, w: 200, h: 200 },
  rects: [], deathY: 1800, ...extra });
const space = { x: 0, y: 0, w: 1800, h: 1200 };

/** Initial poses are fixtures; every grab, sneeze, thrust and claw move comes from real PadInput. */
function run(s: Sim, seconds: number, inputs: PadInput[] = []): SimEvent[] {
  const events: SimEvent[] = [];
  for (let k = 0; k < Math.round(seconds / dt); k++) {
    s.players.forEach((_, i) => s.setInput(i, inputs[i] ?? idle));
    s.step(dt);
    events.push(...s.events);
  }
  return events;
}
const of = <T extends SimEvent['type']>(events: SimEvent[], type: T) => events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
const speed = (v: Pt): number => Math.hypot(v.x, v.y);

/** Two floating players; player 1's left hand holds player 0's body. */
async function chained(extra: Partial<Level>): Promise<Sim> {
  const s = await createSim(level({ zerog: [space], ...extra }), 2);
  s.teleport(0, 600, 500);
  s.teleport(1, 690, 500, { hands: [{ x: 622, y: 500 }, null] });
  run(s, dt * 2, [idle, left]);
  expect(s.players[1]!.arms[0]!.grip?.kind).toBe('player');
  return s;
}

describe('C31 pepper sneeze', () => {
  test('pure clocks: meter halves per second outside fog, stick sets the direction, idle stick sneezes up', () => {
    expect(sneezeDecay(0.8, 1)).toBeCloseTo(0.4, 10);
    expect(sneezeDecay(0.8, 2)).toBeCloseTo(0.2, 10);
    expect(sneezeDir({ x: 0, y: 0 })).toEqual({ x: 0, y: -1 });
    expect(sneezeDir({ x: 3, y: 4 })).toEqual({ x: 0.6, y: 0.8 });
  });

  test('the meter fills only in the fog, holds 0.6 s with hands locked, fires once, then cools down 3 s', async () => {
    const s = await chained({ peppers: [{ ...space, charge: 1.5, power: 600 }] });
    try {
      expect(of(run(s, 1.5 - 3 * dt, [idle, left]), 'sneeze')).toHaveLength(0);
      const hold1 = of(run(s, 4 * dt, [idle, left]), 'sneeze');
      expect(hold1.map((e) => e.phase)).toEqual(['hold', 'hold']);
      // During the wind-up the holder lets go of the key but the hand stays shut.
      expect(of(run(s, 0.5, [idle, idle]), 'sneeze')).toHaveLength(0);
      expect(s.players[1]!.arms[0]!.grip?.kind).toBe('player');
      const fired = of(run(s, 0.12, [idle, left]), 'sneeze').filter((e) => e.phase === 'fire');
      expect(fired).toHaveLength(2);
      // Cooldown: three more seconds in the fog never charges.
      expect(of(run(s, MECHANICS_C.sneezeCooldown - 0.2, [idle, left]), 'sneeze')).toHaveLength(0);
      expect(s.sneezes.every((z) => z.meter === 0)).toBe(true);
      expect(of(run(s, 0.2 + 1.5 + 0.1, [idle, left]), 'sneeze').some((e) => e.phase === 'hold')).toBe(true);
    } finally { s.destroy(); }
  });

  test('outside the fog the meter halves every second and never fires', async () => {
    const fog = { x: 0, y: 0, w: 900, h: 1200 };
    const s = await createSim(level({ zerog: [space], peppers: [fog] }), 1);
    try {
      s.teleport(0, 600, 500);
      run(s, 1);
      const meter = s.sneezes[0]!.meter;
      expect(meter).toBeCloseTo(1 / 1.5, 2);
      s.teleport(0, 1200, 500);
      expect(of(run(s, 1), 'sneeze')).toHaveLength(0);
      expect(s.sneezes[0]!.meter).toBeCloseTo(meter / 2, 2);
    } finally { s.destroy(); }
  });

  test('a lone sneeze only puffs: the body moves exactly as without pepper', async () => {
    const s = await createSim(level({ zerog: [space], peppers: [{ ...space, charge: 0.5 }] }), 1);
    const plain = await createSim(level({ zerog: [space] }), 1);
    try {
      s.teleport(0, 600, 500);
      plain.teleport(0, 600, 500);
      const fired = of(run(s, 0.5 + 0.6 + 0.05), 'sneeze').filter((e) => e.phase === 'fire');
      run(plain, 0.5 + 0.6 + 0.05);
      expect(fired).toEqual([expect.objectContaining({ strong: false, dx: 0, dy: -1 })]);
      expect(s.players[0]!.body).toEqual(plain.players[0]!.body);
    } finally { s.destroy(); plain.destroy(); }
  });

  test('a chained sneeze gives the whole chain power / size along the stick and keeps the chain', async () => {
    const pepper = { ...space, charge: 0.5, power: 600 };
    const a = await chained({ peppers: [pepper] });
    const b = await chained({});
    try {
      const stick = { ...idle, ax: 1 };
      // Step both sims with identical input until the step that fires, then compare the velocity jump.
      let fired = false;
      for (let k = 0; k < 200 && !fired; k++) {
        run(a, dt, [stick, left]);
        run(b, dt, [stick, left]);
        fired = a.events.some((e) => e.type === 'sneeze' && e.phase === 'fire' && e.player === 0);
      }
      expect(fired).toBe(true);
      const ev = a.events.find((e) => e.type === 'sneeze' && e.phase === 'fire' && e.player === 0);
      expect(ev).toMatchObject({ strong: true, dx: 1, dy: 0 });
      // Both sneezed together (both stood in the fog): player 1's idle stick pushes up, player 0's pushes right.
      for (const i of [0, 1]) {
        const dvx = a.players[i]!.body.vx - b.players[i]!.body.vx;
        const dvy = a.players[i]!.body.vy - b.players[i]!.body.vy;
        expect(dvx).toBeCloseTo(300, -1);
        expect(dvy).toBeCloseTo(-300, -1);
      }
      run(a, 0.5, [idle, left]);
      expect(a.players[1]!.arms[0]!.grip?.kind).toBe('player');
    } finally { a.destroy(); b.destroy(); }
  });

  test('levels without peppers never create sneeze state', async () => {
    const s = await createSim(level({ zerog: [space] }), 2);
    try {
      run(s, 3);
      expect(s.sneezes).toEqual([]);
      expect(encodeSnap(s, 1).sz).toBeUndefined();
    } finally { s.destroy(); }
  });
});

const craft = (handles: CraftDef['handles'], extra: Partial<CraftDef> = {}): CraftDef =>
  ({ x: 700, y: 460, w: 160, h: 80, mass: 2, maxSpeed: 300, look: 'ship', handles, ...extra });
/** Put player i next to a craft handle (handle centre in world space) and close the left hand. */
function onHandle(s: Sim, i: number, at: Pt, side: -1 | 1): void {
  s.teleport(i, at.x + side * 70, at.y, { hands: [{ x: at.x, y: at.y }, null] });
}

describe('C31 crafts', () => {
  test('one held handle thrusts along its dir through the centre: no spin, speed capped', async () => {
    const s = await createSim(level({ zerog: [space], crafts: [craft([{ id: 'r', x: 0, y: 30, w: 20, h: 20, dir: { x: 1, y: 0 }, power: 400 }])] }), 1);
    try {
      run(s, dt * 2);
      const prop = s.props[s.crafts[0]!.prop]!;
      onHandle(s, 0, { x: prop.x - 70, y: prop.y }, -1);
      const ev = run(s, 0.1, [left]);
      expect(s.players[0]!.arms[0]!.grip).toMatchObject({ kind: 'terrain', craft: 0, handle: 0 });
      expect(of(ev, 'thrust')).toEqual([expect.objectContaining({ craft: 0, handle: 0, on: true })]);
      run(s, 2, [left]);
      const v = prop.rb.linvel();
      expect(v.x).toBeGreaterThan(150);
      expect(Math.abs(prop.angle)).toBeLessThan(0.15);
      expect(speed(v)).toBeLessThanOrEqual(300.01);
      run(s, 4, [left]);
      expect(speed(prop.rb.linvel())).toBeLessThanOrEqual(300.01);
    } finally { s.destroy(); }
  });

  test('a paired handle needs both handles held at the same time', async () => {
    const handles = [
      { id: 'a', x: 0, y: 30, w: 20, h: 20, dir: { x: 0, y: -1 }, power: 300, pair: 'b' },
      { id: 'b', x: 140, y: 30, w: 20, h: 20, dir: { x: 0, y: -1 }, power: 300, pair: 'a' },
    ];
    const s = await createSim(level({ zerog: [space], crafts: [craft(handles)] }), 2);
    try {
      run(s, dt * 2);
      const prop = s.props[0]!;
      onHandle(s, 0, { x: prop.x - 70, y: prop.y }, -1);
      onHandle(s, 1, { x: prop.x + 70, y: prop.y }, 1);
      const solo = run(s, dt * 3, [left, idle]);
      expect(s.players[0]!.arms[0]!.grip).toMatchObject({ craft: 0, handle: 0 });
      expect(of(solo, 'thrust')).toHaveLength(0);
      expect(s.crafts[0]!.thrust).toEqual([false, false]);
      const both = run(s, dt * 3, [left, left]);
      expect(of(both, 'thrust').filter((e) => e.on)).toHaveLength(2);
      run(s, 1, [left, left]);
      expect(prop.rb.linvel().y).toBeLessThan(-80);
      const one = run(s, dt * 2, [left, idle]);
      expect(of(one, 'thrust').filter((e) => !e.on)).toHaveLength(2);
      expect(s.players[0]!.arms[0]!.grip).not.toBeNull();
    } finally { s.destroy(); }
  });

  test('with no thrust a floating craft stops quickly (one rider cannot drift across)', async () => {
    const s = await createSim(level({ zerog: [space], crafts: [craft([])] }), 1);
    try {
      run(s, dt * 2);
      const prop = s.props[0]!;
      prop.rb.setLinvel({ x: 300, y: 0 }, true);
      run(s, 1);
      expect(speed(prop.rb.linvel())).toBeLessThan(300 * 0.1);
    } finally { s.destroy(); }
  });

  test('outside zero-g a craft falls and rests on the ground like a crate; it pushes people but never kills', async () => {
    const ground = { x: 0, y: 600, w: 1800, h: 40 };
    const s = await createSim(level({ rects: [ground], crafts: [craft([], { x: 560, y: 300 })] }), 1);
    try {
      s.teleport(0, 640, 576);
      run(s, 2);
      expect(s.props[0]!.y).toBeGreaterThan(450);
      expect(s.players[0]!.dead).toBe(false);
    } finally { s.destroy(); }
  });
});

describe('C31 gravity flip zones', () => {
  test('pure clock: warn 1 s, turn over 0.4 s, locked 2 s after the turn', () => {
    const z = { from: 1, start: 5 };
    expect(flipWarning(z, 4)).toBe(true);
    expect(flipWarning(z, 3.99)).toBe(false);
    expect(flipGravity(z, 5)).toBe(1);
    expect(flipGravity(z, 5.2)).toBeCloseTo(0, 10);
    expect(flipGravity(z, 5.4)).toBe(-1);
    expect(flipReady(z, 7.39)).toBe(false);
    expect(flipReady(z, 7.4)).toBe(true);
    expect(flipReady({ from: 1, start: Infinity }, 0)).toBe(true);
  });

  test('a new grab on the switch flips gravity in the zone 1 s later over 0.4 s; outside is unchanged; no re-flip within 2 s', async () => {
    const zone = { x: 800, y: 100, w: 600, h: 700 };
    const sw = { x: 300, y: 480, w: 40, h: 20 };
    const crates = [{ x: 1000, y: 400, w: 40, h: 40 }, { x: 1500, y: 400, w: 40, h: 40 }];
    const walls = [{ x: 800, y: 100, w: 600, h: 30 }, { x: 800, y: 700, w: 600, h: 30 }, { x: 1400, y: 700, w: 400, h: 30 }];
    const s = await createSim(level({ flipZones: [zone], flips: [sw], crates, rects: walls, zerog: [{ x: 200, y: 380, w: 220, h: 220 }] }), 1);
    try {
      s.teleport(0, 320, 430, { hands: [{ x: 320, y: 490 }, null] });
      const grab = run(s, dt * 2, [left]);
      expect(of(grab, 'flip')).toEqual([expect.objectContaining({ phase: 'warn', index: 0 })]);
      const t0 = s.time;
      const [inside, outside] = [s.props[0]!.rb, s.props[1]!.rb];
      // Still holding is not a new grab; the warning lasts exactly one second.
      const warn = run(s, 1 - dt, [left]);
      expect(of(warn, 'flip')).toHaveLength(0);
      expect(inside.gravityScale()).toBe(1);
      expect(of(run(s, dt, [left]), 'flip')).toEqual([expect.objectContaining({ phase: 'turn' })]);
      run(s, 0.2, [left]);
      expect(inside.gravityScale()).toBeCloseTo(flipGravity({ from: 1, start: t0 + 1 }, s.time), 5);
      expect(Math.abs(inside.gravityScale())).toBeLessThan(0.05);
      const turned = run(s, 0.25, [left]);
      expect(inside.gravityScale()).toBe(-1);
      expect(outside.gravityScale()).toBe(1);
      expect(of(turned, 'flip')).toHaveLength(0);
      run(s, 1, [left]);
      expect(s.props[0]!.y).toBeLessThan(200);
      expect(s.props[1]!.y).toBeGreaterThan(640);
      // Regrab inside the 2 s lockout: nothing. After it: a new warning back to normal gravity.
      run(s, dt * 2, [idle]);
      expect(of(run(s, dt * 2, [left]), 'flip')).toHaveLength(0);
      run(s, 1, [idle]);
      expect(of(run(s, dt * 2, [left]), 'flip')).toEqual([expect.objectContaining({ phase: 'warn', up: false })]);
      run(s, 3, [left]);
      expect(inside.gravityScale()).toBe(1);
      expect(s.props[0]!.y).toBeGreaterThan(640);
    } finally { s.destroy(); }
  });

  test('in a flipped zone the ceiling is the floor: a player falls up and stands on it', async () => {
    const zone = { x: 800, y: 100, w: 600, h: 700 };
    const ceiling = { x: 800, y: 100, w: 600, h: 30 };
    const floor = { x: 800, y: 520, w: 600, h: 30 };
    const s = await createSim(level({ flipZones: [zone], flips: [{ x: 300, y: 480, w: 40, h: 20 }], rects: [ceiling, floor] }), 2);
    try {
      s.teleport(1, 320, 430, { hands: [{ x: 320, y: 490 }, null] });
      s.teleport(0, 1000, 490);
      run(s, 0.5, [idle, left]);
      expect(s.players[0]!.ground).toBe(true);
      const ev = run(s, 2.5, [idle, left]);
      expect(of(ev, 'land').map((e) => e.player)).toContain(0);
      const p = s.players[0]!;
      expect(p.body.y).toBeLessThan(130 + CFG.bodyR + 4);
      expect(p.ground).toBe(true);
      expect(p.dead).toBe(false);
    } finally { s.destroy(); }
  });
});

describe('C31 rescue claw', () => {
  const ground = { x: 0, y: 500, w: 1000, h: 40 };
  const goalFloor = { x: 1080, y: 350, w: 260, h: 30 };
  const claw = { rail: { x1: 200, x2: 1300, y: 100 }, reach: 400, speed: 300, winch: 200 };
  const lv = level({ rects: [ground, goalFloor], claw, goal: { x: 1100, y: 140, w: 220, h: 200 }, spawn: { x: 400, y: 470 } });
  /** Player 0 starts in the goal (first finisher); player 1 waits on the ground under x. */
  async function setup(x: number): Promise<Sim> {
    const s = await createSim(lv, 2);
    s.teleport(0, 1200, 320);
    s.teleport(1, x, 476);
    run(s, dt * 2);
    return s;
  }

  test('only the first finisher drives the claw: cart along the rail, cable by winch, clamped', async () => {
    const s = await setup(400);
    try {
      expect(s.players[0]!.done).toBe(true);
      expect(s.claw!.operator).toBe(0);
      const x0 = s.claw!.x;
      run(s, 0.5, [idle, { ...idle, ax: 1, ay: 1, gl: true }]);
      expect(s.claw!.x).toBe(x0);
      expect(s.claw!.closed).toBe(false);
      run(s, 1, [{ ...idle, ax: -1 }]);
      expect(s.claw!.x).toBeCloseTo(x0 - 300, 0);
      run(s, 5, [{ ...idle, ax: -1 }]);
      expect(s.claw!.x).toBe(200);
      run(s, 5, [{ ...idle, ay: 1 }]);
      expect(s.claw!.len).toBe(400);
      expect(s.players[1]!.done).toBe(false);
    } finally { s.destroy(); }
  });

  test('the jaws take a body, never a hand', async () => {
    const s = await setup(400);
    try {
      // Player 1 reaches one hand up near the head's spot while the body stays far below.
      s.teleport(1, 400, 476, { hands: [{ x: 380, y: 400 }, null] });
      s.claw!.x = 380;
      s.claw!.len = 400 - 100 - CFG.bodyR - 60;
      const ev = run(s, dt * 3, [{ ...idle, gl: true }, { ...idle, ay: -1 }]);
      expect(of(ev, 'claw')).toEqual([expect.objectContaining({ phase: 'close', player: -1 })]);
      run(s, dt * 3, [idle]);
      s.claw!.x = 400;
      s.claw!.len = 476 - CFG.bodyR - 100;
      const ev2 = run(s, dt * 3, [{ ...idle, gl: true }]);
      expect(of(ev2, 'claw')).toEqual([expect.objectContaining({ phase: 'close', player: 1 })]);
    } finally { s.destroy(); }
  });

  test('the pull is capped while the held player grips terrain: it cannot drag them off', async () => {
    const s = await setup(400);
    try {
      s.teleport(1, 400, 476, { hands: [{ x: 380, y: 502 }, { x: 420, y: 502 }] });
      run(s, dt * 2, [idle, hold]);
      expect(s.players[1]!.arms.every((a) => a.grip?.kind === 'terrain')).toBe(true);
      s.claw!.x = 400;
      s.claw!.len = 476 - CFG.bodyR - 100;
      run(s, dt * 2, [{ ...idle, gl: true }, hold]);
      expect(s.claw!.held).toBe(1);
      run(s, 2, [{ ...idle, gl: true, ay: -1 }, hold]);
      expect(s.players[1]!.body.y).toBeGreaterThan(476 - 30);
      expect(s.players[1]!.arms.every((a) => a.grip?.kind === 'terrain')).toBe(true);
      // Let go of the floor: now the claw lifts.
      run(s, 1, [{ ...idle, gl: true }, idle]);
      expect(s.players[1]!.body.y).toBeLessThan(200);
    } finally { s.destroy(); }
  });

  test('the operator lifts a teammate into the goal and the level is won', async () => {
    const s = await setup(400);
    try {
      run(s, 1.2, [{ ...idle, ax: -1 }]);
      run(s, 1.6, [{ ...idle, ay: 1 }]);
      const close = run(s, dt * 2, [{ ...idle, gl: true }]);
      expect(of(close, 'claw')[0]).toMatchObject({ phase: 'close', player: 1 });
      run(s, 1.8, [{ ...idle, gl: true, ay: -1 }]);
      expect(s.players[1]!.body.y).toBeLessThan(220);
      // The rod is rigid: while the cart moves, the held body rides under the jaws instead of trailing behind.
      run(s, 0.8, [{ ...idle, gl: true, ax: 1 }]);
      expect(Math.abs(s.players[1]!.body.x - s.claw!.x)).toBeLessThan(10);
      const carry = run(s, 4, [{ ...idle, gl: true, ax: 1 }]);
      expect(of(carry, 'win')).toHaveLength(1);
      expect(s.won).toBe(true);
      expect(s.players[1]!.dead).toBe(false);
    } finally { s.destroy(); }
  });
});

describe('C31 determinism and snapshots', () => {
  const lv = level({ zerog: [space], peppers: [{ x: 0, y: 0, w: 900, h: 1200, charge: 0.7 }],
    crafts: [craft([{ id: 'r', x: 0, y: 30, w: 20, h: 20, dir: { x: 1, y: 0 }, power: 400 }])],
    flipZones: [{ x: 1200, y: 0, w: 600, h: 1200 }], flips: [{ x: 100, y: 100, w: 40, h: 20 }],
    claw: { rail: { x1: 100, x2: 1700, y: 50 } } });
  const script = (k: number): PadInput[] => [{ ...idle, ax: Math.sin(k / 40), ay: Math.cos(k / 55), gl: k % 90 < 50 }, { ...idle, ax: -1, gr: k % 70 < 30 }];

  test('batched steps equal fixed steps', async () => {
    const a = await createSim(lv, 2), b = await createSim(lv, 2);
    try {
      for (let k = 0; k < 480; k += 4) {
        for (let j = 0; j < 4; j++) { script(k).forEach((inp, i) => a.setInput(i, inp)); a.step(dt); }
        script(k).forEach((inp, i) => b.setInput(i, inp));
        b.step(dt * 4);
      }
      expect(b.players.map((p) => p.body)).toEqual(a.players.map((p) => p.body));
      expect(b.props.map((p) => [p.x, p.y, p.angle])).toEqual(a.props.map((p) => [p.x, p.y, p.angle]));
      expect(b.sneezes).toEqual(a.sneezes);
      expect(b.flipState).toEqual(a.flipState);
    } finally { a.destroy(); b.destroy(); }
  });

  test('phones rebuild sneeze, craft, flip and claw state; old snapshots without the fields still work', async () => {
    const s = await createSim(lv, 2);
    try {
      s.teleport(0, 120, 70, { hands: [{ x: 120, y: 110 }, null] });
      run(s, 1, [left]);
      const snap = encodeSnap(s, 1);
      expect(snap.sz).toHaveLength(6);
      expect(snap.cf).toEqual([0, 0]);
      expect(snap.fz?.[1]).toBeGreaterThan(0);
      expect(snap.cw).toHaveLength(5);
      expect(snap.o[0]?.[5]).toBe(8);
      const remote = new RemoteSim(() => s.level, s.level);
      remote.apply(snap, 0);
      expect(remote.props[0]!.kind).toBe('craft');
      expect(remote.sneezes.map((z) => z.meter)).toEqual(s.sneezes.map((z) => Number(z.meter.toFixed(2))));
      expect(remote.flipState[0]!.start).toBeCloseTo(s.flipState[0]!.start, 2);
      expect(remote.claw).toMatchObject({ x: s.claw!.x, closed: false, operator: -1 });
      const old = { ...snap };
      delete old.sz; delete old.cf; delete old.fz; delete old.cw;
      const legacy = new RemoteSim(() => s.level, s.level);
      legacy.apply(old, 0);
      expect(legacy.sneezes).toEqual([]);
      expect(legacy.crafts).toEqual([]);
      expect(legacy.flipState).toEqual([]);
      expect(legacy.claw).toBeNull();
    } finally { s.destroy(); }
  });
});
