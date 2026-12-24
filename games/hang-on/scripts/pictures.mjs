#!/usr/bin/env node
/**
 * 对外的图（3.0），全是游戏自己的画面，画面换了样子就重跑：
 *   share          发链接时聊天软件里的大图（1200×630）→ public/share.jpg，主站游戏页也用一份 → site/public/og/hang-on.jpg
 *   chase          「来追我」的链接发到聊天里的大图（1200×630）→ public/chase.jpg
 *   climb grab top 主站「看图就会」的三张（1080×454）→ site/public/art/v1/how/hangon-*.webp
 *   icon           主屏幕和标签页上的图标 → public/icon.svg、icon-*.png（icon-mask 是安卓裁成圆的那张）
 *
 *   node scripts/pictures.mjs              # 全部
 *   node scripts/pictures.mjs share icon   # 只要这几样
 *   LOOK=/tmp/x node scripts/pictures.mjs  # 只是自己看看：存到那里，不动仓库里的
 *
 * 人摆什么样子：照验收用的回放走到那一帧（at），表情可以指定。要 Playwright 的 Chromium（PLAYWRIGHT=模块路径 也行）和 Python 的 Pillow。
 * （主站的图在访客手机上存一年：改已经上线的 how/ 图要换名字，见 docs/ART.md。）
 */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = resolve(root, '../../site/public');
const LOOK = process.env.LOOK;
const want = process.argv.slice(2);
const wanted = (n) => !want.length || want.includes(n);

/** 四个主角，哪张图里都是他们。 */
const CAST = [
  { hat: 'crown', glasses: 'shades', arms: 'matcha' },
  { hat: 'ears', arms: 'chili' },
  { hat: 'chef', face: 'mustache', arms: 'rose' },
  { hat: 'beanie', arms: 'taro' },
];
const SHOTS = {
  // 一串人挂在狮门桥边上：最上面那个抓着全队在喊，最下面那个在笑
  share: { replay: 'multi/replays/van-205', at: 295, w: 1200, h: 630, z: 2, dx: -90, dy: -40, faces: ['win', 'idle', 'grab', 'scream'], over: 'logo' },
  // 来追我：自己荡在后面，朋友的影子已经在前头了（lead：影子早跑几帧）
  chase: { replay: 'replays/van-07.p1', at: 570, lead: 60, w: 1200, h: 630, z: 1.8, dx: -44, dy: -14, faces: ['grab'], over: 'chase' },
  climb: { replay: 'multi/replays/table-201.p4', at: 1290, w: 1080, h: 454, z: 1.5, dx: 10, dy: -34, faces: ['grab', 'grab', 'grab', 'idle'] },
  grab: { replay: 'replays/kitchen-30.p1', at: 396, w: 1080, h: 454, z: 2.2, dx: 0, dy: 12, over: 'gloves' },
  // 到顶：借雪山的样子搭一小块台子，四个人站在旗子边上，赢了以后第 k 帧
  top: {
    win: 'snow-31',
    level: { w: 2600, h: 900, spawn: { x: 700, y: 470 }, goal: { x: 700, y: 300, w: 760, h: 220 }, rects: [{ kind: 'ground', material: 'snow', x: 200, y: 520, w: 1010, h: 380 }], lifts: [], envelopes: [], checkpoints: [] },
    at: [742, 836, 930, 1024],
    k: 34,
    w: 1080,
    h: 454,
    z: 1.75,
    x: 950,
    y: 424,
  },
};

