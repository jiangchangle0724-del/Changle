import { describe, expect, test } from 'vitest';
import { encodeSnap, RemoteSim } from '../net/snap';
import { CFG } from './config';
import { forPlayers, type Level, type Pt } from './level';
import { bellCrossings, fogState, MECHANICS_B, shakeState, sweptPropRect } from './mechanics-b';
import { MECHANICS } from './mechanics';
import { createSim, type PadInput, type Prop, type Sim, type SimEvent } from './world';

const dt = CFG.step;
const idle: PadInput = { ax: 0, ay: 0, gl: false, gr: false };
const hold: PadInput = { ...idle, gl: true, gr: true };
const level = (extra: Partial<Level> = {}): Level => ({ id: 'c30-test', w: 1800, h: 1200,
  spawn: { x: 200, y: 350 }, goal: { x: 1500, y: 100, w: 200, h: 200 },
  rects: [], deathY: 1800, ...extra });

/** Initial poses/velocities are fixtures; grips, throws and interactions use real PadInput. */
function run(s: Sim, seconds: number, inputs: PadInput[] = []): SimEvent[] {
  const events: SimEvent[] = [];
  for (let k = 0; k < Math.round(seconds / dt); k++) {
    s.players.forEach((_, i) => s.setInput(i, inputs[i] ?? idle));
    s.step(dt);
    events.push(...s.events);
  }
  return events;
}
function velocity(s: Sim, prop: Prop, v: Pt): void {
  for (const rb of [prop.rb, ...s.players.flatMap((p) => [p.rb, ...p.arms.flatMap((a) => a.segs)])]) rb.setLinvel(v, true);
}
function grab(s: Sim, prop: Prop): void {
  s.teleport(0, prop.x - 80, prop.y + 40, { hands: [{ x: prop.x, y: prop.y }, { x: prop.x, y: prop.y }] });
  run(s, dt * 2, [hold]);
  expect(s.players[0]!.arms.some((a) => a.grip?.kind === 'prop')).toBe(true);
}

describe('C30 simulation-time fog and bells', () => {
  test('fog fades on schedule and warns before the next cycle without changing scripted physics', async () => {
    const fog = { every: 6, for: 3.5, phase: 0 };
    const base = level({ rects: [{ x: 0, y: 400, w: 1500, h: 100 }] });
    const plain = await createSim(base, 1), mist = await createSim({ ...base, fog }, 1);
    try {
      for (let k = 0; k < Math.round(6.4 / dt); k++) {
        const input = { ...idle, ax: k % 60 < 30 ? 1 : -1, gl: k % 23 < 12 };
        run(plain, dt, [input]); run(mist, dt, [input]);
        if (k + 1 === Math.round(0.2 / dt)) expect(fogState(fog, mist.time).alpha).toBeCloseTo(0.5, 8);
        if (k + 1 === Math.round(0.4 / dt)) expect(fogState(fog, mist.time).alpha).toBeCloseTo(1, 8);
        if (k + 1 === Math.round(3.2 / dt)) expect(fogState(fog, mist.time).alpha).toBeCloseTo(0.5, 8);
        if (k + 1 === Math.round(3.5 / dt)) expect(fogState(fog, mist.time).alpha).toBeCloseTo(0, 8);
        if (k + 1 === Math.round(5.1 / dt)) expect(fogState(fog, mist.time)).toEqual({ alpha: 0, warn: true });
      }
      expect(fogState(fog, mist.time).alpha).toBeCloseTo(1, 8);
      expect(mist.players.map((p) => p.body)).toEqual(plain.players.map((p) => p.body));
      const remote = new RemoteSim(() => mist.level, mist.level);
      remote.apply(encodeSnap(mist, 1), 0);
      expect(fogState(fog, remote.time)).toEqual(fogState(fog, Number(mist.time.toFixed(2))));
      expect(fogState({ ...fog, phase: 1 }, 0).alpha).toBe(1);
    } finally { plain.destroy(); mist.destroy(); }
  });

  test.each([Math.PI / 2, -Math.PI / 2])('bell rings on the exact crossing step for spin %f and deduplicates arms', async (spin) => {
    const spinner = { pivot: { x: 800, y: 300 }, arms: 2, len: 120, spin };
    const s = await createSim(level({ spinners: [spinner], bells: [{ spinner: 0, angle: 90 }] }), 1);
    try {
      expect(run(s, 1 - dt).filter((e) => e.type === 'bell')).toHaveLength(0);
      const crossing = run(s, dt).filter((e) => e.type === 'bell');
      expect(crossing).toEqual([{ type: 'bell', index: 0, x: 800, y: 300 }]);
      expect(run(s, dt).filter((e) => e.type === 'bell')).toHaveLength(0);
      expect(bellCrossings(spinner, 90, 0, 1)).toBe(1);
      expect(bellCrossings(spinner, 90, 1, 2)).toBe(1);
    } finally { s.destroy(); }
  });

  test('nonaligned arms and phases use their own angular clocks', () => {
    const spinner = { pivot: { x: 0, y: 0 }, arms: 3, len: 120, spin: Math.PI / 2, phase: Math.PI / 4 };
    expect(bellCrossings(spinner, 90, 0, 1)).toBe(3);
    expect(bellCrossings({ ...spinner, spin: -Math.PI / 2 }, 90, 0, 1)).toBe(3);
    expect(bellCrossings({ ...spinner, spin: 0 }, 90, 0, 1)).toBe(0);
  });

  test('population filtering preserves each bell\'s original spinner target on host and viewing phones', async () => {
    const lv = level({ spinners: [
      { pivot: { x: 600, y: 300 }, arms: 1, len: 100, spin: 0, players: [4, 4] },
      { pivot: { x: 800, y: 300 }, arms: 1, len: 100, spin: 0, players: [1, 1] },
      { pivot: { x: 1000, y: 300 }, arms: 1, len: 100, spin: Math.PI, players: [2, 3] },
    ], bells: [{ spinner: 0, angle: 45 }, { spinner: 1, angle: 60 }, { spinner: 2, angle: 90 }] });
    expect(forPlayers(lv, 1).bells).toEqual([{ spinner: 0, angle: 60 }]);
    expect(forPlayers(lv, 2).bells).toEqual([{ spinner: 0, angle: 90 }]);
    expect(forPlayers(lv, 4).bells).toEqual([{ spinner: 0, angle: 45 }]);
    expect(lv.bells![2]!.spinner).toBe(2);
    const s = await createSim(lv, 2);
    try {
      expect(run(s, 0.5).filter((e) => e.type === 'bell')).toEqual([{ type: 'bell', index: 0, x: 1000, y: 300 }]);
      const remote = new RemoteSim(() => lv, lv);
      remote.apply(encodeSnap(s, 1), 0);
      expect(remote.level.bells).toEqual(s.level.bells);
      expect(remote.level.spinners).toEqual(s.level.spinners);
    } finally { s.destroy(); }
  });
});

