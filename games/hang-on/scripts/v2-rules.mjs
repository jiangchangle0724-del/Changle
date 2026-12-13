// Hang On 2.0（v2: true）关卡验收规则（ho-G2，契约见 CONTRACTS.md「v2 验收契约」）。
// 只管 level.v2 === true 的关；第 1 条平移与机关查重对老关之间只出警告、不判红，v2 关跟所有关比超标即红。

import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';

export const V2_LIMITS = {
  surfaceCell: 40,
  maxShift: 240,
  shiftStep: 20,
  maxSurfaceOverlap: 0.35,
  maxMechSimilarity: 0.4,
  mechPosTolerance: 0.15,
  hardSafeGroundRatio: 0.3,
  mediumSafeGroundRatio: 0.55,
  hardSingleGroundMaxW: 260,
  mediumSingleGroundMaxW: 500,
  twoPlayerGapMin: 460,
  twoPlayerGapMax: 700,
  twoPlayerWallMin: 320,
  twoPlayerWallMax: 420,
  twoPlayerObstacleCount: 2,
  threeFourGapMin: 750,
  threeFourWallMin: 500,
  threeFourObstacleCount: 1,
  coopCounterProbeTries: 300,
  twoPlayerAirborneGrabsMin: 3,
  fourPlayerChainMin: 3,
  soloProbeTries: 200,
  soloProbeMaxWins: 5,
  hardMaxCheckpoints: 1,
  hardLongMaxCheckpoints: 2,
  minCheckpointSpacing: 1100,
  maxDeathsPerPlayer: 3,
};

const BITMAP_STRIDE = 512;
const BITMAP_OFFSET = 128;
const sharedBitmap = new Uint8Array(BITMAP_STRIDE * BITMAP_STRIDE);

/** 关卡难度档位：v2 默认按困难档（tier 2）验收。 */
export function v2TierOf(level) {
  if (level.tier !== undefined) return level.tier;
  if (level.v2) return 2;
  const n = Number(/(\d+)$/.exec(level.id ?? '')?.[1] ?? 0);
  return n <= 6 ? 0 : n <= 12 ? 1 : 2;
}

/** 合并一维区间并按起点升序返回。 */
export function mergeIntervals(intervals) {
  const valid = intervals
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b - a > 1e-6)
    .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const out = [];
  for (const [a, b] of valid) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 1e-6) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** 从区间 [lo, hi] 中扣除若干区间，返回剩余不相交子区间。 */
export function subtractIntervals(base, removals) {
  const [lo, hi] = base;
  if (!(hi > lo)) return [];
  const merged = mergeIntervals(removals);
  const out = [];
  let cur = lo;
  for (const [a, b] of merged) {
    if (b <= cur) continue;
    if (a >= hi) break;
    if (a > cur + 1e-6) out.push([cur, Math.min(hi, a)]);
    cur = Math.max(cur, b);
    if (cur >= hi) break;
  }
  if (hi - cur > 1e-6) out.push([cur, hi]);
  return out;
}

// ============================================================================
// 规则 1：挪着比也不能像（平台顶面 ±240px 步长 20px 最大重合 ≤ 35%；机关相对位置重合 ≤ 40%）
// ============================================================================

function rasterizeSurfaceCells(level, dx = 0, dy = 0, cell = V2_LIMITS.surfaceCell) {
  const seen = new Set();
  const coords = [];
  for (const r of [...(level.rects ?? []), ...(level.fading ?? []), ...(level.springs ?? [])]) {
    if (!(r.w > 0)) continue;
    const cy = Math.floor((r.y + dy) / cell);
    const x0 = Math.floor((r.x + dx) / cell);
    const x1 = Math.floor((r.x + dx + r.w - 1) / cell);
    for (let cx = x0; cx <= x1; cx++) {
      const key = (cx + 2048) * 8192 + (cy + 2048);
      if (!seen.has(key)) {
        seen.add(key);
        coords.push(cx, cy);
      }
    }
  }
  return new Int32Array(coords);
}

/** 预编译单关的平台顶面网格与机关签名，供全量两两查重复用。 */
export function compileLevelSimilarityEntry(level) {
  const cell = V2_LIMITS.surfaceCell;
  const subGrids = new Map();
  for (const rx of [0, 20]) {
    for (const ry of [0, 20]) {
      subGrids.set(`${rx},${ry}`, rasterizeSurfaceCells(level, rx, ry, cell));
    }
  }
  return {
    level,
    id: level.id,
    v2: level.v2 === true,
    baseCells: subGrids.get('0,0'),
    subGrids,
    mechs: extractMechanicSignature(level),
  };
}

function scanDirectedShiftedOverlap(entryA, entryB) {
  const baseA = entryA.baseCells;
  const sizeA = baseA.length / 2;
  if (sizeA === 0) return { overlap: 0, shift: [0, 0] };

  const touched = [];
  for (let i = 0; i < baseA.length; i += 2) {
    const gx = baseA[i] + BITMAP_OFFSET;
    const gy = baseA[i + 1] + BITMAP_OFFSET;
    if (gx >= 0 && gx < BITMAP_STRIDE && gy >= 0 && gy < BITMAP_STRIDE) {
      const idx = gx * BITMAP_STRIDE + gy;
      sharedBitmap[idx] = 1;
      touched.push(idx);
    }
  }

  let best = 0;
  let bestShift = [0, 0];
  const cell = V2_LIMITS.surfaceCell;
  const maxShift = V2_LIMITS.maxShift;
  const step = V2_LIMITS.shiftStep;

  try {
    for (let dx = -maxShift; dx <= maxShift; dx += step) {
      const rx = ((dx % cell) + cell) % cell;
      const kx = (dx - rx) / cell;
      for (let dy = -maxShift; dy <= maxShift; dy += step) {
        const ry = ((dy % cell) + cell) % cell;
        const ky = (dy - ry) / cell;
        const arrB = entryB.subGrids.get(`${rx},${ry}`);
        const sizeB = arrB.length / 2;
        if (sizeB === 0) continue;
        // 上界剪枝：即便 B 完全落在 A 里也不可能超过当前 best 时直接跳过
        if (Math.min(sizeA, sizeB) / Math.max(sizeA, sizeB) <= best) continue;

        let both = 0;
        for (let u = 0; u < arrB.length; u += 2) {
          const gx = arrB[u] + kx + BITMAP_OFFSET;
          const gy = arrB[u + 1] + ky + BITMAP_OFFSET;
          if (gx >= 0 && gx < BITMAP_STRIDE && gy >= 0 && gy < BITMAP_STRIDE) {
            both += sharedBitmap[gx * BITMAP_STRIDE + gy];
          }
        }
        const jac = both / Math.max(1, sizeA + sizeB - both);
        if (jac > best || (jac === best && Math.hypot(dx, dy) < Math.hypot(bestShift[0], bestShift[1]))) {
          best = jac;
          bestShift = [dx, dy];
        }
      }
    }
  } finally {
    for (const idx of touched) sharedBitmap[idx] = 0;
  }

  return { overlap: best, shift: bestShift };
}

