import { describe, expect, test } from 'vitest';
import { arenaLevels, goldArenas } from './arenas';
import { CFG } from './config';
import { boulderLevel, gadgetsLevel, gatesLevel, houseLevel, kitchenLevel, machinesLevel, sampleLevel, scrollLevel, showcaseLevel, snowLevel, spaceLevel, type Level } from './level';
import { scanHands, scanOverlap, scanRules, scanStartup, scanTopology, supportedCounts, topologyFixture } from './stuck-scan';
import { createSim } from './world';

const files = import.meta.glob(['../../levels/*.json', '../../levels/multi/*.json', '../../levels/team/*.json', '../../levels/fest/*.json'], { eager: true, import: 'default' }) as Record<string, Level>;
const levels = [
  ...Object.values(files), ...arenaLevels(), ...goldArenas(), showcaseLevel(), sampleLevel(), machinesLevel('table'), machinesLevel('van'),
  gatesLevel(), kitchenLevel(), snowLevel(), houseLevel(), spaceLevel(), gadgetsLevel(), boulderLevel(), scrollLevel(),
];

describe('ho-C24: every level starts mobile with real reach/grab/pull input', () => {
  for (const level of levels) test(level.id, async () => {
    const failures = [];
    for (const n of supportedCounts(level)) failures.push(...await scanStartup(level, n));
    expect(failures, 'each player moves >40px within 2 seconds in both directions, before any death').toEqual([]);
    expect(await scanOverlap(level), 'two players placed at the same spawn separate under opposite controls').toEqual([]);
  });
});

describe('ho-C24: screenshot levels, every edge/underside/mechanism, including gripped palms', () => {
  for (const id of ['table-15', 'multi-04', 'multi-09', 'gold-02']) test(id, async () => {
    const level = levels.find((l) => l.id === id)!;
    const result = await scanHands(level, supportedCounts(level)[0]!, 3);
    expect(result.sites).toBeGreaterThan(0);
    expect(result.gripSteps, 'the probes really acquired grips').toBeGreaterThan(0);
    expect(result.failures, 'no palm can enter a solid by more than 0.5px, even while holding another object').toEqual([]);
  });
});

describe('ho-C24: clean palms can still hide an elbow hooked around a thin platform', () => {
  for (const posture of ['ground', 'air'] as const) for (const direction of [1, -1]) for (const pattern of ['continuous', 'crawl'] as const) {
    test(`${posture}, direction ${direction}, ${pattern}`, async () => {
      const result = await scanTopology(topologyFixture(), 1, undefined, { posture, direction, pattern });
      expect(result.skipped).toEqual([]);
      expect(result.cases).toBe(1);
      expect(result.failures, 'the held hand really grips; the free elbow unhooks; horizontal movement exceeds 40px with clean palms').toEqual([]);
    });
  }
});

describe('ho-C24: real thin-platform topology regressions', () => {
  for (const scenario of [
    { id: 'kitchen-29', layout: 5, rect: 5, posture: 'ground', direction: 1, pattern: 'continuous' },
    { id: 'kitchen-30', layout: 5, rect: 5, posture: 'ground', direction: 1, pattern: 'crawl' },
    { id: 'table-14', layout: 1, rect: 8, posture: 'ground', direction: 1, pattern: 'continuous' },
    { id: 'fest-midautumn', layout: 1, rect: 6, posture: 'ground', direction: 1, pattern: 'crawl' },
    { id: 'fest-midautumn', layout: 1, rect: 6, posture: 'air', direction: -1, pattern: 'crawl' },
  ] as const) test(`${scenario.id} layout ${scenario.layout}, ${scenario.posture}, ${scenario.pattern}`, async () => {
    const level = levels.find((l) => l.id === scenario.id)!;
    const result = await scanTopology(level, scenario.layout, undefined, scenario);
    expect(result.skipped, 'the known safe local escape is actually exercised').toEqual([]);
    expect(result.cases).toBe(1);
    expect(result.failures, 'a genuinely fixed static anchor releases the wrapped free elbow without a death or embedded palm').toEqual([]);
  });
});

test('gold scans use the real ingot and separate gold spawn positions', async () => {
  const level = goldArenas()[1]!;
  const sim = await createSim(level, 2, scanRules(level));
  try {
    expect(sim.gold).not.toBeNull();
    expect(sim.props[sim.gold!.prop]!.kind).toBe('ingot');
    expect(sim.players[0]!.body.x).toBe(level.spawns![0]!.x);
    expect(sim.players[1]!.body.x).toBe(level.spawns![1]!.x);
  } finally { sim.destroy(); }
});

test('a real second player opens the pressure gate; a gripped hand squeezed into another solid releases', async () => {
  const level: Level = {
    id: 'stuck-pressure-gate', w: 1600, h: 1000, spawn: { x: 150, y: 814 }, deathY: 1100,
    goal: { x: 1450, y: 700, w: 100, h: 140 },
    rects: [{ x: 0, y: 850, w: 1600, h: 150 }, { x: 360, y: 400, w: 120, h: 24 }],
    plates: [{ x: 100, y: 838, w: 100, h: 12, opens: 'lift' }],
    gates: [{ id: 'lift', x: 360, y: 560, w: 120, h: 18, move: { x: 0, y: -250 }, speed: 100, hold: 0.1 }],
  };
  const sim = await createSim(level, 2);
  try {
    sim.teleport(0, 150, 814);
    sim.teleport(1, 420, 660, { hands: [{ x: 405, y: 578 }, { x: 435, y: 578 }] });
    let grabbedGate = false, squeezedRelease = false, opened = false;
    for (let f = 0; f < 480; f++) {
      sim.setInput(0, { ax: 0, ay: 0, gl: false, gr: false });
      sim.setInput(1, { ax: 0, ay: -1, gl: true, gr: true });
      sim.step(CFG.step);
      const p = sim.players[1]!;
      grabbedGate ||= p.arms.some((a) => !!a.grip && a.grip.rect === undefined);
      squeezedRelease ||= grabbedGate && p.arms.some((a) => a.slipCd > 0);
      opened ||= sim.gates[0]!.open === 1;
      for (const player of sim.players) if (!player.dead) for (const a of player.arms) {
        const depth = (sim as unknown as { embedDepth(pt: { x: number; y: number }): number }).embedDepth(a.hand);
        expect(depth).toBeLessThanOrEqual(0.5);
      }
    }
    expect(sim.plates[0]!.on, 'the activator really held the plate').toBe(true);
    expect(grabbedGate, 'the second player really acquired a grip on the moving gate').toBe(true);
    expect(opened, 'the gate actually moved through its complete opening stroke').toBe(true);
    expect(squeezedRelease, 'the compressed grip was released').toBe(true);
    // Move both players away using the normal positioning helper; no gate state is set by the test.
    sim.teleport(0, 50, 824);
    sim.teleport(1, 700, 824);
    for (let f = 0; f < 360; f++) {
      for (let i = 0; i < 2; i++) sim.setInput(i, { ax: 0, ay: 0, gl: false, gr: false });
      sim.step(CFG.step);
    }
    expect(sim.gates[0]!.open, 'releasing the plate really closes the gate').toBe(0);
  } finally { sim.destroy(); }
});
