#!/usr/bin/env node
// 乱按探路：一段一段地让 1 个人、2 个人乱按，看到不到得了下一个检查点。
//
//   npm run probe                   查所有大关（levels/team）、多人关（levels/multi）及 v2 关
//   npm run probe -- table-06 ...   只报告，不查规则（闯关、难关、大关的 id 都行）
//   --quick                         CI 用，少按几次：1 个人 60 次、2 个人 30 次（平时 200 次、100 次）
//   --tries N  --pairs N  --seconds S  --threads T
//   --live                          照真人玩时的规矩（3.0：手自己找地方抓、拎着轻东西不能自己推自己，src/physics/world.ts 的 live）
//   --trio N                        做关时参考：1、2 个人都过不去的段再让 3 个人乱按 N 次（不算规则，乱按不会配合，过不去也不说明什么）
//
// 一段：出生点到第一个检查点、一个检查点到下一个、最后一个检查点到终点。从这一段的起点出发（出生点每人错开 44 px，
// 检查点错开 30 px，和复活一样；摔了就在这一段的起点复活），乱按 S 秒（默认 60，一段最长也是 60 秒）：有一个人到了后面任何一个检查点
// （60 px 内）或者进了终点，这一段就算过得去。乱按是一串随手的动作：往右爬、往右上爬墙、往右扑、往左、随便按，
// 每个动作的时长和方向都抖一抖。过不去的段报乱按最远到了哪（x），看得出卡在哪。
//
// 乱按过不去不等于一定过不去，但乱按过得去的地方一定不是「要大家」的地方。量过的：第一版大关每一段一个人乱按
// 头几次就过去了（跷跷板旁边的墙一个人就爬得上去）；现有 12 关每一段一个人乱按都过得去（table-06 的高筷子第 59 次）；
// 墙面带电的墙 300 px 高两个人乱按过得去，400 px 高 1 个人、2 个人都过不去。
// 大关按 4、5、6 个人各自的摆法查（只是只放 1 个、2 个人进去）；别的关按放进去的人数摆。
// 种子固定：换机器、换几个线程，过得去还是过不去都一样。
import { build } from 'esbuild';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { V2_LIMITS, evaluateV2ProbeResult, v2TierOf } from './v2-rules.mjs';

const LISTS = ['rects', 'ropes', 'seesaws', 'crates', 'boulders', 'fading', 'springs', 'hazards', 'movers', 'spinners', 'plates', 'gates'];
const V2_ALL_LISTS = [...LISTS, 'vents', 'lifts', 'keys', 'lanterns', 'lamps', 'dark', 'zerog', 'levers', 'pendulums', 'winds'];

// 一个 32 位的种子：每一次乱按只看「哪一关、哪一段、几个人、哪种摆法、第几次」，和线程怎么分无关
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [权重, 动作]：动作是几步 [帧数, 摇杆 x, 摇杆 y, 左手, 右手]
const MACROS = [
  [3, () => [[25, 0.6, 0.7, 0, 0], [45, 0.6, 0.15, 0, 1]]], // 往右爬：手伸到前下方，抓住往前拽
  [3, () => [[20, 0.6, -0.8, 0, 1], [30, 0.2, -1, 0, 1], [20, 0.6, -0.8, 1, 1], [10, 0.2, -1, 1, 0]]], // 往右上爬墙，两只手倒着抓
  [2, () => [[20, 0.6, 0.7, 1, 1], [25, 1, -0.4, 1, 1], [10, 1, -0.8, 0, 0]]], // 往右扑：抓着地往右上一甩就松手
  [1, () => [[25, -0.6, 0.7, 0, 0], [45, -0.6, 0.15, 1, 0]]], // 往左爬
  [1, () => [[20, -0.6, -0.8, 1, 0], [30, -0.2, -1, 1, 0], [20, -0.6, -0.8, 1, 1], [10, -0.2, -1, 0, 1]]], // 往左上爬
  [3, (r) => [[15 + Math.floor(r() * 30), r() * 2 - 1, r() * 2 - 1, r() < 0.5, r() < 0.5]]], // 随便按
];
const WEIGHT = MACROS.reduce((v, [w]) => v + w, 0);
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
function macro(r) {
  let pick = r() * WEIGHT;
  const [, make] = MACROS.find(([w]) => (pick -= w) < 0) ?? MACROS[0];
  const steps = make(r);
  const reps = 1 + Math.floor(r() * 3);
  const frames = [];
  for (let k = 0; k < reps; k++)
    for (const [n, ax, ay, gl, gr] of steps) {
      const input = { ax: clamp1(ax + (r() - 0.5) * 0.4), ay: clamp1(ay + (r() - 0.5) * 0.4), gl: !!gl, gr: !!gr };
      const len = Math.max(3, Math.round(n * (0.7 + r() * 0.6)));
      for (let f = 0; f < len; f++) frames.push(input);
    }
  return frames;
}