/** 计算两关在 dx, dy ∈ [-240, +240]（步长 20 px）下的对称最大平台顶面重合率。 */
export function maxShiftedSurfaceOverlap(levelOrEntryA, levelOrEntryB) {
  const a = levelOrEntryA.subGrids ? levelOrEntryA : compileLevelSimilarityEntry(levelOrEntryA);
  const b = levelOrEntryB.subGrids ? levelOrEntryB : compileLevelSimilarityEntry(levelOrEntryB);
  const ab = scanDirectedShiftedOverlap(a, b);
  const ba = scanDirectedShiftedOverlap(b, a);
  if (ba.overlap > ab.overlap) {
    return { overlap: ba.overlap, shift: [-ba.shift[0], -ba.shift[1]] };
  }
  return ab;
}

/** 提取关卡机关种类与归一化相对位置签名 (rx = x / w, ry = y / h)。 */
export function extractMechanicSignature(level) {
  const w = Math.max(1, level.w || 1);
  const h = Math.max(1, level.h || 1);
  const items = [];
  const add = (kind, x, y) => items.push({ kind, rx: x / w, ry: y / h });

  for (const r of level.ropes ?? []) add('rope', r.anchor.x, r.anchor.y);
  for (const s of level.seesaws ?? []) add('seesaw', s.pivot.x, s.pivot.y);
  for (const c of level.crates ?? []) add('crate', c.x + c.w / 2, c.y + c.h / 2);
  for (const b of level.boulders ?? []) add('boulder', b.x, b.y);
  for (const f of level.fading ?? []) add('fading', f.x + f.w / 2, f.y + f.h / 2);
  for (const s of level.springs ?? []) add('spring', s.x + s.w / 2, s.y + s.h / 2);
  for (const hz of level.hazards ?? []) add('hazard', hz.x + hz.w / 2, hz.y + hz.h / 2);
  for (const m of level.movers ?? []) add(m.deadly ? 'mover:deadly' : 'mover', m.x + m.w / 2, m.y + m.h / 2);
  for (const sp of level.spinners ?? []) add(sp.deadly ? 'spinner:deadly' : 'spinner', sp.pivot.x, sp.pivot.y);
  for (const p of level.pendulums ?? []) add(p.deadly ? 'pendulum:deadly' : 'pendulum', p.pivot.x, p.pivot.y);
  for (const wd of level.winds ?? []) add('wind', wd.x + wd.w / 2, wd.y + wd.h / 2);
  for (const pl of level.plates ?? []) add('plate', pl.x + pl.w / 2, pl.y + pl.h / 2);
  for (const g of level.gates ?? []) add('gate', g.x + g.w / 2, g.y + g.h / 2);
  for (const lv of level.levers ?? []) add('lever', lv.x, lv.y);
  for (const v of level.vents ?? []) add('vent', v.x + v.w / 2, v.y + v.h / 2);
  for (const lf of level.lifts ?? []) add('lift', (lf.from.x + lf.to.x) / 2, (lf.from.y + lf.to.y) / 2);
  for (const k of level.keys ?? []) add('key', k.x, k.y);
  for (const ln of level.lanterns ?? []) add('lantern', ln.x, ln.y);
  for (const z of level.zerog ?? []) add('zerog', z.x + z.w / 2, z.y + z.h / 2);
  for (const r of level.rects ?? []) {
    if (r.crumble !== undefined) add('crumble', r.x + r.w / 2, r.y + r.h / 2);
    if (r.slip !== undefined) add('slip', r.x + r.w / 2, r.y + r.h / 2);
  }
  if (level.tray?.length) add('tray', level.tray[0].x, level.tray[0].y);
  if (level.tide) items.push({ kind: 'tide', rx: (level.tide.delay ?? 10) / 40, ry: level.tide.speed / 50 });
  if (level.scroll) items.push({ kind: `scroll:${level.scroll.dir}`, rx: (level.scroll.delay ?? 4) / 10, ry: level.scroll.speed / 100 });
  // 预留 C22 新机关字段（必送元宝、斜弹板、飞签、拴绳）
  if (level.ingot && !level.arena) add('ingot', level.ingot.x, level.ingot.y);
  for (const bc of level.bouncers ?? []) add('bouncer', bc.x + (bc.w ?? 80) / 2, bc.y);
  for (const dt of level.darts ?? []) add('dart', dt.x, dt.y);
  for (const [p0, p1] of level.tethers ?? []) items.push({ kind: 'tether', rx: (p0 ?? 0) / 6, ry: (p1 ?? 1) / 6 });

  return items;
}

/** 计算两关机关种类与相对位置的一对一就近匹配重合率（Jaccard）。 */
export function mechLayoutSimilarity(levelOrEntryA, levelOrEntryB, tolerance = V2_LIMITS.mechPosTolerance) {
  const a = levelOrEntryA.mechs ?? extractMechanicSignature(levelOrEntryA);
  const b = levelOrEntryB.mechs ?? extractMechanicSignature(levelOrEntryB);
  if (!a.length || !b.length) {
    return { similarity: 0, matched: 0, countA: a.length, countB: b.length };
  }
  const pairs = [];
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (a[i].kind !== b[j].kind) continue;
      const d = Math.hypot(a[i].rx - b[j].rx, a[i].ry - b[j].ry);
      if (d <= tolerance + 1e-9) pairs.push([d, i, j]);
    }
  }
  pairs.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  const usedA = new Uint8Array(a.length);
  const usedB = new Uint8Array(b.length);
  let matched = 0;
  for (const [, i, j] of pairs) {
    if (usedA[i] || usedB[j]) continue;
    usedA[i] = 1;
    usedB[j] = 1;
    matched++;
  }
  const union = a.length + b.length - matched;
  return { similarity: matched / Math.max(1, union), matched, countA: a.length, countB: b.length };
}

