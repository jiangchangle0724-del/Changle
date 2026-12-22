#!/usr/bin/env node
/**
 * 关卡小图（3.0）：关卡地图和大厅的关卡卡片上，每一关一张真的画面。
 * 照验收用的回放跑一遍，挑一个有人挂在半空的时候拍一张，存成 art/shots/<关>.webp（512×288）。
 *
 *   node scripts/level-shots.mjs              # 全部
 *   node scripts/level-shots.mjs table-02 …   # 只拍这几关（改了关、加了关以后）
 *   LOOK=/tmp/x node scripts/level-shots.mjs … # 只是自己看看：存 1024×576 的 PNG 到那里，不动 art/shots/
 *
 * 要 Playwright 的 Chromium（PLAYWRIGHT=模块路径 也行）和 cwebp 或 Python 的 Pillow（转 WebP）。
 */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'art/shots');
mkdirSync(out, { recursive: true });
const dirs = ['', 'multi', 'team', 'fest'];
const levels = new Map();
for (const d of dirs) for (const f of readdirSync(join(root, 'levels', d))) if (f.endsWith('.json')) levels.set(f.slice(0, -5), { level: JSON.parse(readFileSync(join(root, 'levels', d, f), 'utf8')), dir: join(root, 'levels', d) });
/** 几个人的回放：先要关卡本来的那一份，没有就找按人数录的。 */
function replayOf(id, dir) {
  for (const name of [`${id}.json`, ...[3, 4, 2, 5, 1].map((n) => `${id}.p${n}.json`)]) {
    try {
      return JSON.parse(readFileSync(join(dir, 'replays', name), 'utf8'));
    } catch {
      // 下一个
    }
  }
  return null;
}