/** v2 反证：把关里所有门预设为全开并锁定，所有拉杆与踏板标为按下。 */
export function openSimGatesAndLevers(sim) {
  for (const g of sim.gates) {
    g.unlocked = true;
    g.open = 1;
    g.opening = true;
    g.x = g.def.x + g.def.move.x;
    g.y = g.def.y + g.def.move.y;
    g.rb.setTranslation({ x: g.x + g.w / 2, y: g.y + g.h / 2 }, true);
  }
  for (const lv of sim.levers) lv.on = true;
  for (const pl of sim.plates) pl.on = true;
  if (sim.gates.length) sim.world.propagateModifiedBodyPositionsToColliders();
}

/** 台面右边缘检测：供 v2 双人探针寻找起荡崖边。 */
function nearCliffRightEdge(level, p) {
  const feetY = p.body.y + 24;
  for (const r of level.rects ?? []) {
    if (r.grab === false && r.y < 48) continue;
    if (Math.abs(feetY - r.y) <= 18 && p.body.x >= r.x - 12 && p.body.x <= r.x + r.w + 12) {
      const distToRight = r.x + r.w - p.body.x;
      if (distToRight >= -8 && distToRight <= 52) return true;
    }
  }
  return false;
}

/** v2 双人协同人链摆荡+甩人输入控制器（识别假四人关里两人就能甩过去的峡谷）。 */
function makeV2PairChainController(r, level) {
  const swingTarget = 84 + Math.floor(r() * 120);
  const freq = 2.6 + r() * 0.9;
  let anchoredFrames = 0;
  let swingFrames = 0;
  let releasedFrames = 0;

  return (sim, queues) => {
    const p0 = sim.players[0];
    const p1 = sim.players[1];
    if (!p0 || !p1 || p0.dead || p1.dead) {
      anchoredFrames = swingFrames = releasedFrames = 0;
      for (let i = 0; i < 2; i++) {
        if (!queues[i].length) queues[i] = macro(r);
        sim.setInput(i, queues[i].shift());
      }
      return;
    }

    const p0HasTerrain = p0.arms.some((a) => a.grip?.kind === 'terrain');
    const chained =
      p1.arms.some((a) => a.grip?.kind === 'player' && a.grip.player === 0) ||
      p0.arms.some((a) => a.grip?.kind === 'player' && a.grip.player === 1);

    // 已经甩出后：P1 向前伸双手抓对岸并翻上台
    if (releasedFrames > 0) {
      releasedFrames++;
      sim.setInput(0, { ax: -0.3, ay: 0.8, gl: true, gr: false });
      const catchBank = releasedFrames >= 6;
      sim.setInput(1, { ax: 1, ay: releasedFrames > 28 ? -0.7 : -0.2, gl: catchBank, gr: catchBank });
      if (releasedFrames > 95) {
        anchoredFrames = swingFrames = releasedFrames = 0;
      }
      return;
    }

    // 已经连成双人链：按频率来回摆荡蓄速，到帧松手向右甩飞
    if (p0HasTerrain && chained) {
      swingFrames++;
      if (swingFrames >= swingTarget) {
        releasedFrames = 1;
        sim.setInput(0, { ax: 1, ay: -0.2, gl: true, gr: false });
        sim.setInput(1, { ax: 1, ay: -0.25, gl: false, gr: false });
        return;
      }
      const dir = Math.sin((swingFrames / 60) * freq) >= 0 ? 1 : -1;
      sim.setInput(0, { ax: dir * 0.4, ay: 0.6, gl: true, gr: p0.arms[1]?.grip?.kind === 'player' });
      sim.setInput(1, { ax: dir, ay: -0.3, gl: p1.arms[0]?.grip?.kind === 'player', gr: p1.arms[1]?.grip?.kind === 'player' });
      return;
    }

    // 到崖边扎桩搭链：P0 左手抓崖沿、右手向崖外下垂，P1 走过崖边抓 P0 的手/身子
    if (nearCliffRightEdge(level, p0) || anchoredFrames > 0) {
      anchoredFrames++;
      if (anchoredFrames <= 18) {
        sim.setInput(0, { ax: -0.5, ay: 0.9, gl: true, gr: false });
        sim.setInput(1, { ax: 0.8, ay: 0.2, gl: false, gr: true });
      } else if (anchoredFrames <= 85) {
        sim.setInput(0, { ax: 0.85, ay: 0.55, gl: true, gr: false });
        const reachUp = p1.body.x >= p0.body.x - 10;
        sim.setInput(1, reachUp ? { ax: -0.25, ay: -0.9, gl: true, gr: false } : { ax: 0.75, ay: 0.35, gl: false, gr: true });
      } else {
        anchoredFrames = 0;
      }
      return;
    }

    // 还没到崖边：两人向右爬近崖边
    for (let i = 0; i < 2; i++) {
      if (!queues[i].length) {
        queues[i] = [
          ...Array.from({ length: 22 }, () => ({ ax: 0.65, ay: 0.7, gl: false, gr: false })),
          ...Array.from({ length: 38 }, () => ({ ax: 0.65, ay: 0.15, gl: false, gr: true })),
        ];
      }
      sim.setInput(i, queues[i].shift());
    }
  };
}

