#!/usr/bin/env node
// 手会不会卡住（12-22，Steve 在涨潮集装箱速攀里左手掉到柱子底下拉不出来）：每关照真人玩的规则（live）乱玩一阵，
// 摇杆推着、空手却离它该去的地方很远、又不往那边走，就是卡住。列出每关最久卡了几秒、在哪儿。
//   node scripts/hand-scan.mjs [--ids van-208,table-06] [--seconds 40] [--seeds 2] [--max 0.6] [--climbs]
// --climbs：不乱按，照录好的回放的按法来，每个人晚一点点（第 1 遍不晚）。比乱按更像真人爬，抓着翻台子、松手都有，卡得也更多：
// 12-22 以前 273 遍里 101 遍手会卡、最久 16.6 秒，43 遍胳膊穿在台子里、最久 22.8 秒，乱按只看得出一小半。
// 还看有没有谁被弹飞（FLUNG px/s 以上）。最久超过 --max 秒退出码是 1。
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HAND = 10;
const REACH = 88;
const FLUNG = 3500;

/** 从肩膀往 want 那边，手能一路直着伸到哪（碰到硬东西就停在前面）。 */
function clip(sim, from, want) {
  const dx = want.x - from.x;
  const dy = want.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  let ok = { ...from };
  for (let d = 4; d <= len; d += 4) {
    const at = { x: from.x + (dx / len) * d, y: from.y + (dy / len) * d };
    for (let k = 0; k < 8; k++) if (sim.insideSolid({ x: at.x + Math.cos((k * Math.PI) / 4) * (HAND - 2), y: at.y + Math.sin((k * Math.PI) / 4) * (HAND - 2) })) return ok;
    ok = at;
  }
  return ok;
}