/** 比对任意两关；返回超标原因列表及具体数值。 */
export function compareLevelPair(levelOrEntryA, levelOrEntryB) {
  const a = levelOrEntryA.subGrids ? levelOrEntryA : compileLevelSimilarityEntry(levelOrEntryA);
  const b = levelOrEntryB.subGrids ? levelOrEntryB : compileLevelSimilarityEntry(levelOrEntryB);
  const surface = maxShiftedSurfaceOverlap(a, b);
  const mech = mechLayoutSimilarity(a, b);
  const reasons = [];
  if (surface.overlap > V2_LIMITS.maxSurfaceOverlap) {
    reasons.push(
      `平台面平移最大重合 ${(surface.overlap * 100).toFixed(1)}% @ 偏移 (${surface.shift[0]}, ${surface.shift[1]}) px（上限 ${(V2_LIMITS.maxSurfaceOverlap * 100).toFixed(0)}%）`,
    );
  }
  if (mech.similarity > V2_LIMITS.maxMechSimilarity) {
    reasons.push(
      `机关种类与相对位置重合 ${(mech.similarity * 100).toFixed(1)}%（匹配 ${mech.matched}/${mech.countA + mech.countB - mech.matched}，上限 ${(V2_LIMITS.maxMechSimilarity * 100).toFixed(0)}%）`,
    );
  }
  return {
    idA: a.id,
    idB: b.id,
    v2Involved: a.v2 || b.v2,
    surfaceOverlap: surface.overlap,
    shift: surface.shift,
    mechSimilarity: mech.similarity,
    mechMatched: mech.matched,
    reasons,
    exceeded: reasons.length > 0,
    message: reasons.length ? `${a.id} vs ${b.id}: ${reasons.join('；')}` : null,
  };
}

/**
 * 全关两两查重：
 * - 任一方为 v2 且超标 → errors（判红）
 * - 双方均为旧关且超标 → warnings（仅输出警告，不判红）
 */
export function auditAllLevelSimilarities(levels) {
  const compiled = levels.map(compileLevelSimilarityEntry);
  const errors = [];
  const warnings = [];
  for (let i = 0; i < compiled.length; i++) {
    for (let j = i + 1; j < compiled.length; j++) {
      const cmp = compareLevelPair(compiled[i], compiled[j]);
      if (!cmp.exceeded) continue;
      if (cmp.v2Involved) errors.push(cmp);
      else warnings.push(cmp);
    }
  }
  const byScore = (x, y) => Math.max(y.surfaceOverlap, y.mechSimilarity) - Math.max(x.surfaceOverlap, x.mechSimilarity);
  errors.sort(byScore);
  warnings.sort(byScore);
  return { errors, warnings };
}

// ============================================================================
// 规则 2：安全平地封顶（困难档总宽 ≤ 30% 关宽；除出生台和终点台外单块 ≤ 260 px）
// ============================================================================

const isGroundRect = (r) => (r.kind ?? 'ground') === 'ground' && r.until === undefined && r.crumble === undefined && r.y >= 48;

function topSafeSegments(rect, level) {
  const x0 = Math.max(0, rect.x);
  const x1 = Math.min(level.w, rect.x + rect.w);
  if (!(x1 > x0)) return [];
  const hazardsOnTop = (level.hazards ?? [])
    .filter((h) => h.y < rect.y + 12 && h.y + h.h >= rect.y - 48)
    .map((h) => [h.x, h.x + h.w]);
  return subtractIntervals([x0, x1], hazardsOnTop);
}

function findSpawnGround(level, groundRects) {
  if (!level.spawn) return null;
  let best = null;
  let bestDy = Infinity;
  for (const r of groundRects) {
    const dy = r.y - level.spawn.y;
    if (level.spawn.x + 24 >= r.x && level.spawn.x - 24 <= r.x + r.w && dy >= 0 && dy <= 120 && dy < bestDy) {
      best = r;
      bestDy = dy;
    }
  }
  return best;
}

function findGoalGround(level, groundRects) {
  if (!level.goal) return null;
  const g = level.goal;
  const goalBot = g.y + g.h;
  let best = null;
  let bestDist = Infinity;
  for (const r of groundRects) {
    if (!(r.x < g.x + g.w && r.x + r.w > g.x)) continue;
    if (r.y < g.y || r.y > goalBot + 120) continue;
    const d = Math.abs(r.y - goalBot);
    if (d < bestDist) {
      best = r;
      bestDist = d;
    }
  }
  return best;
}

export function measureV2SafeGround(level) {
  const groundRects = (level.rects ?? []).filter(isGroundRect);
  const spawnRect = findSpawnGround(level, groundRects);
  const goalRect = findGoalGround(level, groundRects);
  let totalSafeWidth = 0;
  const nonEndpointSegments = [];
  for (const r of groundRects) {
    const segs = topSafeSegments(r, level);
    for (const [a, b] of segs) {
      const w = b - a;
      totalSafeWidth += w;
      if (r !== spawnRect && r !== goalRect) {
        nonEndpointSegments.push({ rect: r, x0: a, x1: b, w });
      }
    }
  }
  return {
    totalSafeWidth,
    ratio: level.w > 0 ? totalSafeWidth / level.w : 0,
    spawnRect,
    goalRect,
    nonEndpointSegments,
  };
}