// 一次乱按：过得去 ok 是 true；far 是这一次最远到的 x
export async function attempt({ createSim, CFG }, job, k) {
  const r = mulberry32(hash(`${job.key}|${k}`));
  const mode = job.wholeLevel ? 'climb' : 'team';
  const sim = await createSim(job.level, job.players, { mode });
  sim.live = process.env.HANG_ON_LIVE === '1';
  if (sim.live) sim.loosen();
  try {
    if (job.openAllGates) openSimGatesAndLevers(sim);
    if (!job.wholeLevel) {
      for (let i = 0; i < job.players; i++) sim.teleport(i, job.start.x + job.spread * i, job.start.y);
      sim.checkpoint = job.section - 1; // 摔了在这一段的起点复活
    }
    const queues = Array.from({ length: job.players }, () => []);
    const pairStep =
      job.v2PairChain && job.players === 2 && k % 2 === 1 ? makeV2PairChainController(r, job.level) : null;
    const g = job.goal;
    let far = -Infinity;
    for (let f = 0; f < 60 * job.seconds; f++) {
      if (pairStep) {
        pairStep(sim, queues);
      } else {
        for (let i = 0; i < job.players; i++) {
          if (!queues[i].length) queues[i] = macro(r);
          sim.setInput(i, queues[i].shift());
        }
      }
      sim.step(1 / 60);
      if (job.wholeLevel && sim.won) {
        for (const p of sim.players) if (!p.dead) far = Math.max(far, p.body.x);
        return { ok: true, far };
      }
      for (const p of sim.players) {
        if (p.dead) continue;
        const { x, y } = p.body;
        far = Math.max(far, x);
        if (x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h) return { ok: true, far };
        if (!job.wholeLevel && job.targets.some((t) => Math.hypot(x - t.x, y - t.y) < CFG.checkpointR)) return { ok: true, far };
      }
    }
    return { ok: false, far };
  } finally {
    sim.destroy();
  }
}

if (!isMainThread) {
  const physics = await import(workerData.bundle);
  parentPort.on('message', async (job) => {
    let far = -Infinity;
    let wins = 0;
    let first = -1;
    const stopWins = job.stopWins ?? 1;
    for (let k = job.from; k < job.to; k++) {
      const one = await attempt(physics, job, k);
      far = Math.max(far, one.far);
      if (one.ok) {
        if (first < 0) first = k;
        wins++;
        if (wins >= stopWins) {
          parentPort.postMessage({ first, wins, far });
          return;
        }
      }
    }
    parentPort.postMessage({ first, wins, far });
  });
}