const paints = readdirSync(join(root, 'art/tex')).map((f) => f.replace('.webp', ''));
const source = `
import { createSim } from './src/physics/world';
import { arenaLevels, goldArenas } from './src/physics/arenas';
import { showcaseLevel } from './src/physics/level';
import { PLAYER_COLORS } from './src/physics/config';
import { Stage } from './src/render/stage';
import { randomLook } from './src/look';
import { fogState } from './src/physics/mechanics-b';
import { lightAt } from './src/physics/motion';
import { PAINTS } from './src/render/paints';
for (const n of ${JSON.stringify(paints)}) PAINTS[n] = '/art/tex/' + n + '.webp';
const W = 512, H = 288;
const rand = (s) => { let t = [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7); return () => { t = (t + 0x6d2b79f5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
const art = (w) => '/art/' + w + '-far.webp';
const plates = Object.fromEntries(['table', 'van', 'kitchen', 'snow', 'house', 'space', 'xmas'].map((w) => [w, art(w)]));
const stage = await Stage.create(document.querySelector('canvas'), { plates, compact: false, fest: null });
window.builtIn = Object.fromEntries([...arenaLevels(), ...goldArenas(), showcaseLevel()].map((l) => [l.id, l]));
const inputs = (f, n) => Array.from({ length: n }, (_, i) => f[i] ?? { ax: 0, ay: 0, gl: false, gr: false });
window.shoot = async (id, level, replay) => {
  const n = replay?.players ?? (level.arena ? 4 : 2);
  const rules = level.arena ? { mode: id.startsWith('gold') ? 'gold' : 'last' } : { mode: 'climb', ...(level.stamina ? { stamina: 'medium' } : {}) };
  const setup = async () => { const sim = await createSim(level, n, rules); sim.players.forEach((p, i) => (p.color = PLAYER_COLORS[i % PLAYER_COLORS.length])); return sim; };
  const step = (sim, k) => { if (replay) inputs(replay.frames[k] ?? [], n).forEach((x, i) => sim.setInput(i, x)); sim.step(replay?.dt ?? 1 / 60); };
  // 先跑一遍挑时候：有人抓着、脚不沾地，越靠近一关的三四成越好；掉着、死了的不要
  let best = 90, top = -Infinity;
  const last = replay ? Math.floor(replay.frames.length * 0.85) : 150;
  if (replay) {
    const sim = await setup();
    for (let k = 0; k < last; k++) {
      step(sim, k);
      if (k < 60) continue;
      const up = sim.players.filter((p) => !p.dead && !p.ground && p.arms.some((a) => a.grip)).length;
      // 掉着的、快掉进水里的、大雾里的、黑屋子里没照到人的都不要
      const bad = sim.players.filter((p) => p.dead || (!p.ground && p.body.vy > 300) || p.body.y > (sim.tideY ?? sim.level.deathY) - 150).length;
      if (level.fog && fogState(level.fog, sim.time).alpha > 0) continue;
      if (level.lights?.length && !level.lights.some((l) => { const q = lightAt(l, sim.time); return sim.players.some((p) => Math.hypot(p.body.x - q.x, p.body.y - q.y) < l.r * 0.7); })) continue;
      const xs = sim.players.map((p) => p.body.x), ys = sim.players.map((p) => p.body.y);
      const spread = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      const score = up * 3 - bad * 4 - Math.abs(k / replay.frames.length - 0.36) * 5 - Math.max(0, spread - 420) / 160;
      if (score > top) { top = score; best = k; }
    }
    sim.destroy();
  }
  const sim = await setup();
  stage.setLevel(sim.level);
  await stage.painted;
  // 全黑、只有一束光的关：小图上什么都看不见，黑的淡一点
  if (level.lights?.length && stage.dark) stage.dark.view.alpha = 0.7;
  stage.reset();
  stage.syncPlayers(sim);
  const r = rand(id);
  sim.players.forEach((p, i) => stage.setPlayerStyle(i, { name: '', color: p.color, look: randomLook(r) }));
  for (let k = 0; k <= best; k++) { step(sim, k); if (k > best - 45) stage.draw(sim, 1 / 60); }
  // 镜头：看得见在抓的人和他前面的路，比玩的时候近一点
  const live = sim.players.filter((p) => !p.dead);
  const busy = live.filter((p) => p.arms.some((a) => a.grip));
  const ps = busy.length ? busy : live.length ? live : sim.players;
  const cx = ps.reduce((s, p) => s + p.body.x, 0) / ps.length, cy = ps.reduce((s, p) => s + p.body.y, 0) / ps.length;
  const z = level.arena ? Math.min(W / level.w, H / level.h) : 0.62;
  Object.assign(stage.cam, { z, x: level.arena ? level.w / 2 : cx + 60, y: level.arena ? level.h / 2 : cy - 30, trauma: 0 });
  // 远景要半秒显出来
  for (let k = 0; k < 45; k++) { stage.draw(sim, 1 / 30); await new Promise(requestAnimationFrame); }
  sim.destroy();
  return best;
};
window.ready = true;
`;
const bundle = await build({ stdin: { contents: source, resolveDir: root, loader: 'js' }, bundle: true, platform: 'browser', format: 'esm', target: 'es2022', write: false, logLevel: 'error', loader: { '.css': 'empty', '.woff2': 'empty' } });
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/') {
    res.setHeader('content-type', 'text/html');
    res.end('<!doctype html><style>body{margin:0;background:#000}canvas{width:512px;height:288px;display:block}</style><canvas></canvas><script type="module" src="/app.js"></script>');
  } else if (path === '/app.js') {
    res.setHeader('content-type', 'text/javascript');
    res.end(bundle.outputFiles[0].contents);
  } else if (/^\/art\/(tex\/)?[a-z-]+\.webp$/.test(path)) {
    try {
      res.setHeader('content-type', 'image/webp');
      res.end(readFileSync(join(root, path)));
    } catch {
      res.writeHead(404).end();
    }
  } else res.writeHead(404).end();
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const pw = await import(process.env.PLAYWRIGHT ?? 'playwright');
const { chromium } = pw.default ?? pw;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 512, height: 288 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
const own = await page.evaluate(() => window.builtIn);
for (const [id, level] of Object.entries(own)) levels.set(id, { level, dir: join(root, 'levels') });
const want = process.argv.slice(2);
let n = 0;
for (const [id, { level, dir }] of [...levels].sort()) {
  if (want.length && !want.includes(id)) continue;
  const at = await page.evaluate(([i, l, r]) => window.shoot(i, l, r), [id, level, replayOf(id, dir)]);
  const png = join(tmpdir(), `shot-${id}.png`);
  await page.screenshot({ path: process.env.LOOK ? join(process.env.LOOK, `${id}.png`) : png });
  if (process.env.LOOK) continue;
  const webp = join(out, `${id}.webp`);
  execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").resize((512,288),Image.LANCZOS).save(sys.argv[2],"WEBP",quality=80,method=6)', png, webp]);
  rmSync(png);
  console.log(`${id}: 第 ${at} 帧`);
  n++;
}
console.log(`${n} 张 → art/shots/`);
await browser.close();
server.close();