const read = (p) => JSON.parse(readFileSync(join(root, 'levels', p), 'utf8'));
const paints = readdirSync(join(root, 'art/tex')).map((f) => f.replace('.webp', ''));
const source = `
import './src/ui/ui.css';
import './src/ui/home.css';
import { createSim } from './src/physics/world';
import { PLAYER_COLORS } from './src/physics/config';
import { Stage } from './src/render/stage';
import { DEFAULT_LOOK } from './src/look';
import { PAINTS } from './src/render/paints';
import { mountLogo } from './src/ui/logo';
import { glove, gloveBody } from './src/ui/glyphs';
for (const n of ${JSON.stringify(paints)}) PAINTS[n] = '/art/tex/' + n + '.webp';
const plates = Object.fromEntries(['table', 'van', 'kitchen', 'snow', 'house', 'space', 'xmas'].map((w) => [w, '/art/' + w + '-far.webp']));
const stage = await Stage.create(document.querySelector('canvas'), { plates, compact: false, fest: null });
const over = document.getElementById('over');
const frame = () => new Promise(requestAnimationFrame);
window.gloves = [gloveBody('l', true), gloveBody('r', true)];
const cast = (sim, looks) => { sim.players.forEach((p, i) => (p.color = PLAYER_COLORS[i % PLAYER_COLORS.length])); stage.reset(); stage.syncPlayers(sim); sim.players.forEach((p, i) => stage.setPlayerStyle(i, { name: '', color: p.color, look: { ...DEFAULT_LOOK, ...(looks[i] ?? {}) } })); };
window.shoot = async (o, level, replay, looks) => {
  over.className = o.over ?? '';
  over.replaceChildren();
  if (o.over === 'logo') { const small = document.createElement('b'); small.textContent = 'changle.ca'; over.append(mountLogo().el, small); }
  if (o.over === 'gloves') for (const [s, on] of [['l', false], ['r', true]]) { const d = document.createElement('i'); d.className = s + (on ? ' on' : ''); d.append(glove(s, on)); over.append(d); }
  if (o.over === 'chase') for (const [tag, text] of [['h1', '来追我！'], ['small', 'Catch me!'], ['b', '抓紧了 Hang On · changle.ca']]) { const e = document.createElement(tag); e.textContent = text; over.append(e); }
  stage.ghost = null;
  let sim, view, x, y;
  if (o.win) {
    sim = await createSim({ ...level, ...o.level }, looks.length, { mode: 'climb' });
    stage.setLevel(sim.level); await stage.painted; await stage.dressed; cast(sim, looks);
    o.at.forEach((px, i) => sim.teleport(i, px, o.level.goal.y + o.level.goal.h - 60));
    view = sim; x = o.x; y = o.y;
  } else {
    sim = await createSim(level, replay.players, { mode: 'climb', ...(level.stamina ? { stamina: 'medium' } : {}) });
    // 风丝、抓着的白圈、力气圈都是给玩的人看的，图上不要
    const clean = { ...sim.level, winds: [] };
    stage.setLevel(clean); await stage.painted; await stage.dressed; cast(sim, looks);
    const arm = (a) => new Proxy(a, { get: (q, f) => (f === 'grip' && q.grip ? { ...q.grip, t: NaN, max: undefined } : Reflect.get(q, f)) });
    view = new Proxy(sim, { get: (w, f) => (f === 'level' ? clean : f === 'leads' ? undefined : f === 'players' ? w.players.map((p, i) => new Proxy(p, { get: (q, h) => (h === 'stamina' ? 1 : h === 'face' ? (o.faces?.[i] ?? q.face) : h === 'arms' ? q.arms.map(arm) : Reflect.get(q, h)) })) : Reflect.get(w, f)) });
    for (let k = 0; k <= o.at; k++) { for (let i = 0; i < replay.players; i++) sim.setInput(i, replay.frames[k]?.[i] ?? { ax: 0, ay: 0, gl: false, gr: false }); sim.step(replay.dt ?? 1 / 60); }
    if (o.lead) {
      // 影子：同一份回放，再往前跑几帧
      const past = await createSim(level, replay.players, { mode: 'climb', ...(level.stamina ? { stamina: 'medium' } : {}) });
      for (let k = 0; k <= o.at + o.lead; k++) { past.setInput(0, replay.frames[k]?.[0] ?? { ax: 0, ay: 0, gl: false, gr: false }); past.step(replay.dt ?? 1 / 60); }
      const p = past.players[0];
      stage.ghost = { p: { ...p, body: { ...p.body }, arms: p.arms.map((a) => ({ side: a.side, hand: { ...a.hand }, pts: a.pts.map((q) => ({ ...q })), grip: a.grip ? { t: NaN } : null })), face: 'win', stamina: 1, deadT: 9 }, name: '', look: { ...DEFAULT_LOOK, ...looks[1] }, rival: true };
    }
    const ps = sim.players.filter((p) => !p.dead);
    x = ps.reduce((s, p) => s + p.body.x, 0) / ps.length + o.dx; y = ps.reduce((s, p) => s + p.body.y, 0) / ps.length + o.dy;
  }
  const cam = () => Object.assign(stage.cam, { z: o.z, x, y, trauma: 0 });
  // 远景要半秒显出来
  for (let k = 0; k < 45; k++) { cam(); stage.draw(view, 1 / 30); await frame(); }
  if (o.win) for (let k = 0; k < o.k; k++) { sim.step(1 / 60); stage.handleEvents(sim, sim.events); cam(); stage.draw(sim, 1 / 60); }
  await document.fonts.ready; await frame(); await frame();
  // 等字体的时候画布可能被清掉：最后再画一次
  cam(); stage.draw(view, 0);
  const won = sim.won; sim.destroy();
  return won;
};
window.ready = true;
`;
const CSS = `
*{box-sizing:border-box}body{margin:0;background:#000;overflow:hidden}canvas{width:100vw;height:100vh;display:block}
canvas:has(+.logo){filter:brightness(1.12) saturate(1.14)}
#over{position:fixed;inset:0;pointer-events:none}
#over.logo{background:linear-gradient(115deg,rgba(24,14,38,.42),rgba(24,14,38,.06) 42%,transparent 58%)}
#over.logo .brand{position:absolute;left:58px;top:62px;padding:0}#over.logo .brand h1{font-size:172px}#over.logo .brand small{font-size:56px;margin:26px 0 0 14px;-webkit-text-stroke:13px var(--line)}
#over.logo b{position:absolute;left:74px;bottom:46px;font:800 34px/1 var(--fd);color:var(--paper);-webkit-text-stroke:9px var(--line);paint-order:stroke fill;letter-spacing:.02em}
#over.chase{background:linear-gradient(105deg,rgba(24,14,38,.6),rgba(24,14,38,.16) 46%,transparent 62%)}
#over.chase h1{position:absolute;left:52px;top:118px;margin:0;font:800 158px/1.05 var(--fd);color:var(--paper);-webkit-text-stroke:36px var(--line);paint-order:stroke fill;transform:rotate(-4deg);transform-origin:0 50%}
#over.chase small{position:absolute;left:66px;top:310px;font:800 80px/1 var(--fd);color:var(--sun);-webkit-text-stroke:20px var(--line);paint-order:stroke fill;transform:rotate(-4deg);transform-origin:0 50%}
#over.chase b{position:absolute;left:66px;bottom:46px;font:800 34px/1 var(--fd);color:var(--paper);-webkit-text-stroke:9px var(--line);paint-order:stroke fill}
#over.gloves i{position:absolute;bottom:26px;width:132px;height:132px;border-radius:50%;display:grid;place-items:center;background:#fff6e6;border:9px solid #63b3ed;box-shadow:0 0 0 7px #2a1f3a,0 12px 0 4px rgba(42,31,58,.55)}
#over.gloves i.l{left:40px}#over.gloves i.r{right:40px;border-color:#f6ad55}
#over.gloves i.on{transform:translateY(9px) scale(.94);background:#ffd9a0;box-shadow:0 0 0 7px #2a1f3a,0 0 0 20px rgba(255,190,90,.55),0 0 46px 26px rgba(255,190,90,.45)}
#over.gloves .gly{width:86px;height:86px}
`;
const INK = '#2a1f3a';
/** 图标：糯米团两只手吊在一根筷子上，咧着嘴笑。只有这一张是照着画的，主屏幕上 60 像素也看得清。keep：安卓的圆形遮罩要让开四边。 */
const icon = ([l, r], keep) => {
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const at = (b) => `${256 + Math.cos(b) * 700} ${230 + Math.sin(b) * 700}`;
    return `<path d="M256 230 L${at(a - 0.12)} L${at(a + 0.12)}Z" fill="#fff" opacity=".22"/>`;
  }).join('');
  const who = `<g fill="none" stroke-linecap="round" stroke="${INK}" stroke-width="66"><path d="M106 200C104 262 128 292 170 312"/><path d="M408 178C414 252 390 288 344 312"/></g>
<g fill="none" stroke-linecap="round" stroke="#f6e7c8" stroke-width="40"><path d="M106 200C104 262 128 292 170 312"/><path d="M408 178C414 252 390 288 344 312"/></g>
<circle cx="256" cy="376" r="166" fill="url(#ball)" stroke="${INK}" stroke-width="17"/>
<path d="M136 422c25 66 93 104 161 93 57-10 100-48 115-100-14 34-59 75-123 80-64 3-123-23-153-73z" fill="#a83a63" opacity=".32"/>
<ellipse cx="188" cy="256" rx="43" ry="20" transform="rotate(-24 188 256)" fill="#fff" opacity=".78"/>
<ellipse cx="140" cy="394" rx="27" ry="18" fill="#ff5f7f" opacity=".55"/><ellipse cx="372" cy="394" rx="27" ry="18" fill="#ff5f7f" opacity=".55"/>
<ellipse cx="196" cy="336" rx="37" ry="46" fill="#fff" stroke="${INK}" stroke-width="10"/><ellipse cx="316" cy="336" rx="37" ry="46" fill="#fff" stroke="${INK}" stroke-width="10"/>
<circle cx="203" cy="323" r="21" fill="${INK}"/><circle cx="309" cy="323" r="21" fill="${INK}"/><circle cx="195" cy="314" r="7.5" fill="#fff"/><circle cx="301" cy="314" r="7.5" fill="#fff"/>
<path d="M197 405c16 9 102 9 118 0 2 39-23 64-59 64s-61-25-59-64z" fill="#7c1f3c" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
<path d="M206 413c22 7 78 7 100 0l-3 14c-23 5-71 5-94 0z" fill="#fff"/><path d="M222 453c11-16 57-16 68 0-9 8-20 11-34 11s-25-3-34-11z" fill="#ff7d8e"/>
<g transform="translate(106 128) rotate(-7) scale(2.95) translate(-32 -36)">${l}</g><g transform="translate(408 104) rotate(3) scale(2.95) translate(-32 -36)">${r}</g>`;
  const s = keep ? 0.78 : 1;
  const fit = `translate(${256 - 256 * s} ${(keep ? 262 : 256) - 256 * s}) scale(${s})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs>
<radialGradient id="bg" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#fff0a8"/><stop offset=".45" stop-color="#ffd23f"/><stop offset="1" stop-color="#ff9d2e"/></radialGradient>
<radialGradient id="ball" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#ffd3de"/><stop offset=".38" stop-color="#f897b1"/><stop offset=".78" stop-color="#ec7596"/><stop offset="1" stop-color="#c94f77"/></radialGradient>
<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2ab"/><stop offset=".3" stop-color="#efbd74"/><stop offset="1" stop-color="#b97a35"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#bg)"/>${rays}<g transform="${fit}"><g transform="rotate(-5 256 112)"><rect x="-140" y="86" width="792" height="50" fill="url(#wood)" stroke="${INK}" stroke-width="14"/><path d="M-140 100H652" stroke="#fff3d2" stroke-width="7" opacity=".75"/></g>${who}</g></svg>`;
};