export function checkV2SafeGround(level) {
  if (!level.v2) return [];
  const tier = v2TierOf(level);
  if (tier < 1) return [];
  const maxRatio = tier >= 2 ? V2_LIMITS.hardSafeGroundRatio : V2_LIMITS.mediumSafeGroundRatio;
  const maxSingle = tier >= 2 ? V2_LIMITS.hardSingleGroundMaxW : V2_LIMITS.mediumSingleGroundMaxW;
  const { totalSafeWidth, ratio, nonEndpointSegments } = measureV2SafeGround(level);
  const errors = [];
  if (ratio > maxRatio + 1e-9) {
    errors.push(
      `${level.id}: 安全平地总宽 ${Math.round(totalSafeWidth)} px，占关宽 ${(ratio * 100).toFixed(1)}%，超过上限 ${(maxRatio * 100).toFixed(0)}%（最多 ${Math.floor(level.w * maxRatio)} px）`,
    );
  }
  for (const seg of nonEndpointSegments) {
    if (seg.w > maxSingle + 1e-9) {
      errors.push(
        `${level.id}: 除出生台和终点台外的平地 (${Math.round(seg.x0)}..${Math.round(seg.x1)}, y=${seg.rect.y}) 宽 ${Math.round(seg.w)} px，超过单块上限 ${maxSingle} px`,
      );
    }
  }
  return errors;
}

// ============================================================================
// 规则 3：真空隙、真高墙（扣掉一切会动的、能挂的东西以后按人数分档检查）
// ============================================================================

function rectProvidesHorizontalHold(r, level) {
  const standableTop = r.y >= 48 && topSafeSegments(r, level).length > 0;
  if (standableTop) return true;
  if (r.grab === false) return false;
  // 顶面不可站（如铺满尖刺/热锅）时，只有悬在半空且底腹未被危险覆盖的块才能倒挂借力
  const bottomOpen = r.y + r.h < level.h - 48 && r.y + r.h < (level.deathY ?? level.h) - 60;
  if (!bottomOpen) return false;
  const bellyBlocked = (level.hazards ?? []).some(
    (h) => h.x <= r.x + 8 && h.x + h.w >= r.x + r.w - 8 && h.y <= r.y + r.h + 24 && h.y + h.h >= r.y + r.h - 12,
  );
  return !bellyBlocked;
}

function measureWallFaceObstacle(rect, side, level) {
  const faceX = side === 'left' ? rect.x : rect.x + rect.w;
  const hazards = level.hazards ?? [];
  let unclimbTop = Infinity;
  let unclimbBot = -Infinity;

  if (rect.grab === false) {
    unclimbTop = rect.y;
    unclimbBot = rect.y + rect.h;
  } else {
    const faceHazards = hazards
      .filter((h) =>
        side === 'left'
          ? h.x <= faceX + 10 && h.x + h.w >= faceX - 26
          : h.x <= faceX + 26 && h.x + h.w >= faceX - 10,
      )
      .map((h) => [Math.max(rect.y, h.y), Math.min(rect.y + rect.h, h.y + h.h)]);
    const merged = mergeIntervals(faceHazards);
    if (!merged.length) return 0;
    // 允许墙顶留 ≤ 60 px 供人链最上方队友翻上台沿的抓口（如 team-01 留 44 px）
    for (const [y0, y1] of merged) {
      const top = y0 - rect.y <= 60 ? rect.y : y0;
      if (y1 - top > unclimbBot - unclimbTop) {
        unclimbTop = top;
        unclimbBot = y1;
      }
    }
  }
  if (!(unclimbTop >= 48 && unclimbBot - unclimbTop > 0)) return 0;

  // 起跳基准面：墙面正前方 280 px 内的可站台面，且墙底必须封住下方通路（不能从墙底钻过去）
  const probeX0 = side === 'left' ? faceX - 280 : faceX;
  const probeX1 = side === 'left' ? faceX : faceX + 280;
  const approachTops = [];
  for (const r of level.rects ?? []) {
    if (r === rect || r.y <= unclimbTop + 40) continue;
    if (!(r.x < probeX1 && r.x + r.w > probeX0)) continue;
    if (topSafeSegments(r, level).length > 0) approachTops.push(r.y);
  }
  if (!approachTops.length) return 0;
  // 取离墙顶最近的可站起跳面（有高台垫脚则从高台算）
  const baseY = Math.min(...approachTops);
  const blocksUnder = rect.y + rect.h >= baseY - 20 || rect.y + rect.h >= (level.deathY ?? level.h) - 40;
  if (!blocksUnder || unclimbBot < baseY - 60) return 0;

  // 扣除墙前 260 px 内一切可踩、可挂、可弹、可托、可乘的辅助覆盖高度
  const nearX0 = side === 'left' ? faceX - 260 : faceX;
  const nearX1 = side === 'left' ? faceX : faceX + 260;
  const inFront = (x0, x1) => x0 < nearX1 && x1 > nearX0;
  const aidsY = [];

  for (const r of level.rects ?? []) {
    if (r === rect) continue;
    if (r.y >= baseY - 4) continue;
    if (!inFront(r.x, r.x + r.w)) continue;
    if (rectProvidesHorizontalHold(r, level)) aidsY.push([r.y, r.y + r.h]);
  }
  for (const f of level.fading ?? []) if (inFront(f.x, f.x + f.w)) aidsY.push([f.y, f.y + f.h]);
  for (const s of level.springs ?? []) {
    if (inFront(s.x, s.x + s.w)) aidsY.push([s.y - 260 * (s.power ?? 1), s.y + s.h]);
  }
  for (const v of level.vents ?? []) {
    if (inFront(v.x, v.x + v.w)) aidsY.push([v.y - (v.reach ?? 300), v.y + v.h]);
  }
  for (const rp of level.ropes ?? []) {
    const len = rp.segments * rp.segLen;
    if (inFront(rp.anchor.x - len * 0.6, rp.anchor.x + len * 0.6)) aidsY.push([rp.anchor.y, rp.anchor.y + len]);
  }
  for (const m of level.movers ?? []) {
    if (m.deadly) continue;
    const pts = [m, ...(m.path ?? [])];
    const mx0 = Math.min(...pts.map((p) => p.x));
    const mx1 = Math.max(...pts.map((p) => p.x)) + m.w;
    if (inFront(mx0, mx1)) {
      aidsY.push([Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y)) + m.h]);
    }
  }
  for (const sp of level.spinners ?? []) {
    if (!sp.deadly && inFront(sp.pivot.x - sp.len, sp.pivot.x + sp.len)) {
      aidsY.push([sp.pivot.y - sp.len, sp.pivot.y + sp.len]);
    }
  }
  for (const pd of level.pendulums ?? []) {
    if (pd.deadly || pd.grab === false) continue;
    const r = pd.r ?? 34;
    const span = Math.sin(pd.amp) * pd.len + r;
    if (inFront(pd.pivot.x - span, pd.pivot.x + span)) {
      aidsY.push([pd.pivot.y + Math.cos(pd.amp) * pd.len - r, pd.pivot.y + pd.len + r]);
    }
  }
  for (const lf of level.lifts ?? []) {
    const drop = lf.drop ?? 70;
    const lx0 = Math.min(lf.from.x, lf.to.x) - 60;
    const lx1 = Math.max(lf.from.x, lf.to.x) + 60;
    if (inFront(lx0, lx1)) {
      aidsY.push([Math.min(lf.from.y, lf.to.y), Math.max(lf.from.y, lf.to.y) + drop + 12]);
    }
  }
  for (const g of level.gates ?? []) {
    const gx0 = Math.min(g.x, g.x + g.move.x);
    const gx1 = Math.max(g.x + g.w, g.x + g.move.x + g.w);
    if (inFront(gx0, gx1)) {
      aidsY.push([Math.min(g.y, g.y + g.move.y), Math.max(g.y + g.h, g.y + g.move.y + g.h)]);
    }
  }
  for (const z of level.zerog ?? []) if (inFront(z.x, z.x + z.w)) aidsY.push([z.y, z.y + z.h]);
  for (const bc of level.bouncers ?? []) {
    if (inFront(bc.x, bc.x + (bc.w ?? 80))) aidsY.push([bc.y - 450, bc.y + 40]);
  }

  const remaining = subtractIntervals([unclimbTop, baseY], aidsY);
  return remaining.reduce((best, [a, b]) => Math.max(best, b - a), 0);
}