function pool(size, bundle) {
  const idle = [];
  const waiting = [];
  const workers = Array.from({ length: size }, () => new Worker(fileURLToPath(import.meta.url), { workerData: { bundle } }));
  idle.push(...workers);
  const acquire = () => (idle.length ? Promise.resolve(idle.pop()) : new Promise((ok) => waiting.push(ok)));
  const free = (w) => {
    const next = waiting.shift();
    if (next) next(w);
    else idle.push(w);
  };
  return {
    size,
    async run(job) {
      const w = await acquire();
      try {
        return await new Promise((ok, fail) => {
          const done = (m) => {
            w.off('error', broke);
            ok(m);
          };
          const broke = (e) => {
            w.off('message', done);
            fail(e);
          };
          w.once('message', done);
          w.once('error', broke);
          w.postMessage(job);
        });
      } finally {
        free(w);
      }
    },
    close: () => Promise.all(workers.map((w) => w.terminate())),
  };
}

// 分成小份给各个线程；maxWins 默认为 0（只要过 1 次就停，保持旧逻辑一致）
async function probe(threads, task) {
  const chunk = 10;
  const maxWins = task.maxWins ?? 0;
  const countAll = task.countAll === true;
  let next = 0;
  let first = -1;
  let wins = 0;
  let far = -Infinity;
  await Promise.all(
    Array.from({ length: threads.size }, async () => {
      while ((countAll || wins <= maxWins) && next < task.tries) {
        const from = next;
        next = Math.min(task.tries, next + chunk);
        const stopWins = countAll ? chunk + 1 : Math.max(1, maxWins + 1 - wins);
        const got = await threads.run({ ...task, from, to: next, stopWins });
        far = Math.max(far, got.far);
        wins += got.wins ?? (got.first >= 0 ? 1 : 0);
        if (got.first >= 0 && (first < 0 || got.first < first)) first = got.first;
      }
    }),
  );
  return { first, wins, far };
}

