#!/usr/bin/env node
// 陪练（12-24）：每日一关还没有人上榜的时候，带路的那个影子。每关录好的单人回放（levels/replays/*.p1.json）真的在物理里
// 跑一遍，记下一秒 12 张，再挑出几处站得住的地方（失重区里飘得慢的地方也行），让他在那儿等人、挥手。下一段路要坐升降台、
// 缆车，要等汽柱、摆锤的，记下那一样多久一圈（src/host/clockwork.ts）：他等人上来了，再等它转回录的时候那个样子才走。
//   npm run guide            重做 src/guides/ 里的每一份，和服务器看成绩信不信得过要用的 courses.json
//   npm run guide -- table-01 van-07   只看这几关挑了哪几处（不写）
// 改了每日一关里的关、换了它的回放，就要重跑；src/guides.test.ts 会查对不对得上。
import { build } from 'esbuild';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src/guides');
const only = process.argv.slice(2);

/** levels.ts 里的 import.meta.glob（vite 的）：照样把 levels/ 下的 json 读进来。 */
globalThis.__levelFiles = (pattern) => {
  const dir = resolve(root, 'src', pattern.replace(/\/\*\.json$/, ''));
  return Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => [`${pattern.replace('*.json', '')}${f}`, JSON.parse(readFileSync(join(dir, f), 'utf8'))]));
};
const tmp = await mkdtemp(join(tmpdir(), 'hang-on-guide-'));
const file = join(tmp, 'game.mjs');
await build({
  stdin: {
    contents: `export { createSim } from './src/physics/world'; export { forPlayers } from './src/physics/level'; export { CFG } from './src/physics/config';
      export { DAILY_LEVELS, ruleTierOfLevel } from './src/levels'; export { Recorder, stamp } from './src/host/shadow'; export { clockOf, machinesOf } from './src/host/clockwork'; export { alongOf } from './src/ui/hud'; export { climbed } from './src/climb';`,
    resolveDir: root,
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: file,
  logLevel: 'silent',
  loader: { '.css': 'empty', '.woff2': 'empty' },
  define: { 'import.meta.glob': 'globalThis.__levelFiles' },
});
const g = await import(pathToFileURL(file).href);
await rm(tmp, { recursive: true, force: true });
const { CFG, DAILY_LEVELS } = g;
const HZ = 12;
const R = CFG.bodyR;

/** 站得住的地方：脚下是一块不动的台子，左右都踩得到，身子不埋在墙里、不碰要命的。 */
function footing(level, x, y) {
  const solid = level.rects.filter((r) => !r.hidden);
  const floor = solid.filter((r) => r.kind === 'ground' && r.x <= x - R * 0.7 && r.x + r.w >= x + R * 0.7 && r.y >= y + R - 14).sort((a, b) => a.y - b.y)[0];
  if (!floor) return null;
  const top = floor.y - R;
  const hit = (r) => r.x < x + R - 1 && r.x + r.w > x - R + 1 && r.y < top + R - 1 && r.y + r.h > top - R;
  if (solid.some((r) => r !== floor && hit(r)) || (level.hazards ?? []).some(hit) || (level.crates ?? []).some(hit)) return null;
  return { y: top, gap: floor.y - (y + R) };
}
/** 飘着等的地方：身子整个在失重区里，不挨着墙、不碰要命的。 */
function floating(level, x, y) {
  const hit = (r) => r.x < x + R + 20 && r.x + r.w > x - R - 20 && r.y < y + R + 20 && r.y + r.h > y - R - 20;
  return (level.zerog ?? []).some((r) => r.x <= x - R && r.x + r.w >= x + R && r.y <= y - R && r.y + r.h >= y + R) && ![...level.rects.filter((r) => !r.hidden), ...(level.hazards ?? []), ...(level.crates ?? [])].some(hit);
}

const courses = {};
const rows = [];
if (!only.length) {
  await mkdir(out, { recursive: true });
  for (const f of await readdir(out)) if (f.endsWith('.json')) await rm(join(out, f));
}
for (const raw of DAILY_LEVELS) {
  if (only.length && !only.includes(raw.id)) continue;
  const level = g.forPlayers(raw, 1);
  const tier = g.ruleTierOfLevel(raw);
  const replay = JSON.parse(await readFile(join(root, 'levels/replays', `${raw.id}.p1.json`), 'utf8'));
  const sim = await g.createSim(level, 1, ...(level.stamina && tier >= 1 ? [{ mode: 'climb', stamina: tier === 2 ? 'hard' : 'medium' }] : []));
  const rec = new g.Recorder();
  /** 一秒 12 张，和影子一张对一张。 */
  const seen = [];
  for (let i = 0; i < replay.frames.length + 1200 && !sim.won; i++) {
    sim.setInput(0, (replay.frames[i] ?? replay.frames.at(-1))[0]);
    sim.step(replay.dt);
    const p = sim.players[0];
    rec.push(sim.time, p);
    while (seen.length <= Math.floor(sim.time * HZ + 1e-6)) seen.push({ x: p.body.x, y: p.body.y, v: Math.hypot(p.body.vx, p.body.vy), grip: p.arms.some((a) => a.grip), hands: p.arms.filter((a) => a.grip).map((a) => ({ x: a.hand.x, y: a.hand.y })), dead: p.dead, cp: sim.checkpoint });
    for (const e of sim.events) if (e.type === 'checkpoint') rec.pass(e.index, sim.time);
  }
  if (!sim.won) throw new Error(`${raw.id}: the recorded climb does not reach the top`);
  const run = rec.done(sim.time, g.stamp(level));
  sim.destroy();

  const to = level.goal;
  // 到顶以后站哪儿等：最后那一张脚下；悬着的就找终点那一块底下的台子
  const tail = seen.filter((s) => !s.dead).at(-1);
  const foot = [tail.x, to.x + to.w / 2, to.x + 30, to.x + to.w - 30].map((x) => [x, footing(level, x, Math.min(tail.y, to.y + to.h))]).find(([, f]) => f && f.gap < 260);
  const end = foot ? [Math.round(foot[0]), Math.round(foot[1].y)] : [Math.round(tail.x), Math.round(tail.y)];

  // 挑等人的地方：离台子近、走得慢的那几张；和前一处隔开一段路就算一处。失重区里没有台子，飘得慢的地方也行，隔得开一点
  const stops = [];
  const spot = (s) => {
    if (s.dead) return null;
    const f = footing(level, s.x, s.y);
    if (f && f.gap < 70) return { y: f.y, cost: Math.max(0, f.gap) + s.v * 0.07 + (s.grip ? 10 : 0), far: 200 };
    return floating(level, s.x, s.y) ? { y: s.y, cost: 24 + s.v * 0.07 + (s.grip ? 10 : 0), far: 420 } : null;
  };
  const spots = seen.map(spot);
  let from = Math.round(HZ * 0.9);
  let last = { x: seen[0].x, y: seen[0].y, along: 0 };
  const stop = seen.length - Math.round(HZ * 1.1);
  while (from < stop) {
    // 往后看三秒：走远了的里头，挑最好站的那一张
    let best = -1;
    for (let i = from; i < Math.min(stop, from + HZ * 3); i++) {
      const c = spots[i];
      if (!c || c.cost > 60 || Math.hypot(seen[i].x - last.x, seen[i].y - last.y) < c.far || Math.hypot(seen[i].x - end[0], seen[i].y - end[1]) < 160) continue;
      if (best < 0 || c.cost < spots[best].cost - 4) best = i;
      // 找到一个很好站的就别再往后挑了
      if (spots[best].cost < 14 && i - best > HZ * 0.6) break;
    }
    if (best < 0) {
      from += HZ;
      continue;
    }
    const s = seen[best];
    const { y } = spots[best];
    const along = g.alongOf(level, { x: s.x, y }, s.cp);
    // 路是绕着走的，不比前一处远就不算
    if (along > last.along + 0.03 && along < 0.97) {
      // 录的时候从这儿出发摔过一次、又回到这儿的：摔的那一趟不演，从最后一次离开这儿接着走
      let leave = best;
      for (let i = best + 1, fell = false; i < stop; i++) {
        fell ||= seen[i].dead;
        if (fell && !seen[i].dead && Math.hypot(seen[i].x - s.x, seen[i].y - s.y) < 40) leave = i;
      }
      // 录的时候他自己也在这儿站了一会儿（等升降台）：从要动身的那一张接着走，不再站一遍
      while (leave + 1 < stop && !seen[leave + 1].dead && Math.hypot(seen[leave + 1].x - s.x, seen[leave + 1].y - s.y) < 46) leave++;
      stops.push({ at: best, x: Math.round(s.x), y: Math.round(y), leave });
      last = { x: s.x, y, along };
      from = Math.max(leave, best + Math.round(HZ * 0.8));
    } else from = best + Math.round(HZ * 0.8);
  }
  if (seen.slice(0, stops[0]?.at ?? 0).some((s) => s.dead)) throw new Error(`${raw.id}: the recorded climb falls before the first waiting place`);
  // 每一段路照哪一样的钟；从起点出发的那一段本来就是对着的，他从头再做一遍的时候也要对
  const machines = g.machinesOf(level);
  const poses = seen.map((s) => (s.dead ? null : s));
  const clocks = [{ leave: 0 }, ...stops].map((a, k) => g.clockOf(machines, poses, a.leave, stops[k]?.at ?? seen.length - 1, HZ));
  const least = Math.round(Math.min(run.t * 0.4, (level.par?.seconds ?? 60) * 0.15) * 10) / 10;
  courses[raw.id] = { v: run.v, from: [level.spawn.x, level.spawn.y], to: [to.x, to.y, to.w, to.h], least };
  if (!g.climbed(run, courses[raw.id])) throw new Error(`${raw.id}: the recorded climb does not pass the server's own check`);
  const beat = (m) => (m ? Math.round(m.period * 1000) / 1000 : 0);
  const word = { mover: '台', lift: '缆', vent: '汽', pendulum: '锤', wind: '风' };
  const legs = [{ leave: 0 }, ...stops].map((a, k) => ((stops[k]?.at ?? seen.length - 1) - a.leave) / HZ);
  rows.push(`${raw.id} ${raw.name?.zh ?? ''}  ${run.t} 秒  等人 ${stops.length} 处，最长一段 ${Math.max(...legs).toFixed(1)} 秒：${stops.map((s, k) => `${(s.at / HZ).toFixed(1)}s(${s.x},${s.y})${clocks[k + 1] ? word[clocks[k + 1].kind] + beat(clocks[k + 1]) : ''}`).join(' ')}  到顶站 (${end})${foot ? '' : ' 悬着'}  最快 ${least} 秒`);
  const data = { v: run.v, t: run.t, cp: run.cp, d: run.d, stops: stops.map((s, k) => [s.at, s.x, s.y, s.leave, beat(clocks[k + 1])]), ...(clocks[0] ? { beat: beat(clocks[0]) } : {}), end };
  if (!only.length) await writeFile(join(out, `${raw.id}.json`), `${JSON.stringify(data)}\n`);
}
if (!only.length) await writeFile(join(out, 'courses.json'), `{\n${Object.entries(courses).map(([id, c]) => `  ${JSON.stringify(id)}: ${JSON.stringify(c)}`).join(',\n')}\n}\n`);
console.log(rows.join('\n'));