/** 测量扣除一切会动的、能挂的东西以后的真空隙与真高墙。 */
export function measureV2TrueObstacles(level) {
  const occupiedX = [];
  const pushX = (x0, x1) => {
    const a = Math.max(0, x0);
    const b = Math.min(level.w, x1);
    if (b > a) occupiedX.push([a, b]);
  };

  for (const r of level.rects ?? []) {
    if (rectProvidesHorizontalHold(r, level)) pushX(r.x, r.x + r.w);
  }
  for (const f of level.fading ?? []) pushX(f.x, f.x + f.w);
  for (const s of level.springs ?? []) pushX(s.x, s.x + s.w);
  for (const c of level.crates ?? []) pushX(c.x, c.x + c.w);
  for (const b of level.boulders ?? []) {
    const r = b.r ?? 56;
    pushX(b.x - r, b.x + r);
  }
  for (const sw of level.seesaws ?? []) pushX(sw.pivot.x - sw.w / 2, sw.pivot.x + sw.w / 2);
  for (const v of level.vents ?? []) pushX(v.x, v.x + v.w);
  for (const lv of level.levers ?? []) {
    const w = lv.w ?? 44;
    pushX(lv.x - w / 2, lv.x + w / 2);
  }
  for (const rp of level.ropes ?? []) {
    const len = rp.segments * rp.segLen;
    pushX(rp.anchor.x - len, rp.anchor.x + len);
  }
  for (const m of level.movers ?? []) {
    if (m.deadly) continue;
    const pts = [m, ...(m.path ?? [])];
    pushX(Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)) + m.w);
  }
  for (const sp of level.spinners ?? []) {
    if (!sp.deadly) pushX(sp.pivot.x - sp.len, sp.pivot.x + sp.len);
  }
  for (const pd of level.pendulums ?? []) {
    if (pd.deadly || pd.grab === false) continue;
    const r = pd.r ?? 34;
    const reach = Math.sin(pd.amp) * pd.len + r;
    pushX(pd.pivot.x - reach, pd.pivot.x + reach);
  }
  for (const lf of level.lifts ?? []) {
    const half = lf.kind === 'cabin' ? 60 : 36;
    pushX(Math.min(lf.from.x, lf.to.x) - half, Math.max(lf.from.x, lf.to.x) + half);
  }
  for (const g of level.gates ?? []) {
    if (g.grab !== false || g.w > g.h) {
      pushX(Math.min(g.x, g.x + g.move.x), Math.max(g.x + g.w, g.x + g.move.x + g.w));
    }
  }
  for (const z of level.zerog ?? []) pushX(z.x, z.x + z.w);
  for (const bc of level.bouncers ?? []) pushX(bc.x, bc.x + (bc.w ?? 80));

  const merged = mergeIntervals(occupiedX);
  const startX = level.spawn?.x ?? 0;
  const endX = level.goal ? level.goal.x + level.goal.w / 2 : level.w;
  const loX = Math.min(startX, endX);
  const hiX = Math.max(startX, endX);

  const gaps = [];
  for (let i = 0; i + 1 < merged.length; i++) {
    const gapStart = merged[i][1];
    const gapEnd = merged[i + 1][0];
    if (gapEnd <= loX || gapStart >= hiX) continue;
    const width = gapEnd - gapStart;
    if (width > 1e-6) gaps.push({ x0: gapStart, x1: gapEnd, w: width });
  }

  const walls = [];
  for (const r of level.rects ?? []) {
    if (r.y < 48) continue;
    const leftH = measureWallFaceObstacle(r, 'left', level);
    const rightH = measureWallFaceObstacle(r, 'right', level);
    const h = Math.max(leftH, rightH);
    if (h > 1e-6) walls.push({ rect: r, h });
  }

  return { gaps, walls };
}

export function checkV2PlayerRange(level) {
  if (!level.v2) return [];
  const p = level.players;
  if (!Array.isArray(p) || p.length !== 2 || !Number.isInteger(p[0]) || !Number.isInteger(p[1]) || p[0] < 1 || p[0] > p[1] || p[1] > 6) {
    return [`${level.id}: v2 关卡必须声明合法的 players: [min, max]（1–6 整数）`];
  }
  if (p[0] === 1 && p[1] > 1) {
    return [`${level.id}: v2 单人关与多人关必须分开（单人为 [1, 1]，多人从 2 人起，当前 [${p[0]}, ${p[1]}]）`];
  }
  return [];
}