const bundle = await build({ stdin: { contents: source, resolveDir: root, loader: 'js' }, bundle: true, platform: 'browser', format: 'esm', target: 'es2022', write: false, outdir: '/out', logLevel: 'error', loader: { '.css': 'css', '.woff2': 'dataurl' } });
const file = (ext) => bundle.outputFiles.find((f) => f.path.endsWith(ext))?.text ?? '';
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  const send = (type, body) => res.setHeader('content-type', type).end(body);
  if (path === '/') return send('text/html; charset=utf-8', '<!doctype html><html lang="zh"><link rel="stylesheet" href="/app.css"><canvas></canvas><div id="over"></div><script type="module" src="/app.js"></script>');
  if (path === '/app.js') return send('text/javascript', file('.js'));
  if (path === '/app.css') return send('text/css', file('.css') + CSS);
  if (/^\/art\/(tex\/)?[a-z-]+\.webp$/.test(path)) return send('image/webp', readFileSync(join(root, path)));
  res.writeHead(404).end();
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const pw = await import(process.env.PLAYWRIGHT ?? 'playwright');
const { chromium } = pw.default ?? pw;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, locale: 'zh-CN' });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.ready, null, { timeout: 60000 });

const tmp = mkdtempSync(join(tmpdir(), 'pictures-'));
if (LOOK) mkdirSync(LOOK, { recursive: true });
/** 缩到要的大小，存成要的格式（聊天软件嫌大，分享图不能过 300 KB）。 */
const save = (png, out, w, h) =>
  execFileSync('python3', [
    '-c',
    `import sys
from PIL import Image
src, out, w, h = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
im = Image.open(src).convert('RGB').resize((w, h), Image.LANCZOS)
if out.endswith('.jpg'): im.save(out, quality=86, optimize=True, progressive=True)
elif out.endswith('.webp'): im.save(out, 'WEBP', quality=90, method=6)
else: im.save(out, optimize=True)`,
    png,
    LOOK ? join(LOOK, out.split('/').slice(-2).join('-')) : out,
    String(w),
    String(h),
  ]);