describe('C30 invisible boards and flour', () => {
  test.each(['body', 'hand'])('a hidden board remains solid and is permanently revealed by a %s touch', async (part) => {
    const board = { x: 400, y: 300, w: 120, h: 20, hidden: true };
    const s = await createSim(level({ rects: [board] }), 1);
    try {
      run(s, dt * 2);
      expect(s.hiddenRevealed[0]).toBe(false);
      if (part === 'body') s.teleport(0, 450, 300 - CFG.bodyR + 1);
      else s.teleport(0, 330, 350, { hands: [{ x: 405, y: 310 }, null] });
      run(s, dt * 2, [part === 'hand' ? hold : idle]);
      expect(s.hiddenRevealed[0]).toBe(true);
      if (part === 'hand') expect(s.players[0]!.arms.some((a) => a.grip?.kind === 'terrain')).toBe(true);
      else expect(s.players[0]!.body.y).toBeLessThan(board.y);
      s.teleport(0, 100, 100);
      run(s, dt * 2);
      expect(s.hiddenRevealed[0]).toBe(true);
      const remote = new RemoteSim(() => s.level, s.level);
      remote.apply(encodeSnap(s, 1), 0);
      expect(remote.hiddenRevealed).toEqual(s.hiddenRevealed);
    } finally { s.destroy(); }
  });

  test('a real one-hand flour throw bursts on its first platform, dusts only boards within 120 px, and respawns after 3 s', async () => {
    const s = await createSim(level({ flour: [{ x: 300, y: 300 }], rects: [
      { x: 100, y: 600, w: 650, h: 50 },
      { x: 400, y: 590, w: 20, h: 20, hidden: true },
      { x: 600, y: 590, w: 20, h: 20, hidden: true },
    ] }), 1);
    try {
      const bag = s.props[s.flour[0]!.prop]!;
      grab(s, bag);
      expect(s.players[0]!.arms.filter((a) => a.grip?.prop === s.flour[0]!.prop)).toHaveLength(1);
      velocity(s, bag, { x: 0, y: 500 });
      run(s, dt, [idle]);
      expect(bag.rb.linvel().y).toBeGreaterThan(300);
      expect(s.players[0]!.arms.every((a) => !a.grip)).toBe(true);
      let bursts: SimEvent[] = [];
      for (let k = 0; k < 180 && !s.flour[0]!.burst; k++) bursts.push(...run(s, dt));
      expect(bursts.filter((e) => e.type === 'flour' && e.phase === 'burst')).toHaveLength(1);
      expect(s.flour[0]!.burst).toBe(true);
      expect(bag.rb.isEnabled()).toBe(false);
      expect(s.hiddenRevealed.slice(1)).toEqual([true, false]);
      const remote = new RemoteSim(() => s.level, s.level);
      remote.apply(encodeSnap(s, 1), 0);
      expect(remote.hiddenRevealed).toEqual(s.hiddenRevealed);
      expect(remote.flour).toEqual([{ prop: s.flour[0]!.prop, burst: true }]);
      expect(remote.props[s.flour[0]!.prop]!.kind).toBe('flour');
      run(s, MECHANICS_B.flourBack - dt);
      expect(s.flour[0]!.burst).toBe(true);
      const back = run(s, dt * 2);
      expect(back.some((e) => e.type === 'flour' && e.phase === 'back')).toBe(true);
      expect(s.flour[0]!.burst).toBe(false);
      expect(bag.rb.isEnabled()).toBe(true);
      expect(bag.x).toBeCloseTo(300, 0);
      expect(bag.y).toBeLessThan(301);
      expect(s.hiddenRevealed.slice(1)).toEqual([true, false]);
    } finally { s.destroy(); }
  });

  test('unthrown flour can rest on a platform and falling out returns it to its original position', async () => {
    const s = await createSim(level({ flour: [{ x: 300, y: 580 }], rects: [{ x: 100, y: 600, w: 500, h: 50 }] }), 1);
    try {
      run(s, 0.4);
      expect(s.flour[0]!.burst).toBe(false);
      const bag = s.props[s.flour[0]!.prop]!;
      bag.rb.setTranslation({ x: 1000, y: s.level.deathY + 100 }, true);
      const events = run(s, CFG.keyBack + dt * 2);
      expect(events.some((e) => e.type === 'flour' && e.phase === 'back')).toBe(true);
      expect(bag.x).toBeCloseTo(300, 0);
      expect(bag.y).toBeLessThan(600);
    } finally { s.destroy(); }
  });
});