export function checkV2TrueObstacles(level) {
  if (!level.v2) return [];
  const rangeErrors = checkV2PlayerRange(level);
  if (rangeErrors.length) return rangeErrors;
  const [minP, maxP] = level.players;
  if (maxP === 1) return [];

  const { gaps, walls } = measureV2TrueObstacles(level);
  const gapSummary = gaps.length ? gaps.map((g) => `${Math.round(g.w)}px`).join(', ') : '无';
  const wallSummary = walls.length ? walls.map((w) => `${Math.round(w.h)}px`).join(', ') : '无';

  if (minP === 2) {
    const okGaps = gaps.filter((g) => g.w >= V2_LIMITS.twoPlayerGapMin - 1e-6 && g.w <= V2_LIMITS.twoPlayerGapMax + 1e-6);
    const okWalls = walls.filter((w) => w.h >= V2_LIMITS.twoPlayerWallMin - 1e-6 && w.h <= V2_LIMITS.twoPlayerWallMax + 1e-6);
    const count = okGaps.length + okWalls.length;
    if (count < V2_LIMITS.twoPlayerObstacleCount) {
      return [
        `${level.id}: 两人关扣除会动的、能挂的东西后，达标障碍仅 ${count} 处（真空隙 [${gapSummary}]，真高墙 [${wallSummary}]；至少需要 ${V2_LIMITS.twoPlayerObstacleCount} 处 ${V2_LIMITS.twoPlayerGapMin}–${V2_LIMITS.twoPlayerGapMax} px 空隙或 ${V2_LIMITS.twoPlayerWallMin}–${V2_LIMITS.twoPlayerWallMax} px 不可抓/带电高墙）`,
      ];
    }
    return [];
  }

  // minP >= 3（三四人关）
  const okGaps = gaps.filter((g) => g.w >= V2_LIMITS.threeFourGapMin - 1e-6);
  const okWalls = walls.filter((w) => w.h >= V2_LIMITS.threeFourWallMin - 1e-6);
  const count = okGaps.length + okWalls.length;
  if (count < V2_LIMITS.threeFourObstacleCount) {
    return [
      `${level.id}: 三四人关扣除会动的、能挂的东西后，达标障碍仅 ${count} 处（真空隙 [${gapSummary}]，真高墙 [${wallSummary}]；至少需要 ${V2_LIMITS.threeFourObstacleCount} 处 ≥${V2_LIMITS.threeFourGapMin} px 空隙或 ≥${V2_LIMITS.threeFourWallMin} px 不可抓/带电高墙）`,
    ];
  }
  return [];
}

// ============================================================================
// 规则 6：检查点和死亡预算（困难档检查点 ≤ 1，长关 ≤ 2；间距 ≥ 1100 px；每人死亡预算 ≤ 3）
// ============================================================================

export function checkV2CheckpointsAndDeaths(level) {
  if (!level.v2) return [];
  const errors = [];
  const tier = v2TierOf(level);
  const cps = level.checkpoints ?? [];

  if (tier >= 2) {
    const maxCps = level.long ? V2_LIMITS.hardLongMaxCheckpoints : V2_LIMITS.hardMaxCheckpoints;
    if (cps.length > maxCps) {
      errors.push(
        `${level.id}: 困难${level.long ? '长' : ''}关检查点有 ${cps.length} 个，超过上限 ${maxCps} 个`,
      );
    }
  }

  for (let i = 1; i < cps.length; i++) {
    const d = Math.hypot(cps[i].x - cps[i - 1].x, cps[i].y - cps[i - 1].y);
    if (d < V2_LIMITS.minCheckpointSpacing - 1e-6) {
      errors.push(
        `${level.id}: 检查点 ${i - 1} 与检查点 ${i} 间距仅 ${Math.round(d)} px，不足 ${V2_LIMITS.minCheckpointSpacing} px`,
      );
    }
  }

  const deaths = level.par?.deathsPerPlayer;
  if (!Number.isInteger(deaths) || deaths < 0 || deaths > V2_LIMITS.maxDeathsPerPlayer) {
    errors.push(
      `${level.id}: 每人死亡预算 par.deathsPerPlayer 为 ${deaths}，必须在 0–${V2_LIMITS.maxDeathsPerPlayer} 之间`,
    );
  }
  return errors;
}

/** 汇总单关所有静态 v2 规则检查（规则 2、3、6 及 players 范围）。 */
export function validateV2StaticRules(level) {
  if (!level.v2) return [];
  return [
    ...checkV2PlayerRange(level),
    ...checkV2SafeGround(level),
    ...checkV2TrueObstacles(level),
    ...checkV2CheckpointsAndDeaths(level),
  ];
}

// ============================================================================
// 规则 4c / 4d：回放正证（两人关 ≥ 3 次抓人同时悬空；四人关 ≥ 1 次三人以上连成一串）
// ============================================================================

/**
 * 计算当前帧抓队友无向图上最长的一条真悬链人数：
 * - 边：任一方活着且 grip.kind === 'player' 指向另一名活着的玩家（含抓身体与 v2 手拉手）
 * - 简单路径 (v_1, v_2, ..., v_k) 中，除起点锚点 v_1 可站在崖边外，v_2..v_k 必须全部离地悬空（!ground）
 */
export function measureLongestPlayerChain(players) {
  const n = players.length;
  const adj = Array.from({ length: n }, () => new Set());
  let hasEdge = false;
  for (let i = 0; i < n; i++) {
    const p = players[i];
    if (!p || p.dead) continue;
    for (const arm of p.arms) {
      const target = arm.grip?.kind === 'player' ? arm.grip.player : undefined;
      if (target === undefined || target === i || !players[target] || players[target].dead) continue;
      adj[i].add(target);
      adj[target].add(i);
      hasEdge = true;
    }
  }
  if (!hasEdge) return 0;

  let best = 1;
  const visited = new Uint8Array(n);
  function dfs(u, len) {
    if (len > best) best = len;
    for (const v of adj[u]) {
      if (visited[v] || players[v].ground) continue;
      visited[v] = 1;
      dfs(v, len + 1);
      visited[v] = 0;
    }
  }
  for (let start = 0; start < n; start++) {
    const p = players[start];
    if (!p || p.dead || adj[start].size === 0) continue;
    visited[start] = 1;
    dfs(start, 1);
    visited[start] = 0;
  }
  return best;
}

