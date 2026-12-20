import { describe, expect, test } from 'vitest';
import { CFG } from '../src/physics/config';
import { forPlayers } from '../src/physics/level';
import { runReplay } from '../src/physics/replay';
import { createSim } from '../src/physics/world';
import { constants, runInThisContext } from 'node:vm';
const probeModuleUrl = new URL('./probe.mjs', import.meta.url).href;
// Load the CLI as native ESM: Vitest's VM wrapper cannot evaluate its shebang on Windows.
const nativeImport = (url) => runInThisContext(`import(${JSON.stringify(url)})`, {
  importModuleDynamically: constants.USE_MAIN_CONTEXT_DEFAULT_LOADER,
});
const { probeV2WithPhysics } = await nativeImport(probeModuleUrl);
const rulesModuleUrl = new URL('./v2-rules.mjs', import.meta.url).href;
const {
  auditAllLevelSimilarities,
  checkV2CheckpointsAndDeaths,
  checkV2Replay,
  checkV2SafeGround,
  checkV2TrueObstacles,
  compareLevelPair,
  probeV2Levels,
  validateV2StaticRules,
} = await nativeImport(rulesModuleUrl);

const physics = { createSim, runReplay, CFG, forPlayers };
const dt = 1 / 60;

test('v2 workers match serial probe counts, first/far, verdicts and ordered messages', async () => {
  const flat = {
    w: 1200, h: 600, deathY: 680, stamina: false,
    spawn: { x: 90, y: 372 }, goal: { x: 150, y: 280, w: 900, h: 120 },
    rects: [{ x: 0, y: 400, w: 1100, h: 24, kind: 'ground' }],
  };
  const levels = [
    baseV2Level({ ...flat, id: 'parallel-solo', players: [1, 1] }),
    baseV2Level({ ...flat, id: 'parallel-pair', players: [2, 2], checkpoints: [{ x: 450, y: 372 }],
      gates: [{ x: 130, y: 150, w: 24, h: 250, move: { x: 0, y: -400 }, plates: [] }],
    }),
    baseV2Level({ id: 'parallel-four', players: [4, 4] }),
    baseV2Level({ ...flat, id: 'parallel-four-clears', players: [4, 4] }),
    baseV2Level({ ...flat, id: 'parallel-skip', players: [1, 1], tier: 0 }),
    baseV2Level({ ...flat, id: 'parallel-boundary', players: [1, 1], goal: { x: 0, y: 200, w: 1100, h: 300 } }),
  ];
  for (const [countAllSolo, soloMaxWins] of [[false, 2], [false, 10], [true, 2]]) {
    const options = { coopTries: 12, soloTries: 12, soloMaxWins, seconds: 0.5, countAllSolo };
    const serial = [];
    for (const level of levels) serial.push(await probeV2WithPhysics(physics, level, options));
    const oneLog = [], parallelLog = [];
    const one = await probeV2Levels(levels, {
      ...options, threads: 1, background: true, onPoolReady: (useAll) => useAll(),
      log: (line) => oneLog.push(line),
    });
    const parallel = await probeV2Levels(levels, { ...options, threads: 3, log: (line) => parallelLog.push(line) });
    expect(one).toEqual(serial);
    expect(parallel).toEqual(serial);
    expect(parallelLog.slice(1)).toEqual(oneLog.slice(1));
    expect(serial[0].soloMash.wins).toBeGreaterThan(2);
    expect(serial[2].fourPlayerPair.sections[0].wins).toBe(0);
    expect(serial[3].errors.length).toBeGreaterThan(0);
    expect(serial[5].soloMash.wins).toBe(countAllSolo ? 12 : soloMaxWins + 1);
  }
});

test('v2 worker failure identifies the level and probe and closes the pool', async () => {
  const level = baseV2Level({ id: 'broken-worker-level', players: [1, 1], rects: null });
  await expect(probeV2Levels([level], { threads: 2, background: true, soloTries: 2, seconds: 0.1 }))
    .rejects.toThrow(/broken-worker-level: v2 solo probe failed:/);
});

test('v2 workers can be cancelled when earlier level validation fails', async () => {
  const abort = new AbortController();
  const pending = probeV2Levels([baseV2Level()], { threads: 2, background: true, signal: abort.signal });
  const timer = setTimeout(() => abort.abort(), 500);
  try {
    await expect(pending).rejects.toThrow();
  } finally {
    clearTimeout(timer);
  }
});

function padInput(f, ax, ay, gl, gr, act) {
  const out = {
    seq: f,
    t: Math.round((f * 1000) / 60),
    ax: Math.max(-1, Math.min(1, ax)),
    ay: Math.max(-1, Math.min(1, ay)),
    gl: !!gl,
    gr: !!gr,
  };
  if (act) out.act = act;
  return out;
}

const nearRect = (pt, r, pad = 14) =>
  pt.x >= r.x - pad && pt.x <= r.x + r.w + pad && pt.y >= r.y - pad && pt.y <= r.y + r.h + pad;
const nearPt = (a, b, rad = 22) => Math.hypot(a.x - b.x, a.y - b.y) <= rad;
const aimAt = (from, to) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const m = Math.hypot(dx, dy) || 1;
  return { ax: dx / m, ay: dy / m };
};

/** 用闭环控制函数在真实 Sim 里录制一份纯手柄输入 Replay（不含任何瞬移或状态注入）。 */
async function recordReplay(level, players, stepControl, maxFrames = 2400) {
  const sim = await createSim(level, players, {
    mode: 'climb',
    ...(level.stamina ? { stamina: 'hard' } : {}),
  });
  const frames = [];
  try {
    for (let f = 0; f < maxFrames; f++) {
      const raw = stepControl(sim, f);
      const frame = raw.map((inp) => padInput(f, inp.ax, inp.ay, inp.gl, inp.gr, inp.act));
      frames.push(frame);
      frame.forEach((inp, i) => sim.setInput(i, inp));
      sim.step(dt);
      if (sim.won) break;
    }
    return { level: level.id, dt, players, frames };
  } finally {
    sim.destroy();
  }
}