describe('C30 item-only electric grills', () => {
  const grill = { x: 400, y: 200, w: 8, h: 500 };
  const float = [{ x: 0, y: 0, w: 1800, h: 1200 }];

  test('grill geometry respects the actual bag edges and rotated corners when clearing the top', () => {
    expect(sweptPropRect({ x: 300, y: 188 }, { x: 500, y: 188 }, 38, 22, 0, grill)).toBe(false);
    expect(sweptPropRect({ x: 300, y: 189 }, { x: 500, y: 189 }, 38, 22, 0, grill)).toBe(true);
    expect(sweptPropRect({ x: 300, y: 178 }, { x: 500, y: 178 }, 38, 22, Math.PI / 4, grill)).toBe(false);
    expect(sweptPropRect({ x: 300, y: 180 }, { x: 500, y: 180 }, 38, 22, Math.PI / 4, grill)).toBe(true);
    // Bounding rectangles overlap here, but the actual rotated bag misses the top-left corner.
    expect(sweptPropRect({ x: 370, y: 180 }, { x: 380, y: 180 }, 38, 22, Math.PI / 4, grill)).toBe(false);
    expect(sweptPropRect({ x: 370, y: 190 }, { x: 390, y: 190 }, 38, 22, Math.PI / 4, grill)).toBe(true);
  });

  test('a grill return under 250 px teleports immediately on phones, even when the event is missing', async () => {
    const lv = level({ keys: [{ x: 300, y: 300, opens: 'unused' }], grills: [grill], zerog: float });
    const s = await createSim(lv, 1);
    try {
      const key = s.props[s.keys[0]!.prop]!;
      grab(s, key);
      velocity(s, key, { x: 800, y: 0 });
      const remote = new RemoteSim(() => lv, lv);
      let n = 1, now = 100;
      remote.apply(encodeSnap(s, n++), now);
      let beforeX = key.x, hit = false;
      for (let k = 0; k < 60; k++) {
        beforeX = key.x;
        const events = run(s, dt, [idle]);
        now += 50;
        const snap = encodeSnap(s, n++);
        remote.apply(snap, now); // No event window: the revision itself must carry the reset.
        if (events.some((e) => e.type === 'grill')) {
          hit = true;
          expect(beforeX - key.x).toBeGreaterThan(40);
          expect(beforeX - key.x).toBeLessThan(250);
          expect(snap.pr![s.keys[0]!.prop]).toBe(1);
          expect(remote.props[s.keys[0]!.prop]!.x).toBeCloseTo(key.x, 1);
          remote.advance(now + 25);
          expect(remote.props[s.keys[0]!.prop]!.x).toBeCloseTo(key.x, 1);
          break;
        }
      }
      expect(hit).toBe(true);
      // Old snapshots omit the revisions and continue to interpolate ordinary movement.
      const legacy = encodeSnap(s, n++);
      delete legacy.pr;
      remote.apply(legacy, now += 50);
      legacy.n = n++;
      legacy.o[0]![0] = key.x + 100;
      remote.apply(legacy, now += 50);
      expect(remote.props[0]!.x).toBeCloseTo(key.x, 1);
      remote.advance(now + 25);
      expect(remote.props[0]!.x).toBeCloseTo(key.x + 50, 1);
    } finally { s.destroy(); }
  });

  test('scripted player motion passes body, arms and hands through the mesh without death or grabbing it', async () => {
    const s = await createSim(level({ grills: [grill], zerog: float }), 1);
    try {
      run(s, 2.5, [{ ...hold, ax: 1 }]);
      expect(s.players[0]!.body.x).toBeGreaterThan(grill.x + grill.w + CFG.bodyR);
      expect(s.players[0]!.deaths).toBe(0);
      expect(s.players[0]!.arms.every((a) => !a.grip)).toBe(true);
    } finally { s.destroy(); }
  });

  test('carried ingot hitting a grill releases its hand and returns to the latest activated checkpoint', async () => {
    const cp = { x: 50, y: 350 };
    const s = await createSim(level({ spawn: cp, grills: [grill], zerog: float, checkpoints: [cp], ingot: { x: 300, y: 300, required: true } }), 1);
    try {
      run(s, dt);
      expect(s.checkpoint).toBe(0);
      const ingot = s.props[s.cargo!.prop]!;
      grab(s, ingot);
      expect(s.cargo!.cp).toBe(-1); // Grill uses the team checkpoint even if cargo never visited it.
      velocity(s, ingot, { x: 1800, y: 0 });
      let hit = false;
      for (let k = 0; k < 30; k++) {
        const events = run(s, dt, [hold]);
        if (events.some((e) => e.type === 'grill')) { hit = true; break; }
      }
      expect(hit).toBe(true);
      expect(s.players[0]!.arms.every((a) => !a.grip)).toBe(true);
      expect(ingot.x).toBeCloseTo(cp.x + 45, 1);
      expect(ingot.y).toBeCloseTo(cp.y - 40, 1);
      expect(ingot.rb.linvel()).toEqual({ x: 0, y: 0 });
      expect(s.players[0]!.deaths).toBe(0);
      const remote = new RemoteSim(() => s.level, s.level);
      remote.apply(encodeSnap(s, 1), 0);
      expect(remote.props[s.cargo!.prop]!.x).toBeCloseTo(ingot.x, 1);
    } finally { s.destroy(); }
  });

  test.each(['ingot', 'key', 'lantern', 'flour'] as const)('%s thrown over the top clears it without returning', async (kind) => {
    const at = { x: 300, y: 100 };
    const extra: Partial<Level> = kind === 'ingot' ? { ingot: at } : kind === 'key' ? { keys: [{ ...at, opens: 'unused' }] } : kind === 'lantern' ? { lanterns: [at] } : { flour: [at] };
    const s = await createSim(level({ ...extra, grills: [grill], zerog: float }), 1);
    try {
      const prop = s.props.find((p) => p.kind === kind)!;
      grab(s, prop);
      velocity(s, prop, { x: 1400, y: 0 });
      const events: SimEvent[] = [];
      for (let k = 0; k < 60 && prop.x <= grill.x + grill.w + prop.w; k++) events.push(...run(s, dt, [idle]));
      expect(events.some((e) => e.type === 'grill')).toBe(false);
      expect(prop.x).toBeGreaterThan(grill.x + grill.w + 30);
      expect(prop.y).toBeLessThan(grill.y - prop.h / 2);
      expect(run(s, 0.2, [idle]).some((e) => e.type === 'grill')).toBe(false);
    } finally { s.destroy(); }
  });

  test.each(['key', 'lantern', 'flour'] as const)('a fast %s cannot skip a thin grill and returns to its original home', async (kind) => {
    const at = { x: 300, y: 300 };
    const extra: Partial<Level> = kind === 'key' ? { keys: [{ ...at, opens: 'unused' }] } : kind === 'lantern' ? { lanterns: [at] } : { flour: [at] };
    const s = await createSim(level({ ...extra, grills: [grill], zerog: float }), 1);
    try {
      const prop = s.props.find((p) => p.kind === kind)!;
      grab(s, prop);
      velocity(s, prop, { x: 24000, y: 0 });
      const events = run(s, dt, [idle]);
      expect(events.some((e) => e.type === 'grill')).toBe(true);
      expect(prop.x).toBe(at.x);
      expect(prop.y).toBe(at.y);
      expect(prop.rb.linvel()).toEqual({ x: 0, y: 0 });
      if (kind === 'flour') expect(s.flour[0]!.burst).toBe(false);
    } finally { s.destroy(); }
  });
});