/** 运行并采集 v2 回放的人链与双人悬空抓握证据。 */
export async function inspectV2Replay(physics, level, replay) {
  const { createSim, runReplay } = physics;
  const tier = v2TierOf(level);
  const rules =
    level.stamina && tier >= 1
      ? { mode: 'climb', stamina: tier >= 2 ? 'hard' : 'medium' }
      : { mode: 'climb' };
  const sim = await createSim(level, replay.players, rules);
  const step = sim.step.bind(sim);

  const pairFrames = new Map();
  const pairCounted = new Set();
  let airbornePairGrabs = 0;
  let maxChainLength = 0;
  const chainHoldFrames = new Int32Array(8);

  sim.step = (dt) => {
    step(dt);
    const chainLen = Math.min(7, measureLongestPlayerChain(sim.players));
    for (let len = 1; len <= 7; len++) {
      if (chainLen >= len) {
        chainHoldFrames[len]++;
        const needed = len >= 3 ? 6 : 2;
        if (chainHoldFrames[len] >= needed && len > maxChainLength) {
          maxChainLength = len;
        }
      } else {
        chainHoldFrames[len] = 0;
      }
    }

    const n = sim.players.length;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const pi = sim.players[i];
        const pj = sim.players[j];
        const key = `${i}:${j}`;
        const holding =
          !pi.dead &&
          !pj.dead &&
          !pi.ground &&
          !pj.ground &&
          (pi.arms.some((a) => a.grip?.kind === 'player' && a.grip.player === j) ||
            pj.arms.some((a) => a.grip?.kind === 'player' && a.grip.player === i));
        if (!holding) {
          pairFrames.set(key, 0);
          pairCounted.delete(key);
          continue;
        }
        const frames = (pairFrames.get(key) ?? 0) + 1;
        pairFrames.set(key, frames);
        if (frames >= 2 && !pairCounted.has(key)) {
          pairCounted.add(key);
          airbornePairGrabs++;
        }
      }
    }
  };

  try {
    const result = await runReplay(level, replay, sim);
    return { result, airbornePairGrabs, maxChainLength };
  } finally {
    sim.destroy();
  }
}

/** 校验 v2 回放正证（通关、死亡预算、两人悬空互抓次数、四人链长度）。 */
export async function checkV2Replay(physics, level, replay) {
  const errors = [];
  const [minP, maxP] = level.players ?? [replay.players, replay.players];
  if (replay.players < minP || replay.players > maxP) {
    errors.push(`${level.id}: 回放人数 ${replay.players} 不在关卡允许范围 [${minP}, ${maxP}] 内`);
  }
  const { result, airbornePairGrabs, maxChainLength } = await inspectV2Replay(physics, level, replay);
  if (!result.won) {
    errors.push(`${level.id}: 回放未到达终点（最后位置 ${JSON.stringify(result.final)}）`);
  }
  if (level.par?.deathsPerPlayer !== undefined) {
    const totalDeaths = result.deaths.reduce((a, b) => a + b, 0);
    const budget = level.par.deathsPerPlayer * replay.players;
    if (totalDeaths > budget) {
      errors.push(`${level.id}: 回放总死亡 ${totalDeaths} 次，超过预算 ${budget} 次（每人 ${level.par.deathsPerPlayer} 次）`);
    }
  }
  if (minP === 2 && airbornePairGrabs < V2_LIMITS.twoPlayerAirborneGrabsMin) {
    errors.push(
      `${level.id}: 两人关回放里抓着队友且两人同时悬空仅 ${airbornePairGrabs} 次（至少 ${V2_LIMITS.twoPlayerAirborneGrabsMin} 次）`,
    );
  }
  if (minP >= 4 && maxChainLength < V2_LIMITS.fourPlayerChainMin) {
    errors.push(
      `${level.id}: 四人关回放里最长抓人连串仅 ${maxChainLength} 人（至少 ${V2_LIMITS.fourPlayerChainMin} 人连成一串）`,
    );
  }
  return { errors, result, airbornePairGrabs, maxChainLength };
}

// ============================================================================
// 规则 4a / 4b / 5：探针结果判定（配合 probe.mjs 的返回结果生成精确报错）
// ============================================================================

export function evaluateV2ProbeResult(level, probeReport) {
  if (!level.v2) return [];
  const errors = [];
  const [minP, maxP] = level.players ?? [1, 1];
  const tier = v2TierOf(level);

  if (maxP === 1 && tier >= 2 && probeReport.soloMash) {
    const { wins, tries } = probeReport.soloMash;
    if (wins > V2_LIMITS.soloProbeMaxWins) {
      errors.push(
        `${level.id}: 单人困难关探针乱按 ${tries} 次通过了 ${wins} 次（上限 ${V2_LIMITS.soloProbeMaxWins} 次）`,
      );
    }
  }

  if (minP >= 2 && probeReport.gatesOpenSolo) {
    const { sections, tries } = probeReport.gatesOpenSolo;
    const blocked = sections.filter((s) => s.wins === 0);
    if (blocked.length === 0) {
      const detail = sections.map((s) => `第${s.index + 1}段 ${s.wins}/${tries}（首通#${s.first + 1}）`).join('、');
      errors.push(
        `${level.id}: 门全打开、拉杆全拉下后，单人探针 ${tries} 次仍能跑通每一段（${detail}；要求至少一段 0/${tries} 过不去）`,
      );
    }
  }

  if (minP >= 4 && probeReport.fourPlayerPair) {
    const { sections, tries } = probeReport.fourPlayerPair;
    const blocked = sections.filter((s) => s.wins === 0);
    if (blocked.length === 0) {
      const detail = sections.map((s) => `第${s.index + 1}段 ${s.wins}/${tries}（首通#${s.first + 1}）`).join('、');
      errors.push(
        `${level.id}: 四人关两个人的探针 ${tries} 次仍能跑通每一段（${detail}；要求至少一段 0/${tries} 过不去）`,
      );
    }
  }

  return errors;
}