async function scan(physics, level, players, seconds, seed, frames) {
  let s = (seed * 7919 + [...level.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const sim = await physics.createSim(level, players, { mode: level.arena ? 'last' : 'climb', helper: true, ...(level.stamina ? { stamina: 'medium' } : {}) });
  sim.live = true;
  sim.loosen?.();
  const plan = sim.players.map(() => ({ until: 0, ax: 0, ay: 0, gl: 0, gr: 0 }));
  const bad = sim.players.map(() => [0, 1].map(() => ({ t: 0, a: 0 })));
  // 胳膊穿过硬东西（抓着的时候不算）：松手以后还穿着多久
  const pierced = sim.players.map(() => [0, 1].map(() => 0));
  let through = { t: 0 };
  let throughAll = 0;
  let worst = { t: 0 };
  let total = 0;
  // 被弹飞：掉得再久、弹簧弹得再高也到不了 3500 px/s；胳膊摆错了地方，关节一拉就是一万多
  let boom = null;
  const dt = 1 / 120;
  // 照回放按：60 Hz 的按法，第 seed 遍里第 i 个人晚 (seed - 1) × (i + 1) × 7 帧
  const late = (n, i) => frames[Math.min(frames.length - 1, Math.max(0, (n >> 1) - (seed - 1) * (i + 1) * 7))]?.[i];
  const ends = frames ? Math.min(frames.length * 2, seconds * 120) : seconds * 120;
  for (let n = 0; n < ends && !sim.won; n++) {
    if (frames) sim.players.forEach((_, i) => late(n, i) && sim.setInput(i, late(n, i)));
    else sim.players.forEach((p, i) => {
      const w = plan[i];
      if (sim.time >= w.until) {
        const a = rnd() * Math.PI * 2;
        const m = rnd() < 0.12 ? 0 : 0.7 + rnd() * 0.3;
        Object.assign(w, { until: sim.time + 0.5 + rnd() * 1.8, ax: Math.cos(a) * m, ay: Math.sin(a) * m });
      }
      if (rnd() < 0.012) w.gl = rnd() < 0.5 ? 1 : 0;
      if (rnd() < 0.012) w.gr = rnd() < 0.5 ? 1 : 0;
      sim.setInput(i, { ax: w.ax, ay: w.ay, gl: !!w.gl, gr: !!w.gr });
    });
    sim.step(dt);
    sim.players.forEach((p, i) => {
      const v = Math.hypot(p.body.vx, p.body.vy);
      if (v > FLUNG && v > (boom?.v ?? 0)) boom = { v, at: sim.time, p: i, body: [p.body.x, p.body.y].map(Math.round) };
    });
    if (n % 3) continue;
    sim.players.forEach((p, i) =>
      p.arms.forEach((arm, k) => {
        const b = bad[i][k];
        const q = arm.pts.length ? arm.pts : [arm.hand];
        const in1 = !p.dead && !arm.grip && !sim.armHeld?.(arm) && q.slice(1).some((e, j) => [0.15, 0.35, 0.5, 0.65, 0.85].some((f) => sim.insideSolid({ x: q[j].x + (e.x - q[j].x) * f, y: q[j].y + (e.y - q[j].y) * f })));
        pierced[i][k] = in1 ? pierced[i][k] + dt * 3 : 0;
        if (pierced[i][k] > 0.3) throughAll += dt * 3;
        if (pierced[i][k] > through.t) through = { t: pierced[i][k], at: sim.time, p: i, hand: k ? '右' : '左', body: [p.body.x, p.body.y].map(Math.round), h: [arm.hand.x, arm.hand.y].map(Math.round), aim: [p.aim.x, p.aim.y].map((v) => +v.toFixed(1)) };
        const mag = Math.hypot(p.aim.x, p.aim.y);
        const angle = Math.atan2(p.aim.y, p.aim.x);
        if (p.dead || arm.grip || arm.slipCd > 0 || p.itemOn === 'freeze' || mag < 0.6) return void (b.t = 0);
        // 队友正抓着这条胳膊：被人拉着，不算卡
        if (sim.armHeld?.(arm)) return void (b.t = 0);
        const from = { x: p.body.x + arm.side * 14, y: p.body.y - 8 };
        const lead = p.grab[k] ? sim.leads[i]?.[k] : null;
        const want = { x: from.x + (lead ? lead.dx : p.aim.x) * REACH, y: from.y + (lead ? lead.dy : p.aim.y) * REACH };
        const far = Math.hypot(arm.hand.x - want.x, arm.hand.y - want.y);
        if (far < 62) return void (b.t = 0);
        const c = clip(sim, from, want);
        if (far < Math.hypot(c.x - want.x, c.y - want.y) + 38) return void (b.t = 0);
        // 摇杆刚转了向：手要一点时间过去
        if (b.t > 0 && Math.abs(Math.atan2(Math.sin(angle - b.a), Math.cos(angle - b.a))) > 0.6) b.t = 0;
        if (b.t === 0) b.a = angle;
        b.t += dt * 3;
        if (b.t > 0.6) total += dt * 3;
        if (b.t > worst.t) worst = { t: b.t, at: sim.time, p: i, hand: k ? '右' : '左', body: [p.body.x, p.body.y].map(Math.round), h: [arm.hand.x, arm.hand.y].map(Math.round), want: [want.x, want.y].map(Math.round) };
      }),
    );
  }
  sim.destroy();
  return { id: level.id, players, seed, worst, total, boom, through, throughAll };
}

if (!isMainThread) {
  const physics = await import(workerData.bundle);
  await physics.initPhysics?.();
  parentPort.on('message', async (job) => {
    try {
      const frames = job.replay ? JSON.parse(await readFile(job.replay, 'utf8')).frames : undefined;
      parentPort.postMessage(await scan(physics, job.level, job.players, job.seconds, job.seed, frames));
    } catch (e) {
      parentPort.postMessage({ id: job.level.id, players: job.players, error: String(e) });
    }
  });
} else {
  const args = process.argv.slice(2);
  const option = (name, or) => {
    const i = args.indexOf(name);
    return i < 0 ? or : args[i + 1];
  };
  const ids = option('--ids')?.split(',');
  const climbs = args.includes('--climbs');
  const seconds = Number(option('--seconds', climbs ? 60 : 40));
  const seeds = Number(option('--seeds', climbs ? 3 : 2));
  const max = Number(option('--max', 0.6));
  const temporary = await mkdtemp(join(tmpdir(), 'hang-on-hand-'));
  try {
    const bundle = join(temporary, 'physics.mjs');
    await build({ stdin: { contents: "export {createSim} from './src/physics/world'; export {arenaLevels,goldArenas} from './src/physics/arenas'; export {supportedCounts} from './src/physics/stuck-scan';", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', outfile: bundle, logLevel: 'silent' });
    const url = pathToFileURL(bundle).href;
    const check = await import(url);
    const levels = [];
    const dirs = new Map();
    for (const sub of ['', 'multi', 'team', 'fest']) {
      const dir = join(root, 'levels', sub);
      for (const file of (await readdir(dir)).filter((f) => f.endsWith('.json')).sort()) {
        const level = JSON.parse(await readFile(join(dir, file), 'utf8'));
        levels.push(level);
        dirs.set(level, dir);
      }
    }
    levels.push(...check.arenaLevels(), ...check.goldArenas());
    const jobs = [];
    for (const level of levels.filter((l) => !ids || ids.includes(l.id))) {
      if (climbs) {
        for (const replay of [level.replay, level.soloReplay, ...(level.replays ?? [])].filter((r) => typeof r === 'string')) {
          const file = [join(dirs.get(level) ?? '', replay), join(root, 'levels', replay)].find((f) => existsSync(f));
          if (!file) continue;
          const players = JSON.parse(await readFile(file, 'utf8')).players ?? 1;
          for (let seed = 1; seed <= seeds; seed++) jobs.push({ level, players, seconds, seed, replay: file });
        }
        continue;
      }
      const counts = check.supportedCounts(level);
      for (const players of [...new Set([counts[0], Math.min(counts.at(-1), Math.max(counts[0], 2))])]) for (let seed = 1; seed <= seeds; seed++) jobs.push({ level, players, seconds, seed });
    }
    const done = [];
    await Promise.all(
      Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () =>
        new Promise((ok, fail) => {
          const w = new Worker(new URL(import.meta.url), { workerData: { bundle: url } });
          const next = () => {
            const job = jobs.shift();
            if (job) w.postMessage(job);
            else void w.terminate().then(ok);
          };
          w.on('message', (r) => (done.push(r), next()));
          w.on('error', fail);
          next();
        }),
      ),
    );
    const failed = done.filter((r) => r.error);
    const over = done.filter((r) => !r.error && r.worst.t > max).sort((a, b) => b.worst.t - a.worst.t);
    for (const r of failed) console.log(`${r.id} ${r.players} 人：跑不起来 ${r.error}`);
    for (const r of over.slice(0, 40)) console.log(`${r.id} ${r.players} 人 第 ${r.seed} 遍：最久 ${r.worst.t.toFixed(2)} 秒（第 ${r.worst.at.toFixed(1)} 秒，${r.worst.p + 1} 号${r.worst.hand}手 ${r.worst.h}，身子 ${r.worst.body}，要去 ${r.worst.want}），一共 ${r.total.toFixed(1)} 秒`);
    const ok = done.filter((r) => !r.error);
    const all = ok.reduce((n, r) => n + r.total, 0);
    const cut = ok.filter((r) => r.through.t > 0.3).sort((a, b) => b.through.t - a.through.t);
    for (const r of cut.slice(0, 20)) console.log(`${r.id} ${r.players} 人 第 ${r.seed} 遍：胳膊穿着东西 ${r.through.t.toFixed(2)} 秒（第 ${r.through.at.toFixed(1)} 秒，${r.through.p + 1} 号${r.through.hand}手 ${r.through.h}，身子 ${r.through.body}，摇杆 ${r.through.aim}），一共 ${r.throughAll.toFixed(1)} 秒`);
    const flung = ok.filter((r) => r.boom).sort((a, b) => b.boom.v - a.boom.v);
    for (const r of flung.slice(0, 20)) console.log(`${r.id} ${r.players} 人 第 ${r.seed} 遍：${r.boom.p + 1} 号被弹飞，第 ${r.boom.at.toFixed(2)} 秒，${r.boom.v.toFixed(0)} px/s，在 ${r.boom.body}`);
    console.log(`${ok.length} 次，${climbs ? '照回放的按法，最多' : '每次'} ${seconds} 秒；卡过 ${max} 秒以上的 ${over.length} 次；一共卡了 ${all.toFixed(0)} 秒；最久 ${Math.max(0, ...ok.map((r) => r.worst.t)).toFixed(2)} 秒；被弹飞 ${flung.length} 次；胳膊穿着东西 0.3 秒以上的 ${cut.length} 次，一共 ${ok.reduce((n, r) => n + r.throughAll, 0).toFixed(0)} 秒，最久 ${Math.max(0, ...ok.map((r) => r.through.t)).toFixed(2)} 秒`);
    process.exitCode = over.length || failed.length ? 1 : 0;
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}