describe('C30 shaking gulls and optional snapshot state', () => {
  test('scripted mechanics have identical fixed-step and batched simulation results', async () => {
    const lv = level({
      fog: { every: 6, for: 3.5 }, bells: [{ spinner: 0, angle: 90 }],
      spinners: [{ pivot: { x: 1000, y: 300 }, arms: 2, len: 100, spin: 2 }],
      flour: [{ x: 300, y: 300 }], grills: [{ x: 700, y: 200, w: 10, h: 500 }],
      rects: [{ x: 100, y: 600, w: 500, h: 50, hidden: true }],
      movers: [{ x: 300, y: 400, w: 180, h: 20, path: [{ x: 600, y: 400 }], speed: 100, kind: 'gull', shake: { every: 3 } }],
    });
    const a = await createSim(lv, 1), b = await createSim(lv, 1);
    try {
      for (let k = 0; k < 180; k++) {
        const input = { ...idle, ax: k % 60 < 30 ? 1 : -1, gl: k % 17 < 8, gr: k % 23 < 10 };
        a.setInput(0, input); b.setInput(0, input);
        a.step(dt); a.step(dt); b.step(dt * 2);
      }
      expect(encodeSnap(a, 1)).toEqual(encodeSnap(b, 1));
    } finally { a.destroy(); b.destroy(); }
  });

  test('all four hands can hold before the warning and release together on the scheduled step', async () => {
    const shake = { every: 3, phase: 0 };
    const mover = { x: 250, y: 300, w: 400, h: 24, path: [], speed: 0, kind: 'gull', shake };
    const s = await createSim(level({ movers: [mover] }), 2);
    try {
      s.teleport(0, 350, 380, { hands: [{ x: 300, y: 310 }, { x: 400, y: 310 }] });
      s.teleport(1, 550, 380, { hands: [{ x: 500, y: 310 }, { x: 600, y: 310 }] });
      run(s, dt * 2, [hold, hold]);
      expect(s.players.every((p) => p.arms.every((a) => a.grip?.kind === 'terrain'))).toBe(true);
      run(s, 2.5 - dt * 2, [hold, hold]);
      expect(shakeState(shake, s.time).warn).toBe(true);
      expect(s.players.every((p) => p.arms.every((a) => a.grip))).toBe(true);
      run(s, 0.5 - dt, [hold, hold]);
      expect(s.players.every((p) => p.arms.every((a) => a.grip))).toBe(true);
      const events = run(s, dt, [hold, hold]);
      expect(events.filter((e) => e.type === 'slip')).toHaveLength(4);
      expect(s.players.every((p) => p.arms.every((a) => !a.grip && a.slipCd > 0))).toBe(true);
      expect(s.players[0]!.arms[0].slipCd).toBeCloseTo(MECHANICS.dartCooldown, 2);
      run(s, dt, [hold, hold]);
      expect(s.players.every((p) => p.arms.every((a) => !a.grip))).toBe(true);
      expect(s.players.every((p) => p.deaths === 0)).toBe(true);
    } finally { s.destroy(); }
  });

  test('old snapshots and changing levels reset all optional state', async () => {
    const old = level({ id: 'c30-old' });
    const fresh = level({ rects: [{ x: 400, y: 300, w: 100, h: 20, hidden: true }], flour: [{ x: 700, y: 300 }] });
    const a = await createSim(fresh, 1), b = await createSim(old, 1);
    try {
      a.teleport(0, 450, 277);
      run(a, dt * 2);
      const remote = new RemoteSim((id) => id === old.id ? old : fresh, fresh);
      remote.apply(encodeSnap(a, 1), 0);
      expect(remote.hiddenRevealed[0]).toBe(true);
      expect(remote.flour).toHaveLength(1);
      const snap = encodeSnap(b, 2);
      remote.apply(snap, 50);
      expect(remote.hiddenRevealed).toEqual([]);
      expect(remote.flour).toEqual([]);
      expect(remote.props).toEqual([]);
    } finally { a.destroy(); b.destroy(); }
  });
});