/** Queue whole probes, never attempts: early stopping and far/first/wins stay serial. */
export async function probeV2Levels(levels, {
  coopTries = V2_LIMITS.coopCounterProbeTries,
  soloTries = V2_LIMITS.soloProbeTries,
  soloMaxWins = V2_LIMITS.soloProbeMaxWins,
  countAllSolo = false,
  seconds = 60,
  threads = Number(process.env.HANG_ON_LEVELS_THREADS ?? availableParallelism()),
  log = () => {},
  signal,
} = {}) {
  if (!Number.isInteger(threads) || threads < 1) throw new Error('HANG_ON_LEVELS_THREADS must be a positive integer');
  signal?.throwIfAborted();
  if (!levels.length) return [];
  const temporary = await mkdtemp(join(tmpdir(), 'hang-on-v2-levels-'));
  const workers = [];
  const cancel = () => { for (const worker of workers) void worker.terminate(); };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const bundle = join(temporary, 'physics.mjs');
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    await build({
      stdin: {
        contents: "export {createSim} from './src/physics/world'; export {CFG} from './src/physics/config'; export {forPlayers} from './src/physics/level';",
        resolveDir: root,
      },
      bundle: true, platform: 'node', format: 'esm', outfile: bundle, logLevel: 'silent',
    });
    const { forPlayers } = await import(pathToFileURL(bundle).href);
    signal?.throwIfAborted();
    const jobs = [];
    const reports = levels.map((level) => {
      const [minP, maxP] = level.players ?? [1, 1];
      const laid = { ...forPlayers(level, minP) };
      // Same fixed layout lists as probe.mjs; keep per-player variants out of attempt().
      for (const key of ['rects', 'ropes', 'seesaws', 'crates', 'boulders', 'fading', 'springs', 'hazards', 'movers', 'spinners', 'plates', 'gates', 'vents', 'lifts', 'keys', 'lanterns', 'lamps', 'dark', 'zerog', 'levers', 'pendulums', 'winds']) {
        if (laid[key]) laid[key] = laid[key].map(({ players, ...item }) => item);
      }
      const report = { id: level.id, soloMash: null, gatesOpenSolo: null, fourPlayerPair: null, errors: [] };
      const enqueue = (kind, task, save) => jobs.push({ kind, task: { level: laid, goal: laid.goal, seconds, ...task }, save });
      if (maxP === 1 && v2TierOf(level) >= 2) {
        enqueue('v2 solo', {
          wholeLevel: true, players: 1, tries: soloTries,
          stopWins: countAllSolo ? soloTries + 1 : soloMaxWins + 1,
          key: `${level.id}|v2solo|1`,
        }, (res) => { report.soloMash = { ...res, tries: soloTries }; });
      }
      const cps = laid.checkpoints ?? [];
      const starts = [{ ...laid.spawn, spread: 44 }, ...cps.map((c) => ({ ...c, spread: 30 }))];
      for (const [field, kind, players, key] of [
        ['gatesOpenSolo', 'v2 gates-open 1P', 1, 'v2open1'],
        ['fourPlayerPair', 'v2 4P->2P', 2, 'v2pair2'],
      ]) {
        if (minP < (players === 1 ? 2 : 4)) continue;
        const sections = new Array(starts.length);
        report[field] = { tries: coopTries, sections };
        starts.forEach((start, section) => enqueue(kind, {
          section, start, spread: start.spread, targets: cps.slice(section),
          players, tries: coopTries, stopWins: 1, openAllGates: true,
          ...(players === 2 ? { v2PairChain: true } : {}),
          key: `${level.id}|${key}|${section}`,
        }, (res) => { sections[section] = { index: section, ...res }; }));
      }
      return report;
    });
    log(`\nv2 levels probe (${levels.length} levels, ${threads} threads)`);
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(threads, jobs.length) }, async () => {
      const worker = new Worker(new URL('./probe.mjs', import.meta.url), { workerData: { bundle: pathToFileURL(bundle).href } });
      workers.push(worker);
      // Listen from construction, including startup/import errors between jobs.
      let rejectJob;
      let failure;
      const broke = (error) => { failure = error; rejectJob?.(error); };
      worker.on('error', broke);
      worker.on('exit', (code) => broke(new Error(`worker exited before completing its probes (code ${code})`)));
      while (next < jobs.length) {
        const { kind, task, save } = jobs[next++];
        try {
          const result = await new Promise((resolveJob, reject) => {
            rejectJob = reject;
            if (failure) return reject(failure);
            worker.once('message', resolveJob);
            worker.postMessage({ ...task, from: 0, to: task.tries });
          });
          save(result);
        } catch (error) {
          throw new Error(`${task.level.id}: ${kind}${task.section === undefined ? '' : ` S${task.section + 1}`} probe failed: ${error.message}`, { cause: error });
        } finally {
          rejectJob = undefined;
          worker.removeAllListeners('message');
        }
      }
    }));
    // Workers may finish in any order; reports, errors and output follow the input order.
    reports.forEach((report, index) => {
      report.errors = evaluateV2ProbeResult(levels[index], report);
      if (report.soloMash) log(`  ${report.id} (v2 solo): ${report.soloMash.wins}/${report.soloMash.tries} random clears`);
      for (const [field, kind] of [['gatesOpenSolo', 'v2 gates-open 1P'], ['fourPlayerPair', 'v2 4P->2P']]) {
        if (report[field]) log(`  ${report.id} (${kind}): ${report[field].sections.map((s) => `S${s.index + 1}=${s.wins}/${report[field].tries}`).join(', ')}`);
      }
    });
    return reports;
  } finally {
    signal?.removeEventListener('abort', cancel);
    await Promise.all(workers.map((worker) => worker.terminate()));
    await rm(temporary, { recursive: true, force: true });
  }
}