/** 构造一套基础合法的 v2 小关骨架，各测试在此之上做「违反→红、改对→过」对照。 */
function baseV2Level(overrides = {}) {
  return {
    id: 'v2-fixture',
    v2: true,
    world: 'table',
    tier: 2,
    players: [2, 2],
    stamina: true,
    name: { zh: '试炼小关', en: 'Trial Fixture' },
    teaches: 'chain',
    w: 2400,
    h: 1100,
    deathY: 1180,
    spawn: { x: 120, y: 372 },
    goal: { x: 1550, y: 320, w: 200, h: 140 },
    checkpoints: [],
    par: { seconds: 45, deathsPerPlayer: 2 },
    rects: [
      { x: 0, y: 400, w: 240, h: 26, kind: 'ground', material: 'wood' },
      { x: 780, y: 430, w: 200, h: 26, kind: 'ground', material: 'wood' },
      { x: 1520, y: 460, w: 240, h: 26, kind: 'ground', material: 'wood' },
    ],
    ...overrides,
  };
}

describe('ho-G2 · v2 验收器六条铁律（违反即红、改对即过）', { timeout: 120_000 }, () => {
  test('规矩 1a（平台平移查重）：上下左右挪 ±240px（步长 20px）重合 > 35% 对 v2 判红，老关之间只警告不红，改异构后通过', () => {
    const oldA = {
      ...baseV2Level({ id: 'old-a', v2: undefined }),
      rects: [
        { x: 0, y: 500, w: 400, h: 30, kind: 'ground' },
        { x: 600, y: 420, w: 360, h: 30, kind: 'ground' },
        { x: 1200, y: 340, w: 420, h: 30, kind: 'ground' },
      ],
    };
    // 整体平移 (+40, +60) px：旧固定网格 y 差 60px 会漏检，平移扫描抓出 100% 重合
    const oldClone = {
      ...oldA,
      id: 'old-b',
      rects: oldA.rects.map((r) => ({ ...r, x: r.x + 40, y: r.y + 60 })),
    };
    const v2Clone = {
      ...oldClone,
      id: 'v2-shifted-clone',
      v2: true,
    };

    // 老关 vs 老关：只在 warnings 里列出，errors 为空（不红）
    const legacyOnly = auditAllLevelSimilarities([oldA, oldClone]);
    expect(legacyOnly.errors).toEqual([]);
    expect(legacyOnly.warnings.length).toBe(1);
    expect(legacyOnly.warnings[0].surfaceOverlap).toBeGreaterThan(0.95);

    // v2 关 vs 老关：进 errors（判红）
    const withV2Bad = auditAllLevelSimilarities([oldA, v2Clone]);
    expect(withV2Bad.errors.length).toBe(1);
    console.log('[Rule 1a VIOLATION]', withV2Bad.errors[0].message);
    expect(withV2Bad.errors[0].message).toContain('v2-shifted-clone');
    expect(withV2Bad.errors[0].message).toContain('平台面平移最大重合');

    // 改成完全不同高低错落的布局后：重合 ≤ 35%，通过
    const v2Good = {
      ...baseV2Level({ id: 'v2-unique-shape' }),
      rects: [
        { x: 0, y: 260, w: 220, h: 26, kind: 'ground' },
        { x: 760, y: 680, w: 180, h: 26, kind: 'ground' },
        { x: 1380, y: 180, w: 160, h: 26, kind: 'peg' },
        { x: 1960, y: 820, w: 220, h: 26, kind: 'ground' },
      ],
    };
    const withV2Good = auditAllLevelSimilarities([oldA, v2Good]);
    expect(withV2Good.errors).toEqual([]);
  });

  test('规矩 1b（机关种类与相对位置查重）：机关相对位置重合 > 40% 判红，调整机关搭配与位置后通过', () => {
    const refLevel = {
      ...baseV2Level({ id: 'old-mech-ref', v2: undefined }),
      rects: [
        { x: 0, y: 260, w: 220, h: 26, kind: 'ground' },
        { x: 1900, y: 820, w: 220, h: 26, kind: 'ground' },
      ],
      movers: [{ x: 400, y: 500, w: 120, h: 20, path: [{ x: 650, y: 500 }], speed: 120 }],
      spinners: [{ pivot: { x: 1050, y: 460 }, arms: 3, len: 130, spin: 1.4 }],
      pendulums: [{ pivot: { x: 1500, y: 240 }, len: 260, amp: 0.7, period: 2.4 }],
      hazards: [
        { x: 520, y: 980, w: 240, h: 30, kind: 'hot' },
        { x: 1240, y: 980, w: 240, h: 30, kind: 'zap' },
      ],
    };
    // 台面完全不同（重合 < 35%），但把同一套机关摆在几乎相同的相对位置（重合 100% > 40%）
    const v2SameMechs = {
      ...baseV2Level({ id: 'v2-copied-mechs', v2: true }),
      rects: [
        { x: 0, y: 620, w: 220, h: 26, kind: 'ground' },
        { x: 820, y: 310, w: 180, h: 26, kind: 'ground' },
        { x: 1620, y: 740, w: 220, h: 26, kind: 'ground' },
      ],
      movers: [{ x: 420, y: 520, w: 120, h: 20, path: [{ x: 660, y: 520 }], speed: 120 }],
      spinners: [{ pivot: { x: 1080, y: 480 }, arms: 4, len: 130, spin: -1.4 }],
      pendulums: [{ pivot: { x: 1520, y: 260 }, len: 260, amp: 0.7, period: 2.4 }],
      hazards: [
        { x: 540, y: 960, w: 240, h: 30, kind: 'spike' },
        { x: 1260, y: 960, w: 240, h: 30, kind: 'spike' },
      ],
    };

    const badPair = compareLevelPair(refLevel, v2SameMechs);
    expect(badPair.surfaceOverlap).toBeLessThanOrEqual(0.35);
    expect(badPair.mechSimilarity).toBeGreaterThan(0.4);
    const badAudit = auditAllLevelSimilarities([refLevel, v2SameMechs]);
    expect(badAudit.errors.length).toBe(1);
    console.log('[Rule 1b VIOLATION]', badAudit.errors[0].message);
    expect(badAudit.errors[0].message).toContain('机关种类与相对位置重合');

    // 换成不同的机关组合与方位后：机关重合 ≤ 40%，通过
    const v2DifferentMechs = {
      ...v2SameMechs,
      id: 'v2-fresh-mechs',
      movers: undefined,
      spinners: undefined,
      pendulums: [{ pivot: { x: 580, y: 180 }, len: 220, amp: 0.6, period: 2.5 }],
      winds: [{ x: 1120, y: 260, w: 320, h: 300, dir: 'left', force: 1.2 }],
      ropes: [{ anchor: { x: 1480, y: 160 }, segments: 6, segLen: 34 }],
      hazards: [{ x: 900, y: 300, w: 80, h: 16, kind: 'zap' }],
    };
    const goodAudit = auditAllLevelSimilarities([refLevel, v2DifferentMechs]);
    expect(goodAudit.errors).toEqual([]);
  });

  test('规矩 2（安全平地封顶）：安全 ground 总宽 > 30% 或非起终点单块 > 260px 判红，收窄或铺危险后通过', () => {
    // 违反 2a：总安全平地 350 + 250 + 350 = 950 px / 2400 px = 39.6% > 30%
    const tooMuchFloor = baseV2Level({
      id: 'v2-wide-floor',
      w: 2400,
      rects: [
        { x: 0, y: 400, w: 350, h: 26, kind: 'ground' },
        { x: 860, y: 430, w: 250, h: 26, kind: 'ground' },
        { x: 1640, y: 460, w: 350, h: 26, kind: 'ground' },
      ],
      goal: { x: 1680, y: 320, w: 200, h: 140 },
    });
    const errTotal = checkV2SafeGround(tooMuchFloor);
    expect(errTotal.length).toBeGreaterThan(0);
    console.log('[Rule 2a VIOLATION]', errTotal[0]);
    expect(errTotal[0]).toContain('安全平地总宽');

    // 违反 2b：总宽 200 + 300 + 200 = 700 / 2800 = 25% ≤ 30%，但中间单块 300 px > 260 px
    const tooWideMiddle = baseV2Level({
      id: 'v2-wide-middle-piece',
      w: 2800,
      rects: [
        { x: 0, y: 400, w: 200, h: 26, kind: 'ground' },
        { x: 760, y: 430, w: 300, h: 26, kind: 'ground' },
        { x: 1660, y: 460, w: 200, h: 26, kind: 'ground' },
      ],
      goal: { x: 1660, y: 320, w: 200, h: 140 },
    });
    const errSingle = checkV2SafeGround(tooWideMiddle);
    expect(errSingle.length).toBe(1);
    console.log('[Rule 2b VIOLATION]', errSingle[0]);
    expect(errSingle[0]).toContain('超过单块上限 260 px');

    // 改对：中间台收窄至 220 px，另有一块坑底垫板被尖刺全覆盖（不计入安全平地），总宽 620 / 2800 = 22.1% ≤ 30%
    const fixedFloor = {
      ...tooWideMiddle,
      id: 'v2-safe-floor-ok',
      rects: [
        { x: 0, y: 400, w: 200, h: 26, kind: 'ground' },
        { x: 200, y: 1060, w: 560, h: 40, kind: 'ground' }, // 坑底尖刺垫板
        { x: 760, y: 430, w: 220, h: 26, kind: 'ground' },
        { x: 1560, y: 460, w: 200, h: 26, kind: 'ground' },
      ],
      hazards: [{ x: 200, y: 1024, w: 560, h: 36, kind: 'spike' }],
      goal: { x: 1560, y: 320, w: 200, h: 140 },
    };
    expect(checkV2SafeGround(fixedFloor)).toEqual([]);
  });

  test('规矩 3a（两人关真空隙/真高墙）：空隙中间挂动台或挂桩导致真空隙不足判红，去掉辅助或改真高墙后通过', () => {
    // 表面上看有两处 540px 空隙，但第一处空隙里塞了移动平台，扣掉后只剩 1 处达标 → 红
    const fakeGap2P = baseV2Level({
      id: 'v2-2p-fake-gap',
      players: [2, 2],
      movers: [{ x: 340, y: 400, w: 120, h: 20, path: [{ x: 560, y: 400 }], speed: 100 }],
    });
    const err2P = checkV2TrueObstacles(fakeGap2P);
    expect(err2P.length).toBe(1);
    console.log('[Rule 3a VIOLATION]', err2P[0]);
    expect(err2P[0]).toContain('两人关扣除会动的、能挂的东西后，达标障碍仅 1 处');

    // 改对方式 1：撤掉移动平台，保留两处真 540px / 540px 空隙 → 过
    const realTwoGaps = { ...fakeGap2P, id: 'v2-2p-two-gaps-ok', movers: undefined };
    expect(checkV2TrueObstacles(realTwoGaps)).toEqual([]);

    // 改对方式 2：1 处 540px 真空隙 + 1 面 360px 抓不住（grab: false）的高墙 → 合计 2 处达标 → 过
    const gapPlusWall2P = baseV2Level({
      id: 'v2-2p-gap-and-wall-ok',
      players: [2, 2],
      rects: [
        { x: 0, y: 560, w: 240, h: 26, kind: 'ground' },
        { x: 240, y: 200, w: 60, h: 400, kind: 'wall', grab: false }, // 560 -> 200 = 360px 真高墙
        { x: 300, y: 200, w: 180, h: 26, kind: 'ground' },
        { x: 1040, y: 240, w: 240, h: 26, kind: 'ground' }, // 1040 - 480 = 560px 真空隙
      ],
      spawn: { x: 100, y: 532 },
      goal: { x: 1060, y: 100, w: 200, h: 140 },
    });
    expect(checkV2TrueObstacles(gapPlusWall2P)).toEqual([]);
  });

  test('规矩 3b（三四人关真空隙/真高墙）：最大空隙 < 750px 且高墙 < 500px 判红，扩至 ≥ 750px 空隙或 ≥ 500px 电墙后通过', () => {
    const tooNarrowFor4P = baseV2Level({
      id: 'v2-4p-small-gap',
      players: [3, 4],
      rects: [
        { x: 0, y: 400, w: 240, h: 26, kind: 'ground' },
        { x: 840, y: 430, w: 200, h: 26, kind: 'ground' }, // 600px < 750px
        { x: 1640, y: 460, w: 240, h: 26, kind: 'ground' }, // 600px < 750px
      ],
      goal: { x: 1660, y: 320, w: 200, h: 140 },
    });
    const err4P = checkV2TrueObstacles(tooNarrowFor4P);
    expect(err4P.length).toBe(1);
    console.log('[Rule 3b VIOLATION]', err4P[0]);
    expect(err4P[0]).toContain('三四人关扣除会动的、能挂的东西后，达标障碍仅 0 处');

    // 改对 A：840px 真空隙（≥ 750px）
    const wideCanyon4P = {
      ...tooNarrowFor4P,
      id: 'v2-4p-canyon-ok',
      rects: [
        { x: 0, y: 400, w: 260, h: 26, kind: 'ground' },
        { x: 1100, y: 440, w: 260, h: 26, kind: 'ground' }, // 840px 真空隙
      ],
      goal: { x: 1130, y: 300, w: 200, h: 140 },
    };
    expect(checkV2TrueObstacles(wideCanyon4P)).toEqual([]);

    // 改对 B：560px 带电高墙（≥ 500px，墙顶留 40px 翻台沿口）
    const highZapWall4P = baseV2Level({
      id: 'v2-4p-wall-ok',
      players: [4, 4],
      rects: [
        { x: 0, y: 780, w: 260, h: 40, kind: 'ground' },
        { x: 260, y: 220, w: 60, h: 600, kind: 'wall' },
        { x: 320, y: 220, w: 240, h: 30, kind: 'ground' },
      ],
      hazards: [{ x: 244, y: 260, w: 16, h: 520, kind: 'zap' }],
      spawn: { x: 90, y: 750 },
      goal: { x: 340, y: 80, w: 200, h: 140 },
    });
    expect(checkV2TrueObstacles(highZapWall4P)).toEqual([]);
  });

  test('规矩 4a & 4c（两人关反证门全开 1P 0/300 + 回放正证 ≥ 3 次双人同时悬空互抓）：违反判红，真双人关全过', async () => {
    // 违反 4a 的假合作关：只有门和双拉杆挡路，平地直接连通；门全开、拉杆全拉下后单人探针一冲即过
    const gateOnlyFake2P = baseV2Level({
      id: 'v2-2p-gate-fake',
      players: [2, 2],
      w: 2400,
      rects: [{ x: 0, y: 500, w: 680, h: 30, kind: 'ground' }],
      levers: [
        { x: 100, y: 380, opens: 'lockA' },
        { x: 440, y: 380, opens: 'lockA' },
      ],
      gates: [{ id: 'lockA', x: 340, y: 200, w: 30, h: 300, move: { x: 0, y: -280 }, all: true, grab: false }],
      spawn: { x: 90, y: 468 },
      goal: { x: 470, y: 360, w: 190, h: 140 },
    });
    const fakeProbe = await probeV2WithPhysics(physics, gateOnlyFake2P, { coopTries: 300, seconds: 8 });
    expect(fakeProbe.errors.length).toBeGreaterThan(0);
    console.log('[Rule 4a VIOLATION]', fakeProbe.errors[0]);
    expect(fakeProbe.errors[0]).toContain('门全打开、拉杆全拉下后，单人探针 300 次仍能跑通');

    // 真 2P 峡谷关：两段 470px 真空隙（总安全平地 220 + 180 + 220 = 620 / 2400 = 25.8% ≤ 30%），单人 300 次 0/300
    const true2PLevel = baseV2Level({
      id: 'v2-2p-real-canyon',
      players: [2, 2],
      stamina: false,
      w: 2400,
      h: 1300,
      deathY: 1380,
      spawn: { x: 110, y: 332 },
      goal: { x: 1410, y: 640, w: 210, h: 140 },
      par: { seconds: 45, deathsPerPlayer: 3 },
      rects: [
        { x: 0, y: 360, w: 220, h: 24, kind: 'ground', material: 'wood' },
        { x: 195, y: 255, w: 55, h: 18, kind: 'peg', material: 'wood' }, // 右端 x=250
        { x: 720, y: 570, w: 180, h: 24, kind: 'ground', material: 'wood' }, // 720 - 250 = 470px 真空隙
        { x: 885, y: 465, w: 55, h: 18, kind: 'peg', material: 'wood' }, // 右端 x=940
        { x: 1410, y: 780, w: 220, h: 24, kind: 'ground', material: 'wood' }, // 1410 - 940 = 470px 真空隙
      ],
    });
    expect(validateV2StaticRules(true2PLevel)).toEqual([]);

    // 违反 4c：在一个短回放小关上只有 1 次双人悬空互抓就进终点 → 红
    const short2PLevel = baseV2Level({
      id: 'v2-2p-few-grabs',
      players: [2, 2],
      rects: [{ x: 0, y: 400, w: 320, h: 24, kind: 'ground' }],
      spawn: { x: 80, y: 372 },
      goal: { x: 180, y: 260, w: 130, h: 140 },
    });
    const oneGrabReplay = await recordReplay(
      short2PLevel,
      2,
      () => [
        { ax: 0.7, ay: 0.2, gl: false, gr: true },
        { ax: 0.7, ay: 0.2, gl: false, gr: true },
      ],
      180,
    );
    const bad2PReplayCheck = await checkV2Replay(physics, short2PLevel, oneGrabReplay);
    expect(bad2PReplayCheck.result.won).toBe(true);
    expect(bad2PReplayCheck.errors.some((e) => e.includes('两人同时悬空仅'))).toBe(true);
    console.log('[Rule 4c VIOLATION]', bad2PReplayCheck.errors.find((e) => e.includes('两人同时悬空仅')));

    // 改对 4c：在真 2P 关上用纯手柄输入完成 ≥ 3 次独立双人同时悬空互抓并越过两道 470px 峡谷全员进终点
    let stage2 = 0;
    let swing2 = 0;
    let pulseDone = 0;
    const good2PReplay = await recordReplay(
      true2PLevel,
      2,
      (sim, f) => {
        const [p0, p1] = sim.players;
        const [floor1, peg1, midBank, peg2, goalBank] = sim.level.rects;
        const holdFloor = (p, fl) => ({ ax: 0, ay: 1, gl: false, gr: nearRect(p.arms[1].hand, fl) });
        const crawlOn = (p, fl) =>
          f % 28 < 12
            ? { ax: 0.8, ay: 0.7, gl: false, gr: false }
            : { ax: 0.8, ay: 0.15, gl: false, gr: nearRect(p.arms[1].hand, fl) };

        if (stage2 === 0) {
          // P1 左手精准抓头顶 peg1 右端，挂到 x≈245 崖外悬空，右手自然下垂
          if (p1.arms[0].grip?.rect !== peg1) {
            if (p1.body.x < 185) return [holdFloor(p0, floor1), crawlOn(p1, floor1)];
            const aim = aimAt(p1.body, { x: 242, y: 264 });
            return [holdFloor(p0, floor1), { ...aim, gl: nearRect(p1.arms[0].hand, peg1), gr: false }];
          }
          // P0 爬出 x=220 崖边，精准手抓 P1 下垂的右手腕
          const p0Linked = p0.arms[0].grip?.kind === 'player' && !p0.ground;
          if (!p0Linked) {
            if (p0.body.x < 224 && pulseDone === 0) {
              return [crawlOn(p0, floor1), { ax: 0.4, ay: 0.85, gl: true, gr: false }];
            }
            const palm = p1.arms[1].hand;
            const aim = aimAt(p0.body, palm);
            return [
              {
                ...aim,
                gl: nearPt(p0.arms[0].hand, palm, 25) || (p0.body.y > p1.body.y + 40 && nearPt(p0.arms[0].hand, p1.body, 36)),
                gr: false,
              },
              { ax: 0.2, ay: 0.95, gl: true, gr: false },
            ];
          }
          swing2++;
          // 在悬垂平衡处短暂松开 2 帧（位移 < 1px）再抓回两次，形成 3 次独立的双人同时悬空互抓
          if (pulseDone < 2 && swing2 >= 16) {
            pulseDone++;
            swing2 = 0;
            const palm = p1.arms[1].hand;
            return [
              { ...aimAt(p0.body, palm), gl: false, gr: false },
              { ax: 0.2, ay: 0.95, gl: true, gr: false },
            ];
          }
          if (swing2 >= 120 && p0.body.x > 310 && p0.body.vx > 260 && p0.body.vy < -100) {
            stage2 = 1;
            swing2 = 0;
            return [
              { ax: 1, ay: -0.25, gl: false, gr: false },
              { ax: 1, ay: -0.2, gl: true, gr: false },
            ];
          }
          const dir = Math.sin(swing2 * dt * 3) >= 0 ? 1 : -1;
          return [
            { ax: dir, ay: -0.3, gl: true, gr: false },
            { ax: dir * 0.4, ay: 0.6, gl: true, gr: false },
          ];
        }

        // 阶段 1：P0 落在中间台 midBank（x=720..900, y=570），P1 松手落渊后由 P0 召唤到中间台
        if (stage2 === 1) {
          swing2++;
          const p0OnMid = p0.ground && p0.body.x >= 725 && p0.body.x <= 895 && Math.abs(p0.body.vx) < 40;
          if (!p0OnMid) {
            const overMid = p0.body.x >= 700;
            const holdingMid = p0.arms.some((a) => a.grip?.rect === midBank);
            return [
              overMid
                ? { ax: p0.body.x > 800 ? -0.6 : 0.2, ay: holdingMid && p0.body.y > 565 ? -0.9 : 0.9, gl: true, gr: true }
                : { ax: 1, ay: 0.1, gl: swing2 > 8 && p0.body.x > 640, gr: swing2 > 8 && p0.body.x > 640 },
              { ax: 0, ay: 1, gl: true, gr: false },
            ];
          }
          if (!p1.dead && p1.body.x < 680) {
            return [holdFloor(p0, midBank), { ax: 0, ay: 1, gl: false, gr: false }];
          }
          if (p1.dead) {
            return [{ ...holdFloor(p0, midBank), act: 'summon' }, { ax: 0, ay: 0, gl: false, gr: false }];
          }
          if (p1.ground && p1.body.x >= 720) {
            stage2 = 2;
            swing2 = 0;
          }
          return [holdFloor(p0, midBank), holdFloor(p1, midBank)];
        }

        // 阶段 2：在中间台由 P1 抓头顶 peg2，P0 手抓手摆荡甩上终点台 goalBank（x=1410..1630, y=780）
        if (stage2 === 2) {
          if (p1.arms[0].grip?.rect !== peg2) {
            if (p1.body.x < 875) return [holdFloor(p0, midBank), crawlOn(p1, midBank)];
            const aim = aimAt(p1.body, { x: 932, y: 474 });
            return [holdFloor(p0, midBank), { ...aim, gl: nearRect(p1.arms[0].hand, peg2), gr: false }];
          }
          const p0Linked = p0.arms[0].grip?.kind === 'player' && !p0.ground;
          if (!p0Linked) {
            if (p0.body.x < 904) {
              return [crawlOn(p0, midBank), { ax: 0.4, ay: 0.85, gl: true, gr: false }];
            }
            const palm = p1.arms[1].hand;
            const aim = aimAt(p0.body, palm);
            return [
              {
                ...aim,
                gl: nearPt(p0.arms[0].hand, palm, 25) || (p0.body.y > p1.body.y + 40 && nearPt(p0.arms[0].hand, p1.body, 36)),
                gr: false,
              },
              { ax: 0.2, ay: 0.95, gl: true, gr: false },
            ];
          }
          swing2++;
          if (swing2 >= 120 && p0.body.x > 1000 && p0.body.vx > 260 && p0.body.vy < -100) {
            stage2 = 3;
            swing2 = 0;
            return [
              { ax: 1, ay: -0.25, gl: false, gr: false },
              { ax: 1, ay: -0.2, gl: true, gr: false },
            ];
          }
          const dir = Math.sin(swing2 * dt * 3) >= 0 ? 1 : -1;
          return [
            { ax: dir, ay: -0.3, gl: true, gr: false },
            { ax: dir * 0.4, ay: 0.6, gl: true, gr: false },
          ];
        }

        // 阶段 3：P0 落上终点台并召唤 P1 全员过关
        swing2++;
        const p0OnGoal = p0.ground && p0.body.x >= 1420 && Math.abs(p0.body.vx) < 40;
        if (!p0OnGoal) {
          const overGoal = p0.body.x >= 1390;
          const holdingG = p0.arms.some((a) => a.grip?.rect === goalBank);
          return [
            overGoal
              ? { ax: p0.body.x > 1500 ? -0.6 : 0.2, ay: holdingG && p0.body.y > 775 ? -0.9 : 0.9, gl: true, gr: true }
              : { ax: 1, ay: 0.1, gl: swing2 > 8 && p0.body.x > 1330, gr: swing2 > 8 && p0.body.x > 1330 },
            { ax: 0, ay: 1, gl: true, gr: false },
          ];
        }
        if (!p1.dead && p1.body.x < 1350) {
          return [holdFloor(p0, goalBank), { ax: 0, ay: 1, gl: false, gr: false }];
        }
        if (p1.dead) {
          return [{ ...holdFloor(p0, goalBank), act: 'summon' }, { ax: 0, ay: 0, gl: false, gr: false }];
        }
        return [
          p0.body.x < 1470 ? crawlOn(p0, goalBank) : holdFloor(p0, goalBank),
          p1.body.x < 1470 ? crawlOn(p1, goalBank) : holdFloor(p1, goalBank),
        ];
      },
      2600,
    );

    const good2PReplayCheck = await checkV2Replay(physics, true2PLevel, good2PReplay);
    expect(good2PReplayCheck.errors).toEqual([]);
    expect(good2PReplayCheck.result.won).toBe(true);
    expect(good2PReplayCheck.airbornePairGrabs).toBeGreaterThanOrEqual(3);

    const real2PProbe = await probeV2WithPhysics(physics, true2PLevel, { coopTries: 300, seconds: 6 });
    expect(real2PProbe.gatesOpenSolo.sections[0].wins).toBe(0);
    expect(real2PProbe.errors).toEqual([]);
  });

  test('规矩 4b & 4d（四人关反证 2P 0/300 + 回放正证 ≥ 3 人连成一串）：假四人关被双人探针识破判红，真四人关全过', async () => {
    // 违反 4b：标成 [4, 4] 四人关，但峡谷仅 520px（双人手拉手即可甩进终点）→ 2P 探针 300 次识破判红
    const fake4PLevel = baseV2Level({
      id: 'v2-4p-fake-520',
      players: [4, 4],
      w: 2200,
      spawn: { x: 90, y: 372 },
      goal: { x: 780, y: 310, w: 220, h: 150 },
      rects: [
        { x: 0, y: 400, w: 260, h: 24, kind: 'ground', material: 'wood' },
        { x: 780, y: 460, w: 240, h: 24, kind: 'ground', material: 'wood' }, // 520px：双人链能过
      ],
    });
    const fake4PProbe = await probeV2WithPhysics(physics, fake4PLevel, { coopTries: 300, seconds: 8 });
    expect(fake4PProbe.errors.some((e) => e.includes('四人关两个人的探针'))).toBe(true);
    console.log('[Rule 4b VIOLATION]', fake4PProbe.errors.find((e) => e.includes('四人关两个人的探针')));

    // 违反 4d：4 人在平地上互相抓着进终点（没人悬空成 3+ 人链）→ 回放正证判红
    const flat4PLevel = baseV2Level({
      id: 'v2-4p-no-chain',
      players: [4, 4],
      rects: [{ x: 0, y: 400, w: 420, h: 24, kind: 'ground' }],
      spawn: { x: 60, y: 372 },
      goal: { x: 220, y: 260, w: 180, h: 140 },
    });
    const flat4PReplay = await recordReplay(
      flat4PLevel,
      4,
      (_, f) =>
        [0, 1, 2, 3].map(() =>
          f % 50 < 20 ? { ax: 0.7, ay: 0.7, gl: false, gr: false } : { ax: 0.7, ay: 0.15, gl: false, gr: true },
        ),
      300,
    );
    const bad4PChainCheck = await checkV2Replay(physics, flat4PLevel, flat4PReplay);
    expect(bad4PChainCheck.result.won).toBe(true);
    expect(bad4PChainCheck.errors.some((e) => e.includes('四人关回放里最长抓人连串'))).toBe(true);
    console.log('[Rule 4d VIOLATION]', bad4PChainCheck.errors.find((e) => e.includes('四人关回放里最长抓人连串')));

    // 改对 4b & 4d：真四人关，860px 无辅助大峡谷（≥ 750px），1P 与 2P 探针各 300 次均为 0/300，4P 手拉手成 4 人链甩过对岸全员到顶
    const real4PLevel = baseV2Level({
      id: 'v2-4p-real-860',
      players: [4, 4],
      stamina: false,
      w: 2400,
      h: 1700,
      deathY: 1780,
      spawn: { x: 80, y: 332 },
      goal: { x: 1140, y: 410, w: 260, h: 160 },
      par: { seconds: 60, deathsPerPlayer: 2 },
      rects: [
        { x: 0, y: 360, w: 260, h: 20, kind: 'ground', material: 'wood' },
        { x: 1120, y: 560, w: 300, h: 24, kind: 'ground', material: 'wood' }, // 1120 - 260 = 860px 真空隙
      ],
    });
    expect(validateV2StaticRules(real4PLevel)).toEqual([]);

    // 纯输入录制 4 人回放：P3 抓左岸崖角作锚，P2 → P1 → P0 依次蓄力跃出崖边手拉手串成 4 人悬空长链，摆荡蓄势后甩上 860px 对岸并召唤全员进终点
    let phase4 = 0;
    let swing4 = 0;
    let hopTick4 = 0;
    const good4PReplay = await recordReplay(
      real4PLevel,
      4,
      (sim, f) => {
        const [p0, p1, p2, p3] = sim.players;
        const [startFloor, goalBank] = sim.level.rects;
        const idle = () => ({ ax: 0, ay: 0, gl: false, gr: false });
        const lungeRight = (p) => {
          const k = hopTick4++ % 52;
          if (k < 14) {
            return {
              ax: 0,
              ay: 1,
              gl: false,
              gr: p.arms[1].grip?.rect === startFloor || nearRect(p.arms[1].hand, startFloor, 16),
            };
          }
          if (k < 32) return { ax: 1, ay: -0.35, gl: false, gr: true };
          return { ax: 1, ay: -0.1, gl: false, gr: false };
        };

        if (phase4 === 0) {
          const p3Anchored = p3.arms[0].grip?.rect === startFloor && !p3.ground;
          if (!p3Anchored) {
            if (p3.ground && p3.body.x < 258) {
              return [idle(), idle(), idle(), lungeRight(p3)];
            }
            const aim = aimAt(p3.body, { x: 258, y: 370 });
            return [
              idle(),
              idle(),
              idle(),
              { ...aim, gl: p3.arms[0].grip?.rect === startFloor || nearRect(p3.arms[0].hand, startFloor, 16), gr: false },
            ];
          }

          const p2Linked = p2.arms[0].grip?.kind === 'player' && p2.arms[0].grip.player === 3 && !p2.ground;
          if (!p2Linked) {
            const palm3 = p3.arms[1].hand;
            if (p2.ground && p2.arms[0].grip?.kind !== 'player') {
              return [idle(), idle(), lungeRight(p2), { ax: 0.15, ay: 1, gl: true, gr: false }];
            }
            return [
              idle(),
              idle(),
              { ...aimAt(p2.body, palm3), gl: p2.arms[0].grip?.kind === 'player' || nearPt(p2.arms[0].hand, palm3, 24), gr: false },
              { ax: 0.15, ay: 1, gl: true, gr: false },
            ];
          }

          const p1Linked = p1.arms[0].grip?.kind === 'player' && p1.arms[0].grip.player === 2 && !p1.ground;
          if (!p1Linked) {
            const palm2 = p2.arms[1].hand;
            if (p1.ground && p1.arms[0].grip?.kind !== 'player') {
              return [idle(), lungeRight(p1), { ax: 0.1, ay: 1, gl: true, gr: false }, { ax: 0.15, ay: 1, gl: true, gr: false }];
            }
            return [
              idle(),
              { ...aimAt(p1.body, palm2), gl: p1.arms[0].grip?.kind === 'player' || nearPt(p1.arms[0].hand, palm2, 25), gr: false },
              { ax: 0.1, ay: 1, gl: true, gr: false },
              { ax: 0.15, ay: 1, gl: true, gr: false },
            ];
          }

          const p0Linked = p0.arms[0].grip?.kind === 'player' && p0.arms[0].grip.player === 1 && !p0.ground;
          if (!p0Linked) {
            const palm1 = p1.arms[1].hand;
            if (p0.ground && p0.arms[0].grip?.kind !== 'player') {
              return [
                lungeRight(p0),
                { ax: 0.1, ay: 1, gl: true, gr: false },
                { ax: 0.1, ay: 1, gl: true, gr: false },
                { ax: 0.15, ay: 1, gl: true, gr: false },
              ];
            }
            return [
              { ...aimAt(p0.body, palm1), gl: p0.arms[0].grip?.kind === 'player' || nearPt(p0.arms[0].hand, palm1, 26), gr: false },
              { ax: 0.1, ay: 1, gl: true, gr: false },
              { ax: 0.1, ay: 1, gl: true, gr: false },
              { ax: 0.15, ay: 1, gl: true, gr: false },
            ];
          }

          swing4++;
          if (p0.arms[1].grip?.rect === goalBank || swing4 === 39) {
            phase4 = 1;
            swing4 = 0;
          }
          const dir = Math.sin(swing4 * dt * 3) > 0 ? 1 : -1;
          const reachGoal = p0.body.x > 930;
          return [
            reachGoal
              ? { ...aimAt(p0.body, { x: 1135, y: 568 }), gl: phase4 === 0, gr: nearRect(p0.arms[1].hand, goalBank, 16) }
              : { ax: dir, ay: -0.3, gl: phase4 === 0, gr: false },
            { ax: dir, ay: -0.3, gl: true, gr: false },
            { ax: dir, ay: -0.3, gl: true, gr: false },
            { ax: dir, ay: -0.3, gl: true, gr: false },
          ];
        }

        swing4++;
        const p0OnBank = p0.ground && p0.body.x >= 1135 && Math.abs(p0.body.vx) < 40;
        if (!p0OnBank) {
          const holdingG = p0.arms.some((a) => a.grip?.rect === goalBank);
          if (holdingG || (p0.ground && p0.body.x >= 1125)) {
            return [
              {
                ax: p0.body.x > 1280 ? -1 : 0,
                ay: 1,
                gl: nearRect(p0.arms[0].hand, goalBank, 16),
                gr: p0.arms[1].grip?.rect === goalBank || nearRect(p0.arms[1].hand, goalBank, 16),
              },
              idle(),
              idle(),
              idle(),
            ];
          }
          return [
            {
              ax: p0.body.x > 1220 ? -1 : 0.7,
              ay: 0.8,
              gl: swing4 > 8 && nearRect(p0.arms[0].hand, goalBank, 16),
              gr: swing4 > 8 && nearRect(p0.arms[1].hand, goalBank, 16),
            },
            idle(),
            idle(),
            idle(),
          ];
        }

        if ([p1, p2, p3].some((q) => !q.dead && q.body.x < 1050)) {
          return [idle(), idle(), idle(), idle()];
        }
        if ([p1, p2, p3].some((q) => q.dead)) {
          return [{ ax: 0, ay: 0, gl: false, gr: false, act: 'summon' }, idle(), idle(), idle()];
        }
        return [p0, p1, p2, p3].map((q) =>
          q.body.x < 1160
            ? f % 24 < 10
              ? { ax: 0.85, ay: 0.75, gl: false, gr: false }
              : { ax: 0.85, ay: 0.15, gl: false, gr: nearRect(q.arms[1].hand, goalBank, 16) }
            : idle(),
        );
      },
      2600,
    );

    const good4PCheck = await checkV2Replay(physics, real4PLevel, good4PReplay);
    expect(good4PCheck.errors).toEqual([]);
    expect(good4PCheck.result.won).toBe(true);
    expect(good4PCheck.maxChainLength).toBeGreaterThanOrEqual(3);

    const real4PProbe = await probeV2WithPhysics(physics, real4PLevel, { coopTries: 300, seconds: 6 });
    expect(real4PProbe.gatesOpenSolo.sections[0].wins).toBe(0);
    expect(real4PProbe.fourPlayerPair.sections[0].wins).toBe(0);
    expect(real4PProbe.errors).toEqual([]);
  });

  test('规矩 5（单人困难关乱按过不去）：乱按 200 次通过 > 5 次判红，改为精密连荡路线后回放能过且乱按 ≤ 5/200', async () => {
    // 违反：单人困难关只有 40px 小缝，探针乱按 200 次大量通关 → 红
    const easySoloHard = baseV2Level({
      id: 'v2-1p-too-easy',
      players: [1, 1],
      tier: 2,
      w: 1800,
      spawn: { x: 90, y: 472 },
      goal: { x: 300, y: 360, w: 200, h: 140 },
      rects: [
        { x: 0, y: 500, w: 220, h: 26, kind: 'ground', material: 'wood' },
        { x: 260, y: 500, w: 260, h: 26, kind: 'ground', material: 'wood' },
      ],
    });
    const easySoloReplay = await recordReplay(
      easySoloHard,
      1,
      (_, f) => [f % 50 < 20 ? { ax: 0.7, ay: 0.7, gl: false, gr: false } : { ax: 0.7, ay: 0.15, gl: false, gr: true }],
      360,
    );
    expect((await checkV2Replay(physics, easySoloHard, easySoloReplay)).errors).toEqual([]);
    const badSoloProbe = await probeV2WithPhysics(physics, easySoloHard, {
      soloTries: 200,
      countAllSolo: true,
      seconds: 6,
    });
    expect(badSoloProbe.errors.length).toBe(1);
    console.log('[Rule 5 VIOLATION]', badSoloProbe.errors[0]);
    expect(badSoloProbe.errors[0]).toContain('单人困难关探针乱按 200 次通过了');

    // 改对：出生台右侧紧贴电网封死无脑右冲，玩家需先向左爬上 460px 高竖壁再沿顶梁向左爬进高台终点
    const hardSoloLevel = baseV2Level({
      id: 'v2-1p-precision',
      players: [1, 1],
      tier: 2,
      stamina: false,
      w: 2000,
      h: 900,
      deathY: 980,
      spawn: { x: 700, y: 652 },
      goal: { x: 210, y: 80, w: 180, h: 140 },
      par: { seconds: 40, deathsPerPlayer: 2 },
      rects: [
        { x: 620, y: 680, w: 150, h: 26, kind: 'ground', material: 'wood' },
        { x: 580, y: 220, w: 40, h: 486, kind: 'wall', material: 'wood' },
        { x: 390, y: 220, w: 190, h: 24, kind: 'step', material: 'wood' },
        { x: 200, y: 220, w: 190, h: 26, kind: 'ground', material: 'wood' },
      ],
      hazards: [
        { x: 782, y: 420, w: 26, h: 320, kind: 'zap' },
        { x: 160, y: 820, w: 960, h: 30, kind: 'hot' },
      ],
    });
    expect(validateV2StaticRules(hardSoloLevel)).toEqual([]);

    const hardSoloReplay = await recordReplay(
      hardSoloLevel,
      1,
      (sim, f) => {
        const p = sim.players[0];
        // 还没摸到左边的竖墙（x=620）：先向左爬近竖墙
        if (p.body.x > 646 && p.body.y > 600) {
          return [
            f % 32 < 12
              ? { ax: -0.7, ay: 0.7, gl: false, gr: false }
              : { ax: -0.7, ay: 0.15, gl: true, gr: false },
          ];
        }
        // 顺着竖墙右侧面交替左右手往上爬到墙顶 y < 198
        if (p.body.y > 198 && p.body.x > 520) {
          const cycle = f % 64;
          if (cycle < 18) return [{ ax: -0.55, ay: -0.85, gl: true, gr: false }];
          if (cycle < 30) return [{ ax: -0.3, ay: -1, gl: true, gr: true }];
          if (cycle < 48) return [{ ax: -0.55, ay: -0.85, gl: false, gr: true }];
          return [{ ax: -0.3, ay: -1, gl: true, gr: true }];
        }
        // 爬上墙顶后沿顶梁向左爬进终点框（x=210..390, y=80..220）
        return [
          f % 36 < 14
            ? { ax: -0.7, ay: 0.7, gl: false, gr: false }
            : { ax: -0.7, ay: 0.15, gl: true, gr: false },
        ];
      },
      1200,
    );

    const soloRepCheck = await checkV2Replay(physics, hardSoloLevel, hardSoloReplay);
    expect(soloRepCheck.errors).toEqual([]);
    expect(soloRepCheck.result.won).toBe(true);

    const goodSoloProbe = await probeV2WithPhysics(physics, hardSoloLevel, {
      soloTries: 200,
      countAllSolo: true,
      seconds: 8,
    });
    expect(goodSoloProbe.soloMash.wins).toBeLessThanOrEqual(5);
    expect(goodSoloProbe.errors).toEqual([]);
  });

  test('规矩 6（检查点和死亡预算）：检查点过多、间距 < 1100px、死亡预算 > 3 均判红，收紧后通过', () => {
    const tooManyCps = baseV2Level({
      id: 'v2-bad-cps-count',
      checkpoints: [
        { x: 500, y: 372 },
        { x: 1700, y: 372 },
      ],
    });
    const errCount = checkV2CheckpointsAndDeaths(tooManyCps);
    expect(errCount.length).toBe(1);
    console.log('[Rule 6a VIOLATION]', errCount[0]);
    expect(errCount[0]).toContain('困难关检查点有 2 个，超过上限 1 个');

    const closeLongCps = baseV2Level({
      id: 'v2-bad-cps-spacing',
      long: true,
      checkpoints: [
        { x: 500, y: 372 },
        { x: 1300, y: 372 }, // 间距 800px < 1100px
      ],
    });
    const errSpacing = checkV2CheckpointsAndDeaths(closeLongCps);
    expect(errSpacing.length).toBe(1);
    console.log('[Rule 6b VIOLATION]', errSpacing[0]);
    expect(errSpacing[0]).toContain('间距仅 800 px，不足 1100 px');

    const highDeaths = baseV2Level({
      id: 'v2-bad-deaths',
      par: { seconds: 60, deathsPerPlayer: 5 },
    });
    const errDeaths = checkV2CheckpointsAndDeaths(highDeaths);
    expect(errDeaths.length).toBe(1);
    console.log('[Rule 6c VIOLATION]', errDeaths[0]);
    expect(errDeaths[0]).toContain('每人死亡预算 par.deathsPerPlayer 为 5，必须在 0–3 之间');

    // 改对：普通困难关 1 个检查点 + 死亡预算 3；长关 2 个相距 1250px 的检查点 + 死亡预算 2
    const okNormal = baseV2Level({
      id: 'v2-ok-normal-cp',
      checkpoints: [{ x: 850, y: 400 }],
      par: { seconds: 60, deathsPerPlayer: 3 },
    });
    const okLong = baseV2Level({
      id: 'v2-ok-long-cp',
      long: true,
      checkpoints: [
        { x: 450, y: 400 },
        { x: 1700, y: 400 },
      ],
      par: { seconds: 180, deathsPerPlayer: 2 },
    });
    expect(checkV2CheckpointsAndDeaths(okNormal)).toEqual([]);
    expect(checkV2CheckpointsAndDeaths(okLong)).toEqual([]);
  });
});