for (const [name, o] of Object.entries(SHOTS)) {
  if (!wanted(name)) continue;
  await page.setViewportSize({ width: o.w, height: o.h });
  await page.waitForTimeout(250);
  const id = o.win ?? o.replay.split('/').pop().replace(/\.p\d$/, '');
  const level = read(`${o.replay ? o.replay.replace(/replays\/.*/, '') : ''}${id}.json`);
  await page.evaluate(([s, l, r, c]) => window.shoot(s, l, r, c), [o, level, o.replay ? read(`${o.replay}.json`) : null, CAST]);
  const png = join(tmp, `${name}.png`);
  await page.screenshot({ path: png });
  if (name === 'share') {
    save(png, join(root, 'public/share.jpg'), o.w, o.h);
    save(png, join(site, 'og/hang-on.jpg'), o.w, o.h);
  } else if (name === 'chase') save(png, join(root, 'public/chase.jpg'), o.w, o.h);
  else save(png, join(site, `art/v1/how/hangon-${name}.webp`), o.w, o.h);
  console.log(name);
}
if (wanted('icon')) {
  const gloves = await page.evaluate(() => window.gloves);
  await page.setViewportSize({ width: 512, height: 512 });
  writeFileSync(LOOK ? join(LOOK, 'icon.svg') : join(root, 'public/icon.svg'), `${icon(gloves, false).replace(' width="512" height="512">', '>')}\n`);
  for (const keep of [false, true]) {
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${icon(gloves, keep)}`);
    const png = join(tmp, `icon-${keep}.png`);
    await page.screenshot({ path: png });
    if (keep) save(png, join(root, 'public/icon-mask-512.png'), 512, 512);
    else for (const n of [180, 192, 512]) save(png, join(root, `public/icon-${n}.png`), n, n);
  }
  console.log('icon');
}
await browser.close();
server.close();