function fixedLayout(forPlayers, level, n, keys = LISTS) {
  const laid = forPlayers(level, n);
  const out = { ...laid };
  for (const key of keys) if (laid[key]) out[key] = laid[key].map(({ players, ...item }) => item);
  return out;
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * 给验收器用：探一组关，每关每段过不过得去。
 * entries: [{ level, team }]，team 为真按 4、5、6 个人的摆法查。
 * 返回 [{ id, team, sections: [{ index, from, to, team, layouts: [{ counts, one, two, three }] }], teamSections }]，
 * teamSections 是 1 个人、2 个人在每种摆法里都过不去的段（从 0 数，0 是出生点那段）。
 */
export async function probeLevels(entries, { solo = 200, pairs = 100, seconds = 60, trio = 0, threads: size = Math.max(1, Math.min(8, availableParallelism())), log = () => {} } = {}) {
  const temporary = await mkdtemp(join(tmpdir(), 'hang-on-probe-'));
  const bundle = join(temporary, 'physics.mjs');
  await build({
    stdin: {
      contents: "export {createSim} from './src/physics/world'; export {CFG} from './src/physics/config'; export {forPlayers} from './src/physics/level';",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: bundle,
    logLevel: 'silent',
  });
  const { forPlayers } = await import(pathToFileURL(bundle).href);
  const threads = pool(size, pathToFileURL(bundle).href);
  const said = (r, n) => (r === null ? '—' : r.first >= 0 ? `过得去（第 ${r.first + 1} 次）` : `0/${n}，最远 x=${Math.round(r.far)}`);
  log(`乱按探路：1 个人 ${solo} 次、2 个人 ${pairs} 次，每次 ${seconds} 秒，${size} 个线程`);
  log(`| Level | 摆法 | 段 | 从 → 到 | 1 个人 | 2 个人 | 要大家 |${trio ? ' 3 个人（参考） |' : ''}`);
  log(`| --- | --- | --- | --- | --- | --- | :---: |${trio ? ' --- |' : ''}`);
  const results = [];
  try {
    for (const { level, team } of entries) {
      // 大关按 4、5、6 个人各自的摆法；一样的摆法只查一次
      const layouts = [];
      if (team) {
        for (let n = 4; n <= 6; n++) {
          const laid = fixedLayout(forPlayers, level, n);
          const sig = JSON.stringify(LISTS.map((k) => laid[k] ?? []));
          const same = layouts.find((l) => l.sig === sig);
          if (same) same.counts.push(n);
          else layouts.push({ sig, laid, counts: [n] });
        }
      } else layouts.push({ laid: level, counts: [] });
      const cps = level.checkpoints ?? [];
      const starts = [{ ...level.spawn, spread: 44, name: '出生点' }, ...cps.map((c, i) => ({ ...c, spread: 30, name: `检查点 ${i + 1}` }))];
      const sections = starts.map((start, s) => ({
        index: s,
        from: { x: start.x, y: start.y },
        to: s < cps.length ? { x: cps[s].x, y: cps[s].y } : { x: level.goal.x + level.goal.w / 2, y: level.goal.y + level.goal.h / 2 },
        team: true,
        layouts: [],
      }));
      for (const { laid, counts } of layouts) {
        const layoutName = counts.length ? `${counts[0]}${counts.length > 1 ? `–${counts[counts.length - 1]}` : ''} 人` : '—';
        for (const section of sections) {
          const s = section.index;
          const start = starts[s];
          const task = { level: laid, section: s, start, spread: start.spread, targets: cps.slice(s), goal: level.goal, seconds };
          const one = await probe(threads, { ...task, players: 1, tries: solo, key: `${level.id}|${s}|1|${counts.join('')}` });
          const two = one.first >= 0 ? null : await probe(threads, { ...task, players: 2, tries: pairs, key: `${level.id}|${s}|2|${counts.join('')}` });
          const hard = one.first < 0 && two.first < 0;
          const three = hard && trio ? await probe(threads, { ...task, players: 3, tries: trio, key: `${level.id}|${s}|3|${counts.join('')}` }) : null;
          if (!hard) section.team = false;
          section.layouts.push({ counts, one, two, three });
          const toName = s < cps.length ? `检查点 ${s + 1}` : '终点';
          log(
            `| ${level.id} | ${layoutName} | ${s + 1} | ${start.name} (${Math.round(section.from.x)},${Math.round(section.from.y)}) → ${toName} (${Math.round(section.to.x)},${Math.round(section.to.y)}) | ${said(one, solo)} | ${said(two, pairs)} | ${hard ? '是' : '否'} |${trio ? ` ${said(three, trio)} |` : ''}`,
          );
        }
      }
      results.push({ id: level.id, team, sections, teamSections: sections.filter((x) => x.team).map((x) => x.index) });
    }
  } finally {
    await threads.close();
    await rm(temporary, { recursive: true, force: true });
  }
  return results;
}

/** 大关的规则：至少两段 1 个人、2 个人都过不去，而且不能只有第一段。返回说不过去的话，过了是 null。 */
export function teamProbeFailure({ id, teamSections }) {
  if (teamSections.length >= 2 && teamSections.some((s) => s > 0)) return null;
  const which = teamSections.length ? `（第 ${teamSections.map((s) => s + 1).join('、')} 段）` : '';
  return `${id}: 1 个人和 2 个人乱按都过不去的段只有 ${teamSections.length} 段${which}；大关要至少两段，而且不能只有第一段`;
}

// C14 — multiplayer probes are separate from C9's one-and-two-player rules.
const multiProbeIds = Array.from({ length: 9 }, (_, i) => `multi-0${i + 1}`);
export async function probeMultiLevels(entries, { solo = 200, seconds = 60, threads: size = Math.max(1, Math.min(8, availableParallelism())), log = () => {} } = {}) {
  const temporary = await mkdtemp(join(tmpdir(), 'hang-on-multi-probe-'));
  let workers;
  try {
    const bundle = join(temporary, 'physics.mjs');
    await build({ stdin: { contents: "export {createSim} from './src/physics/world'; export {CFG} from './src/physics/config'; export {forPlayers} from './src/physics/level';", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', outfile: bundle, logLevel: 'silent' });
    const { forPlayers } = await import(pathToFileURL(bundle).href);
    workers = pool(size, pathToFileURL(bundle).href);
    log(`\nMulti levels: 1 player × ${solo} attempts × ${seconds}s on each 2/3/4-player layout`);
    log('| Level | Layout | Section | From → To | Solo | Needs partners |');
    log('| --- | --- | ---: | --- | --- | :---: |');
    const results = [];
    for (const { level } of entries) {
      if (!multiProbeIds.includes(level.id)) throw new Error(`unexpected multi level ${level.id}: multi-01…multi-09 only`);
      const groups = [];
      for (const n of [2, 3, 4]) {
        const laid = fixedLayout(forPlayers, level, n);
        const sig = JSON.stringify(LISTS.map(k => laid[k] ?? []));
        const same = groups.find(g => g.sig === sig);
        if (same) same.counts.push(n);
        else groups.push({ sig, laid, counts: [n] });
      }
      const cps = level.checkpoints ?? [];
      const starts = [{ ...level.spawn, spread: 44 }, ...cps.map(p => ({ ...p, spread: 30 }))];
      const sections = starts.map((_, index) => ({ index, blocked: true, layouts: [] }));
      for (const { laid, counts } of groups) for (const section of sections) {
        const k = section.index, start = starts[k];
        const one = await probe(workers, { level: laid, section: k, start, spread: start.spread, targets: cps.slice(k), goal: level.goal, seconds, players: 1, tries: solo, key: `${level.id}|${k}|1|${counts.join('')}` });
        section.blocked &&= one.first < 0;
        section.layouts.push({ counts, one });
        const to = cps[k] ?? { x: level.goal.x + level.goal.w / 2, y: level.goal.y + level.goal.h / 2 };
        log(`| ${level.id} | ${counts.join('/')} | ${k + 1} | (${start.x},${start.y}) → (${to.x},${to.y}) | ${one.first < 0 ? `0/${solo}; max x=${Math.round(one.far)}` : `cleared on attempt ${one.first + 1}`} | ${one.first < 0 ? 'YES' : 'NO'} |`);
      }
      results.push({ id: level.id, tier: level.tier, sections, blocked: sections.filter(s => s.blocked).map(s => s.index) });
    }
    return results;
  } finally {
    await workers?.close();
    await rm(temporary, { recursive: true, force: true });
  }
}
export function multiProbeFailure({ id, tier, blocked }) {
  const need = tier === 0 ? 1 : 2;
  if (blocked.length >= need && (tier === 0 || blocked.some(k => k > 0))) return null;
  return `${id}: only ${blocked.length} solo-blocked sections (${blocked.map(k => k + 1).join(',') || 'none'}); tier ${tier} needs ${need}${tier ? ', including one after the opening' : ''} on every 2/3/4-player layout`;
}

// ============================================================================
// G2 — v2 关卡探针（门全开单人 0/300、四人关双人 0/300、单人困难关乱按 ≤ 5/200）
// ============================================================================

async function runSingleThreadTask(physics, task) {
  const maxWins = task.maxWins ?? 0;
  const countAll = task.countAll === true;
  let first = -1;
  let wins = 0;
  let far = -Infinity;
  for (let k = 0; k < task.tries; k++) {
    const one = await attempt(physics, task, k);
    far = Math.max(far, one.far);
    if (one.ok) {
      if (first < 0) first = k;
      wins++;
      if (!countAll && wins > maxWins) break;
    }
  }
  return { first, wins, far };
}

async function runV2ProbeForLevel(runner, forPlayers, level, {
  coopTries = V2_LIMITS.coopCounterProbeTries,
  soloTries = V2_LIMITS.soloProbeTries,
  soloMaxWins = V2_LIMITS.soloProbeMaxWins,
  countAllSolo = false,
  seconds = 60,
} = {}) {
  const [minP, maxP] = level.players ?? [1, 1];
  const tier = v2TierOf(level);
  const laid = fixedLayout(forPlayers, level, minP, V2_ALL_LISTS);
  const cps = laid.checkpoints ?? [];
  const starts = [{ ...laid.spawn, spread: 44 }, ...cps.map((c) => ({ ...c, spread: 30 }))];
  const report = { id: level.id, soloMash: null, gatesOpenSolo: null, fourPlayerPair: null, errors: [] };

  if (maxP === 1 && tier >= 2) {
    const res = await runner({
      level: laid,
      wholeLevel: true,
      goal: laid.goal,
      seconds,
      players: 1,
      tries: soloTries,
      maxWins: soloMaxWins,
      countAll: countAllSolo,
      key: `${level.id}|v2solo|1`,
    });
    report.soloMash = { ...res, tries: soloTries };
  }

  if (minP >= 2) {
    const sections = [];
    for (let s = 0; s < starts.length; s++) {
      const res = await runner({
        level: laid,
        section: s,
        start: starts[s],
        spread: starts[s].spread,
        targets: cps.slice(s),
        goal: laid.goal,
        seconds,
        players: 1,
        tries: coopTries,
        maxWins: 0,
        openAllGates: true,
        key: `${level.id}|v2open1|${s}`,
      });
      sections.push({ index: s, ...res });
    }
    report.gatesOpenSolo = { tries: coopTries, sections };
  }

  if (minP >= 4) {
    const sections = [];
    for (let s = 0; s < starts.length; s++) {
      const res = await runner({
        level: laid,
        section: s,
        start: starts[s],
        spread: starts[s].spread,
        targets: cps.slice(s),
        goal: laid.goal,
        seconds,
        players: 2,
        tries: coopTries,
        maxWins: 0,
        openAllGates: true,
        v2PairChain: true,
        key: `${level.id}|v2pair2|${s}`,
      });
      sections.push({ index: s, ...res });
    }
    report.fourPlayerPair = { tries: coopTries, sections };
  }

  report.errors = evaluateV2ProbeResult(level, report);
  return report;
}

/** 单进程内直接用传入的 physics 模块跑一关 v2 探针（供 vitest 小关 fixture 测试快速调用）。 */
export async function probeV2WithPhysics(physics, level, options = {}) {
  return runV2ProbeForLevel((task) => runSingleThreadTask(physics, task), physics.forPlayers, level, options);
}

/** 多线程 worker 池批量跑一组 v2 关卡探针（供 npm run levels 与 npm run probe 调用）。 */
export async function probeV2Levels(levels, {
  coopTries = V2_LIMITS.coopCounterProbeTries,
  soloTries = V2_LIMITS.soloProbeTries,
  soloMaxWins = V2_LIMITS.soloProbeMaxWins,
  countAllSolo = false,
  seconds = 60,
  threads: size = Math.max(1, Math.min(8, availableParallelism())),
  log = () => {},
} = {}) {
  if (!levels.length) return [];
  const temporary = await mkdtemp(join(tmpdir(), 'hang-on-v2-probe-'));
  let workers;
  try {
    const bundle = join(temporary, 'physics.mjs');
    await build({
      stdin: {
        contents: "export {createSim} from './src/physics/world'; export {CFG} from './src/physics/config'; export {forPlayers} from './src/physics/level';",
        resolveDir: root,
      },
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: bundle,
      logLevel: 'silent',
    });
    const { forPlayers } = await import(pathToFileURL(bundle).href);
    workers = pool(size, pathToFileURL(bundle).href);
    log(`\nv2 levels probe (${levels.length} levels, ${size} threads)`);
    const results = [];
    for (const level of levels) {
      const r = await runV2ProbeForLevel((task) => probe(workers, task), forPlayers, level, {
        coopTries,
        soloTries,
        soloMaxWins,
        countAllSolo,
        seconds,
      });
      if (r.soloMash) log(`  ${level.id} (v2 solo): ${r.soloMash.wins}/${r.soloMash.tries} random clears`);
      if (r.gatesOpenSolo) {
        log(
          `  ${level.id} (v2 gates-open 1P): ${r.gatesOpenSolo.sections.map((s) => `S${s.index + 1}=${s.wins}/${r.gatesOpenSolo.tries}`).join(', ')}`,
        );
      }
      if (r.fourPlayerPair) {
        log(
          `  ${level.id} (v2 4P->2P): ${r.fourPlayerPair.sections.map((s) => `S${s.index + 1}=${s.wins}/${r.fourPlayerPair.tries}`).join(', ')}`,
        );
      }
      results.push(r);
    }
    return results;
  } finally {
    await workers?.close();
    await rm(temporary, { recursive: true, force: true });
  }
}

async function main() {
  const levelsDir = join(root, 'levels');
  const teamDir = join(levelsDir, 'team');
  const args = process.argv.slice(2);
  const flag = (name, fallback) => {
    const i = args.indexOf(name);
    return i >= 0 ? Number(args[i + 1]) : fallback;
  };
  const quick = args.includes('--quick');
  // 工作线程跟着继承
  if (args.includes('--live')) process.env.HANG_ON_LIVE = '1';
  const options = {
    solo: flag('--tries', quick ? 60 : 200),
    pairs: flag('--pairs', quick ? 30 : 100),
    seconds: flag('--seconds', 60),
    trio: flag('--trio', 0),
    threads: flag('--threads', Math.max(1, Math.min(8, availableParallelism()))),
    log: (line) => console.log(line),
  };
  const ids = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && args[i - 1] !== '--quick' && args[i - 1] !== '--live'));
  const entries = [];
  const multiEntries = [];
  const v2Entries = [];
  const multiDir = join(levelsDir, 'multi');
  if (ids.length) {
    for (const id of ids) {
      for (const [dir, isTeam] of [[teamDir, true], [multiDir, false], [levelsDir, false]]) {
        const text = await readFile(join(dir, `${id}.json`), 'utf8').catch(() => null);
        if (!text) continue;
        const parsed = JSON.parse(text);
        if (parsed.v2) v2Entries.push(parsed);
        else if (dir === multiDir) multiEntries.push({ level: parsed });
        else entries.push({ level: parsed, team: isTeam });
        break;
      }
      if (!entries.some((e) => e.level.id === id) && !multiEntries.some((e) => e.level.id === id) && !v2Entries.some((l) => l.id === id)) {
        throw new Error(`没有这一关：${id}`);
      }
    }
  } else {
    for (const f of (await readdir(teamDir).catch(() => [])).filter((f) => f.endsWith('.json')).sort()) {
      const lv = JSON.parse(await readFile(join(teamDir, f), 'utf8'));
      if (lv.v2) v2Entries.push(lv);
      else entries.push({ level: lv, team: true });
    }
    for (const f of (await readdir(multiDir).catch(() => [])).filter((f) => f.endsWith('.json')).sort()) {
      const lv = JSON.parse(await readFile(join(multiDir, f), 'utf8'));
      if (lv.v2) v2Entries.push(lv);
      else multiEntries.push({ level: lv });
    }
    for (const f of (await readdir(levelsDir).catch(() => [])).filter((f) => f.endsWith('.json')).sort()) {
      const lv = JSON.parse(await readFile(join(levelsDir, f), 'utf8'));
      if (lv.v2) v2Entries.push(lv);
    }
    if (!entries.length && !multiEntries.length && !v2Entries.length) {
      console.log('probe: 还没有大关（levels/team），没东西可查');
      return;
    }
  }
  const started = Date.now();
  const results = entries.length ? await probeLevels(entries, options) : [];
  const multiResults = multiEntries.length ? await probeMultiLevels(multiEntries, options) : [];
  const v2Results = v2Entries.length
    ? await probeV2Levels(v2Entries, {
        coopTries: quick ? 60 : V2_LIMITS.coopCounterProbeTries,
        soloTries: quick ? 60 : V2_LIMITS.soloProbeTries,
        seconds: options.seconds,
        threads: options.threads,
        log: options.log,
      })
    : [];
  const took = `${((Date.now() - started) / 1000).toFixed(0)} 秒`;
  // 不点名的时候查大关的规则；点了名只报告
  const failures = [
    ...(ids.length ? [] : results.map(teamProbeFailure)),
    ...multiResults.map(multiProbeFailure),
    ...v2Results.flatMap((r) => r.errors),
  ].filter(Boolean);
  if (multiResults.length) {
    const docs = await readFile(resolve(root, '../../docs/levels/multi/README.md'), 'utf8');
    const manifest = /<!-- C14_MULTI_SECTIONS (.+) -->/.exec(docs);
    if (!manifest) failures.push('multi README: missing C14_MULTI_SECTIONS manifest');
    else {
      const declared = JSON.parse(manifest[1]);
      for (const r of multiResults) for (const k of declared[r.id] ?? []) if (!r.blocked.includes(k))
        failures.push(`${r.id}: declared cooperation section ${k} is solo-reachable on at least one 2/3/4-player layout`);
    }
  }
  for (const r of multiResults) console.log(`${r.id}: solo-blocked sections (zero-based): ${r.blocked.join(',')}; ${multiProbeFailure(r) ?? 'PASS'}`);
  if (failures.length) {
    for (const f of failures) console.error(`probe: FAIL — ${f}`);
    console.error(`probe: FAIL（${failures.length}）；${took}`);
    process.exitCode = 1;
  } else console.log(`probe: ${ids.length ? '只报告' : `${results.length} 个大关${v2Results.length ? ` + ${v2Results.length} 个 v2 关` : ''}每关探针验收 PASS`}；${took}`);
}

if (isMainThread && process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
