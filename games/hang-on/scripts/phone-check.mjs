#!/usr/bin/env node
// 手机局检查：一部手机开房自己也玩，两部手机扫码进来，每部手机都看得到画面、按得动，倒数、结算、再来一次都跟着走；
// 一部走直连、一部走绕路，快照的频率对；电视局的手柄不下载画面。最后在手机上自己搭一关、试玩、分享。
// npm run dev（或 wrangler dev）开着，然后 npm run phone-check。截图放在系统临时目录。
// 第一部手机真画画面，第二部不画；房主默认不画（CI 的机器没显卡，三部都画就慢得像卡死），RENDER=1 房主也画（看截图用）。
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8787';
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(BASE).hostname), 'Use the local npm run dev server.');
const RENDER = process.env.RENDER === '1';
const pw = await import(process.env.PLAYWRIGHT ?? 'playwright');
const { chromium } = pw.default ?? pw;
const out = await mkdtemp(join(tmpdir(), 'hang-on-phone-'));
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
const contexts = [];
const failures = [];
const errors = [];
let shot = 0;
let host;
// 手机的样子：横着的 844 × 390。像素密度默认 1：CI 的机器没显卡，画得太细手机 1 一秒只画两三帧，输入也跟着慢（看截图时 RENDER=1 用 2）
const PHONE = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: RENDER ? 2 : 1, locale: 'zh-CN' };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures.push(name);
  return ok;
}
async function screenshot(page, name) {
  await page.screenshot({ path: join(out, `${String(++shot).padStart(2, '0')}-${name}.png`) });
}
async function until(fn, timeout = 5000) {
  const at = performance.now();
  do {
    if (await fn()) return performance.now() - at;
    await sleep(50);
  } while (performance.now() - at < timeout);
  return -1;
}
async function phase(want, timeout = 8000) {
  return until(() => host.evaluate((want) => hangOn.phase === want, want), timeout);
}
/**
 * 像 iPhone 那样转屏：`resize` 先来，那一刻的 innerWidth 还是旧的，过一会儿才变，之后不再有 `resize`
 * （12-21 Steve 的截图：横过来以后画面停在竖屏那么宽，右半边空着）。
 */
const lateWidth = () => {
  const { get } = Object.getOwnPropertyDescriptor(window, 'innerWidth');
  let real = get.call(window);
  let old = real;
  let until = 0;
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    get() {
      if (performance.now() < until) return old;
      return (real = get.call(window));
    },
  });
  window.addEventListener('resize', () => {
    old = real;
    until = performance.now() + 250;
  }, true);
};
async function context(options, name, init) {
  const ctx = await browser.newContext(options);
  contexts.push(ctx);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const requests = [];
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('request', (r) => requests.push(r.url()));
  return { ctx, page, requests };
}
const shown = (page, sel) => page.locator(sel).isVisible();
/** 大厅出来了、房间也连上了、几块东西停稳了：返回房间码。 */
async function ready(page) {
  await page.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot'), null, { timeout: 30000 });
  await sleep(700);
  return page.evaluate(() => hangOn.link.code);
}
/** 关上最上面那张纸。 */
const shut = (page) => page.locator('.sheet > header > .disc').last().tap();
/** 这些键看得见、点得到：在屏幕里，正中间没被别的盖住。 */
const reach = (page, ids) =>
  page.evaluate((ids) => ids.map((id) => {
    const r = document.getElementById(id).getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return `${id}:${Math.round(r.top)}-${Math.round(r.bottom)}/${innerHeight}:${r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && hit?.closest('button')?.id === id ? 'ok' : 'no'}`;
  }), ids);
const allOk = (list) => list.every((x) => x.endsWith(':ok'));

console.log(`Screenshots: ${out}`);
try {
  // ---------- 房主：手机上打开主机页，自动是手机局 ----------
  const h = await context(PHONE, 'host');
  host = h.page;
  await host.goto(`${BASE}/hang-on/?lang=zh&level=table-01${RENDER ? '' : '&render=0'}`);
  const code = await ready(host);
  assert(check('手机上打开主机页自动是手机局', await host.evaluate(() => hangOn.phoneMode && document.body.classList.contains('phone')), code));
  check('大厅是手机的样子：没有常驻的二维码，没有键盘加入', (await shown(host, '#home.host')) && !(await shown(host, '#qr')) && (await host.locator('#kbBtn').count()) === 0);
  const lobbyKeys = await reach(host, ['startBtn', 'levelCard', 'meBtn', 'inviteBtn', 'settingsBtn']);
  check('大厅的几个键看得见、点得到', allOk(lobbyKeys), lobbyKeys.join(' '));
  const mine = await host.evaluate(() => hangOn.home().people.find((p) => p.me)?.name);
  check('大厅里有房主自己', mine === '房主', mine);
  check('房主是 0 号颜色（草莓粉）', (await host.evaluate(() => hangOn.sim.players[0]?.color)) === '#F28CA6');
  await screenshot(host, 'host-lobby');
  await host.locator('#inviteBtn').tap();
  check('邀请那张纸：房间码对得上，二维码在', (await host.locator('#inviteCode').textContent()) === code && (await shown(host, '.sheet .qr svg')));
  await screenshot(host, 'host-invite');
  await shut(host);
  await host.locator('#meBtn').tap();
  const hatBefore = await host.evaluate(() => JSON.stringify(hangOn.home().people.find((p) => p.me).look));
  await host.locator('.sheet .opt:not(.on):not(.locked)').first().tap();
  const hatAfter = await host.evaluate(() => JSON.stringify(hangOn.home().people.find((p) => p.me).look));
  check('换装那张纸里点一顶帽子就戴上（真点击）', hatBefore !== hatAfter);
  await screenshot(host, 'host-wardrobe');
  await shut(host);

  // ---------- 两部手机扫码进来 ----------
  const pads = [];
  for (const [i, name] of ['阿一', '阿二'].entries()) {
    const render = i === 0;
    const pad = await context(PHONE, `pad${i + 1}`, render ? lateWidth : undefined);
    // 第一部走二维码的链接（/r/房间码 跳到手柄页，码填好）；第二部直接开手柄页、不画画面
    await pad.page.goto(render ? `${BASE}/hang-on/r/${code}` : `${BASE}/hang-on/pad/?code=${code}&render=0`);
    check(`手机 ${i + 1} 的房间码填好了`, (await pad.page.locator('#code').inputValue()) === code);
    await pad.page.locator('#name').fill(name);
    if (render) await screenshot(pad.page, 'join');
    await pad.page.locator('#joinBtn').tap();
    await pad.page.locator('#home').waitFor({ state: 'visible' });
    pads.push(pad);
  }
  // 房主也画画面时（RENDER=1）这台机器忙，直连可能超时改走绕路：那时只要连上就行
  const linked = await until(() => host.evaluate((strict) => hangOn.peers().length === 2 && hangOn.peers().every((p) => p.connected && (p.direct || (!strict && p.relayed))), !RENDER), 15000);
  assert(check(RENDER ? '两部手机都连上' : '两部手机都连上、直连', linked >= 0, `${linked.toFixed(0)} ms`));
  check('进来的手机拿 1、2 号颜色（0 号是房主的）', JSON.stringify(await host.evaluate(() => hangOn.peers().map((p) => p.color).sort())) === '[1,2]');
  check('房主排在手柄后面', (await host.evaluate(() => [hangOn.sim.players.length, hangOn.localIndex])).join() === '3,2');
  for (const [i, pad] of pads.entries()) {
    const viewing = await until(() => pad.page.evaluate(() => document.body.classList.contains('viewing') && !!hangOnPad.view && hangOnPad.view.snaps > 3 && hangOnPad.view.me >= 0), 10000);
    assert(check(`手机 ${i + 1} 自己也有画面（快照在来）`, viewing >= 0, `${viewing.toFixed(0)} ms`));
    const me = await pad.page.evaluate(() => hangOnPad.view.me);
    const seat = await host.evaluate((i) => hangOn.seatOrder.indexOf(hangOn.peers()[i].seat), i);
    check(`手机 ${i + 1} 知道自己是第几个人`, me === seat, `${me}`);
    const names = await pad.page.evaluate(() => hangOnPad.view.sim.players.length);
    check(`手机 ${i + 1} 画面里有三个人`, names === 3, `${names}`);
    check(`手机 ${i + 1} 在大厅：和房主一样能选关、按开始`, (await shown(pad.page, '#startBtn')) && (await shown(pad.page, '#levelCard')));
    check(`手机 ${i + 1} 没下载物理（Rapier）`, !pad.requests.some((u) => /\/world-[^/]*\.js/.test(u)));
    await screenshot(pad.page, `pad${i + 1}-lobby`);
  }
  // 位置对得上：手机上画的和房主算的差不到 30 像素（隔着一张快照）
  const gap = await (async () => {
    const real = await host.evaluate(() => hangOn.sim.players.map((p) => [p.body.x, p.body.y]));
    const seen = await pads[0].page.evaluate(() => hangOnPad.view.sim.players.map((p) => [p.body.x, p.body.y]));
    return Math.max(...real.map(([x, y], i) => Math.hypot(x - (seen[i]?.[0] ?? 1e9), y - (seen[i]?.[1] ?? 1e9))));
  })();
  check('手机上的人和房主那边的位置对得上', gap < 30, `${gap.toFixed(1)} px`);

  // 手机上的键真点得动，换的样子房主那边马上看得到
  await pads[0].page.locator('#meBtn').tap();
  await pads[0].page.locator('.sheet .opt:not(.on):not(.locked)').nth(2).tap();
  const worn = await pads[0].page.evaluate(() => JSON.stringify(hangOnPad.look));
  check('手机 1 换了帽子，房主那边跟着变', (await until(() => host.evaluate((w) => hangOn.peers().some((p) => JSON.stringify(p.look) === w), worn), 3000)) >= 0);
  await shut(pads[0].page);
  // 大厅里说一句：另一部手机也收到
  const heard = await pads[1].page.evaluate(() => hangOnPad.view.events);
  await pads[0].page.locator('#chatBtn').tap();
  await pads[0].page.locator('#home .emote').first().tap();
  check('大厅里说一句，另一部手机也收到', (await until(() => pads[1].page.evaluate((n) => hangOnPad.view.events > n, heard), 3000)) >= 0);
  check('大厅里大家站开了，不叠在一起', (await host.evaluate(() => { const xs = hangOn.sim.players.map((p) => p.body.x).sort((a, b) => a - b); return Math.min(...xs.slice(1).map((x, i) => x - xs[i])); })) > 50);

  // ---------- 开始：倒数在每部手机上 ----------
  await host.locator('#startBtn').tap();
  assert(check('房主点开始进入倒数', (await phase('countdown')) >= 0));
  check('倒数时房主的摇杆和抓键出来了', await shown(host, '#touch'));
  for (const [i, pad] of pads.entries()) check(`手机 ${i + 1} 也在倒数`, (await until(() => shown(pad.page, '#countdown'), 2000)) >= 0);
  await screenshot(host, 'host-countdown');
  await screenshot(pads[0].page, 'pad1-countdown');
  assert(check('倒数完开始玩', (await phase('playing')) >= 0));
  for (const [i, pad] of pads.entries()) check(`手机 ${i + 1} 倒数收起来`, (await until(() => pad.page.evaluate(() => document.getElementById('countdown').hidden), 2500)) >= 0);

  // 房主的抓键：真按下去就是抓，松开就放
  const thumb = await host.context().newCDPSession(host);
  const grabL = await host.locator('#touch .grab:not(.r)').boundingBox();
  await thumb.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: grabL.x + grabL.width / 2, y: grabL.y + grabL.height / 2, id: 7 }] });
  check('房主按住左手键就是抓', await host.evaluate(() => hangOn.touch.grab.l && document.querySelector('#touch .grab:not(.r)').classList.contains('down')));
  await thumb.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  check('松开就放', await host.evaluate(() => !hangOn.touch.grab.l));
  // 房主往右荡
  const hx = await host.evaluate(() => hangOn.sim.players[hangOn.localIndex].body.x);
  await host.evaluate(() => Object.assign(hangOn.touch.aim, { x: 1, y: 0.6 }));
  await sleep(400);
  await host.evaluate(() => {
    Object.assign(hangOn.touch.aim, { x: 1, y: 0.2 });
    Object.assign(hangOn.touch.grab, { l: true, r: true });
  });
  const hostMoved = await until(() => host.evaluate((x) => hangOn.sim.players[hangOn.localIndex].body.x > x + 10, hx), 4000);
  check('房主的触屏输入使身体前进', hostMoved >= 0, `${hostMoved.toFixed(0)} ms`);
  // 房主放手站好，别抓着别人
  await host.evaluate(() => {
    Object.assign(hangOn.touch.aim, { x: 0, y: 0 });
    Object.assign(hangOn.touch.grab, { l: false, r: false });
  });
  // 手机 1 推摇杆、按抓：一来一回（手机 → 房主跑物理 → 快照 → 手机自己的画面）看得到胳膊指过去、手抓上
  // （身体走不走看抓到了什么：三个人挤在起点，常常抓的是旁边的人，所以这里不量身体）
  const me1 = await pads[0].page.evaluate(() => hangOnPad.view.me);
  await pads[0].page.evaluate(() => hangOnPad.set({ ax: 1, ay: 0.2, gl: true, gr: true }));
  const seen = (me) => {
    const p = hangOnPad.view.sim.players[me];
    return { aim: p.aim.x, grips: p.arms.filter((a) => a.grip).length };
  };
  const aimed = await until(() => pads[0].page.evaluate((me) => hangOnPad.view.sim.players[me].aim.x > 0.9, me1), 6000);
  const fps = await pads[0].page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => (++n, performance.now() - t0 < 1000 ? requestAnimationFrame(f) : res(n)); requestAnimationFrame(f); }));
  check('手机 1 推摇杆，转一圈回到自己的画面上（胳膊指过去）', aimed >= 0, `${aimed.toFixed(0)} ms, ${JSON.stringify(await pads[0].page.evaluate(seen, me1))}, 手机 1 每秒 ${fps} 帧`);
  // 手抓没抓上看手边有什么；要的是两边一样：房主那边抓着几只，手机上就画几只
  const hostGrips = await host.evaluate((me) => hangOn.sim.players[me].arms.filter((a) => a.grip).length, me1);
  const sameGrips = await until(() => pads[0].page.evaluate(({ me, n }) => hangOnPad.view.sim.players[me].arms.filter((a) => a.grip).length === n, { me: me1, n: hostGrips }), 3000);
  check('手机 1 画的手和房主那边抓着的一样', sameGrips >= 0, `房主那边抓着 ${hostGrips} 只`);
  await pads[0].page.evaluate(() => hangOnPad.set({ ax: 0, ay: 0, gl: false, gr: false }));
  // 还在教怎么玩的时候，「解锁了什么」先等着，不盖住那句话（教完再冒）
  const over = [];
  for (const [who, page] of [['房主', host], ['手机 1', pads[0].page]])
    if (await page.evaluate(() => !!document.querySelector('.coach') && !!document.querySelector('#trophies .trophy'))) over.push(who);
  check('教怎么玩的时候，成就的牌子先不冒', !over.length, over.join('、'));
  await screenshot(host, 'host-playing');
  await screenshot(pads[0].page, 'pad1-playing');

  // ---------- 快照频率：直连 20 张一秒，绕路 10 张一秒 ----------
  await host.evaluate(() => (hangOn.link.forceRelay = true));
  await pads[1].page.evaluate(() => hangOnPad.link.simulateDrop());
  const relayed = await until(() => host.evaluate(() => hangOn.peers()[1].connected && hangOn.peers()[1].relayed && !hangOn.peers()[1].direct), 8000);
  check('手机 2 改走绕路', relayed >= 0, `${relayed.toFixed(0)} ms`);
  await sleep(500);
  const rate = async (pad) => {
    const a = await pad.page.evaluate(() => hangOnPad.view.snaps);
    await sleep(2000);
    return ((await pad.page.evaluate(() => hangOnPad.view.snaps)) - a) / 2;
  };
  const [direct, relay] = await Promise.all([rate(pads[0]), rate(pads[1])]);
  if (await host.evaluate(() => hangOn.peers()[0].direct)) check('直连的手机一秒十几二十张快照', direct >= 12 && direct <= 24, `${direct}/s`);
  else check('手机 1 没直连（RENDER=1 时机器忙），跳过直连频率', RENDER, `${direct}/s`);
  check('绕路的手机一秒十张左右', relay >= 5 && relay <= 13, `${relay}/s`);
  const relayGap = await (async () => {
    const real = await host.evaluate(() => hangOn.sim.players.map((p) => [p.body.x, p.body.y]));
    const seen = await pads[1].page.evaluate(() => hangOnPad.view.sim.players.map((p) => [p.body.x, p.body.y]));
    return Math.max(...real.map(([x, y], i) => Math.hypot(x - (seen[i]?.[0] ?? 1e9), y - (seen[i]?.[1] ?? 1e9))));
  })();
  check('绕路的手机位置也对得上', relayGap < 60, `${relayGap.toFixed(1)} px`);
  await host.evaluate(() => (hangOn.link.forceRelay = false));

  // ---------- 到顶：每部手机都出结算 ----------
  await host.evaluate(() => {
    const g = hangOn.sim.level.goal;
    hangOn.sim.players.forEach((_, i) => hangOn.sim.teleport(i, g.x + g.w / 2 + (i - 1) * 40, g.y + g.h / 2));
  });
  assert(check('三个人到顶', (await until(() => host.evaluate(() => hangOn.sim.won))) >= 0));
  for (const [i, pad] of pads.entries()) {
    const win = await until(() => pad.page.evaluate(() => hangOnPad.view.wins > 0), 3000);
    const why = await pad.page.evaluate(() => `snaps ${hangOnPad.view.snaps} events ${hangOnPad.view.events} won ${hangOnPad.view.sim.won}`);
    const path = await host.evaluate((i) => (hangOn.peers()[i].direct ? 'direct' : 'relayed'), i);
    check(`手机 ${i + 1} 也收到「到顶了」（横幅、纸屑）`, win >= 0, `${why}, ${path}`);
  }
  assert(check('房主出结算页', (await phase('results')) >= 0));
  for (const [i, pad] of pads.entries()) {
    const res = await until(() => pad.page.evaluate(() => !document.getElementById('results').hidden && document.querySelectorAll('#deathList li').length === 3), 4000);
    check(`手机 ${i + 1} 也出结算，三个人都在`, res >= 0);
  }
  const rows = await pads[0].page.locator('#deathList .who').allTextContents();
  check('结算上有房主和两个人的名字', ['房主', '阿一', '阿二'].every((n) => rows.includes(n)), rows.join(', '));
  await screenshot(host, 'host-results');
  await screenshot(pads[0].page, 'pad1-results');
  // iPhone 的 Safari 横着只有 750×342：结算分左右两列，「下一关」「再来一次」不用往下滚就看得见、点得到
  // （开局时手机局进了全屏，先退出来才能改窗口大小）
  const resize = async (page, viewport) => {
    await page.evaluate(() => (document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : null));
    await sleep(200);
    await page.setViewportSize(viewport);
  };
  for (const page of [host, pads[0].page]) await resize(page, { width: 750, height: 342 });
  await sleep(1200);
  const hostReach = await reach(host, ['nextBtn', 'againBtn']);
  check('房主手机（Safari 横着 750×342）：结算的「下一关」「再来一次」看得见、点得到', allOk(hostReach), hostReach.join(' '));
  const padReach = await reach(pads[0].page, ['nextBtn', 'againBtn', 'lobbyBtn2']);
  check('手机 1（Safari 横着 750×342）：结算的三个键看得见、点得到', allOk(padReach), padReach.join(' '));
  await screenshot(host, 'host-results-safari');
  await screenshot(pads[0].page, 'pad1-results-safari');
  // 竖过来再横回去：画面跟着铺满，不留半边空的
  for (const viewport of [{ width: 390, height: 844 }, PHONE.viewport]) {
    await resize(pads[0].page, viewport);
    const full = () => pads[0].page.evaluate(() => {
      // 玩过一局以后竖着拿，整块画面是转过来的：量画布自己那边的宽高（clientWidth），再看转完有没有铺满屏幕
      const c = document.getElementById('view');
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio);
      const near = (a, b) => Math.abs(a - b) < 1;
      return { ok: near(r.width, document.documentElement.clientWidth) && near(r.height, document.documentElement.clientHeight) && near(c.width / dpr, c.clientWidth) && near(c.height / dpr, c.clientHeight), box: [r.width, r.height], css: [c.clientWidth, c.clientHeight], buffer: [c.width, c.height] };
    });
    const at = await until(async () => (await full()).ok, 3000);
    check(`手机 1 转成 ${viewport.width}×${viewport.height}（innerWidth 晚一步变）：画面铺满`, at >= 0, JSON.stringify(await full()));
  }
  await resize(host, PHONE.viewport);
  await sleep(300);
  await host.locator('#againBtn').tap();
  assert(check('再来一次：直接倒数', (await phase('countdown')) >= 0));
  for (const [i, pad] of pads.entries()) check(`手机 ${i + 1} 结算收起、跟着倒数`, (await until(() => pad.page.evaluate(() => document.getElementById('results').hidden && !document.getElementById('countdown').hidden), 3000)) >= 0);
  // 「回房间」收在左上角的菜单里（3.0）：先开菜单再按，手一滑不会把大家这局弄没了；有别人在，菜单开着大家照玩
  assert(check('再来一次：倒数完开始玩', (await phase('playing')) >= 0));
  await host.locator('#pauseBtn').tap();
  check('房主手机：菜单打开了，写着大家还在玩，这一局没停', (await shown(host, '.sheet #lobbyBtn')) && (await host.locator('.pause-note').count()) === 1 && (await host.evaluate(async () => { const t = hangOn.sim.time; await new Promise((r) => setTimeout(r, 500)); return hangOn.sim.time > t; })));
  await screenshot(host, 'host-menu');
  // 手机 1 抓着地开菜单：大家还在玩，他的手不松（pad/keep.ts）
  await pads[0].page.evaluate(() => hangOnPad.set({ ax: 0.3, ay: 1, gl: true, gr: true }));
  const holds = () => host.evaluate((me) => hangOn.sim.players[me].arms.some((a) => a.grip), me1);
  await until(holds, 3000);
  await until(() => pads[0].page.evaluate(() => hangOnPad.view.sim.players[hangOnPad.view.me].arms.some((a) => a.grip)), 2000);
  await pads[0].page.locator('#pauseBtn').tap();
  check('手机 1 也有菜单，点「接着玩」收起', await shown(pads[0].page, '.sheet #lobbyBtn'));
  await sleep(1200);
  check('手机 1 开着菜单，手没松', await holds());
  await screenshot(pads[0].page, 'pad1-menu');
  await pads[0].page.locator('#resumeBtn').tap();
  check('手机 1 的菜单收起了', (await pads[0].page.locator('.sheet').count()) === 0);
  // 卡住了自己回去（12-22）：加入的手机按，主机上是他那个人摔一次、一会儿在起点站好，别人不动
  const fallen = () => host.evaluate(() => hangOn.sim.players.map((p) => p.deaths));
  const beforeBack = await fallen();
  await pads[0].page.locator('#pauseBtn').tap();
  await pads[0].page.locator('#backBtn').tap();
  await until(async () => (await fallen()).reduce((a, b) => a + b, 0) > beforeBack.reduce((a, b) => a + b, 0), 3000);
  await sleep(400);
  const afterBack = await fallen();
  check('手机 1 按「卡住了？回起点」：只有他算摔一次，菜单收起', afterBack.filter((n, i) => n === beforeBack[i] + 1).length === 1 && afterBack.reduce((a, b) => a + b, 0) === beforeBack.reduce((a, b) => a + b, 0) + 1 && (await pads[0].page.locator('.sheet').count()) === 0, `${beforeBack} → ${afterBack}`);
  check('一会儿他又站在起点', (await until(() => host.evaluate(() => hangOn.sim.players.every((p) => !p.dead)), 4000)) >= 0);
  await host.locator('.sheet #lobbyBtn').tap();
  assert(check('菜单里按「回房间」', (await phase('lobby')) >= 0));
  // 房主回了大厅，别的手机也跟着回大厅（12-04 Steve）：和房主一样能选关、按开始
  for (const [i, pad] of pads.entries()) check(`手机 ${i + 1} 跟着回到大厅`, (await until(() => shown(pad.page, '#home'), 3000)) >= 0);
  await screenshot(pads[0].page, 'pad1-lobby');
  await until(() => pads[0].page.evaluate(() => hangOnPad.menu.canStart), 5000);
  await pads[0].page.locator('#startBtn').tap();
  assert(check('手机局里别的手机按「开始」也能开局', (await phase('countdown')) >= 0));
  for (const [i, pad] of pads.entries()) check(`手机 ${i + 1} 开局后大厅收起`, (await until(async () => !(await shown(pad.page, '#home')), 3000)) >= 0);

  // ---------- 玩到一半有人来、有人走（12-24）：谁都不换身体；走开的不等 ----------
  assert(check('又开始玩了', (await phase('playing')) >= 0));
  // 拿摔的次数当记号：房主 7，手机 1 是 5，手机 2 是 3
  await host.evaluate(() => {
    const seats = hangOn.peers().map((p) => p.seat);
    const at = [...seats, 'local'].map((k) => hangOn.seatOrder.indexOf(k));
    [5, 3, 7].forEach((n, k) => (hangOn.sim.players[at[k]].deaths = n));
  });
  const mineOn = (page) => page.evaluate(() => { const v = hangOnPad.view; return v.sim.players[v.me]?.deaths; });
  const hostMine = () => host.evaluate(() => { const p = hangOn.sim.players[hangOn.localIndex]; return { deaths: p.deaths, x: p.body.x, y: p.body.y }; });
  const stood = await hostMine();
  const late = await context(PHONE, 'pad3');
  await late.page.goto(`${BASE}/hang-on/pad/?code=${code}&render=0`);
  await late.page.locator('#name').fill('阿三');
  await late.page.locator('#joinBtn').tap();
  check('玩到一半又进来一个人', (await until(() => host.evaluate(() => hangOn.sim.players.length === 4), 8000)) >= 0);
  await sleep(600);
  const still3 = await hostMine();
  check('房主还是自己那个身体，没被挤回起点', still3.deaths === 7 && Math.hypot(still3.x - stood.x, still3.y - stood.y) < 40, JSON.stringify([stood, still3]));
  check('别的手机也还是自己', (await mineOn(pads[0].page)) === 5 && (await mineOn(pads[1].page)) === 3 && (await mineOn(late.page)) === 0, [await mineOn(pads[0].page), await mineOn(pads[1].page), await mineOn(late.page)].join(' / '));
  // 手机 2 关掉页面：几秒以后写着他走开了，别的人都到了就过关，不陪着站
  await pads[1].ctx.close();
  const left2 = await until(() => host.evaluate(() => hangOn.sim.players.filter((p) => p.away).length === 1), 40000);
  check('手机 2 关了页面：过几秒主机知道他走开了', left2 >= 0, `${left2.toFixed(0)} ms`);
  check('手机 1 上写着他走开了', (await until(() => pads[0].page.evaluate(() => /阿二 走开了/.test(document.getElementById('banner').textContent)), 6000)) >= 0);
  await host.evaluate(() => {
    const g = hangOn.sim.level.goal;
    hangOn.sim.players.forEach((p, i) => !p.away && hangOn.sim.teleport(i, g.x + g.w / 2 + (i - 1) * 40, g.y + g.h / 2));
  });
  check('剩下的人都到顶就过关，不等走开的那个', (await until(() => host.evaluate(() => hangOn.sim.won), 6000)) >= 0);
  check('结算出来了，四个人都在', (await until(() => pads[0].page.evaluate(() => !document.getElementById('results').hidden && document.querySelectorAll('#deathList li').length === 4), 8000)) >= 0);
  await screenshot(pads[0].page, 'pad1-come-go');
  await late.ctx.close();

  // ---------- 手机锁着竖屏：开局自己把画面转过来，摇杆跟着转；回大厅可以转回竖着的 ----------
  const tall = await context({ ...PHONE, viewport: { width: 390, height: 760 } }, 'tall');
  await tall.page.goto(`${BASE}/hang-on/?lang=zh&level=table-01&render=0`);
  await ready(tall.page);
  const tallKeys = await reach(tall.page, ['startBtn', 'levelCard', 'meBtn', 'itemBtn', 'inviteBtn', 'settingsBtn', 'dailyBtn']);
  check('竖着拿：大厅的几个键看得见、点得到', allOk(tallKeys), tallKeys.join(' '));
  await screenshot(tall.page, 'tall-lobby');
  await tall.page.locator('#startBtn').tap();
  check('竖着拿也能开局：画面转过来，横着铺满', (await until(() => tall.page.evaluate(() => {
    const c = document.getElementById('stage');
    return document.body.classList.contains('rot') && c.clientWidth === innerHeight && c.clientHeight === innerWidth;
  }), 4000)) >= 0);
  await until(() => tall.page.evaluate(() => hangOn.phase === 'playing'), 8000);
  // 手机横过来拿以后，「往右推」在屏幕坐标里是往下
  const cdp = await tall.ctx.newCDPSession(tall.page);
  const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await finger('touchStart', 110, 130);
  await finger('touchMove', 110, 180);
  await finger('touchMove', 110, 215);
  const pushed = await until(() => tall.page.evaluate(() => hangOn.touch.aim.x > 0.8 && Math.abs(hangOn.touch.aim.y) < 0.3), 2000);
  check('摇杆跟着转：横着拿往右推，就是往右', pushed >= 0, JSON.stringify(await tall.page.evaluate(() => hangOn.touch.aim)));
  await finger('touchEnd');
  await sleep(2600);
  await screenshot(tall.page, 'tall-playing');
  await tall.page.locator('#pauseBtn').tap();
  await tall.page.locator('.sheet #lobbyBtn').tap();
  await until(() => shown(tall.page, '#turnBtn'), 3000);
  await tall.page.locator('#turnBtn').tap();
  check('回到大厅，点一下转回竖着的', (await until(() => tall.page.evaluate(() => !document.body.classList.contains('rot')), 2000)) >= 0);
  await tall.ctx.close();

  // ---------- 一个人玩：真停下来、重来、返回键 ----------
  const solo = await context(PHONE, 'solo');
  await solo.page.goto(`${BASE}/hang-on/?lang=zh&level=table-01&render=0`);
  await ready(solo.page);
  await solo.page.locator('#startBtn').tap();
  await until(() => solo.page.evaluate(() => hangOn.phase === 'playing'), 8000);
  const still = () => solo.page.evaluate(async () => { const t = hangOn.sim.time; await new Promise((r) => setTimeout(r, 400)); return hangOn.sim.time === t; });
  await sleep(600);
  await solo.page.locator('#pauseBtn').tap();
  check('一个人玩：暂停是真停下来', await still());
  await screenshot(solo.page, 'solo-paused');
  const soloKeys = await reach(solo.page, ['resumeBtn', 'restartBtn', 'lobbyBtn', 'backBtn']);
  check('暂停那张纸的几个键看得见、点得到', allOk(soloKeys), soloKeys.join(' '));
  await solo.page.evaluate(() => hangOn.sim.teleport(0, hangOn.sim.level.checkpoints[0].x, hangOn.sim.level.checkpoints[0].y - 20));
  await solo.page.locator('#resumeBtn').tap();
  await until(() => solo.page.evaluate(() => hangOn.sim.checkpoint === 0), 3000);
  await solo.page.evaluate(() => hangOn.sim.teleport(0, hangOn.sim.level.spawn.x, hangOn.sim.level.spawn.y));
  await solo.page.locator('#pauseBtn').tap();
  check('过了检查点，键上写的是「回检查点」', (await solo.page.locator('#backBtn').innerText()).includes('检查点'));
  await screenshot(solo.page, 'solo-back');
  await solo.page.locator('#backBtn').tap();
  check('按了就回到检查点，算摔一次', (await until(() => solo.page.evaluate(() => { const p = hangOn.sim.players[0]; const c = hangOn.sim.level.checkpoints[0]; return !p.dead && p.deaths === 1 && Math.abs(p.body.x - c.x) < 160; }), 5000)) >= 0, JSON.stringify(await solo.page.evaluate(() => { const p = hangOn.sim.players[0]; return [p.dead, p.deaths, Math.round(p.body.x), hangOn.sim.level.checkpoints[0].x]; })));
  check('接着玩：时间又走了', !(await still()));
  // 一根手指抓着不放，另一根点别的键：手机不给后来那根手指 click，自己补的（ui/second-finger.ts）
  const two = await solo.ctx.newCDPSession(solo.page);
  const spot = (sel, id) => solo.page.evaluate(({ sel, id }) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, id }; }, { sel, id });
  const other = async (sel) => {
    const glove = await spot('#touch .grab.r', 1);
    const key = await spot(sel, 2);
    await two.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [glove] });
    await sleep(200);
    await two.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [glove, key] });
    await sleep(60);
    await two.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [key] });
    await sleep(300);
    const held = await solo.page.evaluate(() => hangOn.touch.grab.r);
    await two.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(200);
    return held;
  };
  const heldA = await other('#emoteBtn');
  check('一只手抓着，另一根手指点得开表情', heldA && (await solo.page.evaluate(() => !!document.querySelector('.emotes:not([hidden])'))));
  const heldB = await other('.emotes .emote');
  check('抓着的时候也发得出表情，点完自己收起来', heldB && (await solo.page.evaluate(() => !!document.querySelector('.emotes[hidden]'))));
  // 暂停一打开，手柄收起来，手就松了：只看打开没有
  await other('#pauseBtn');
  check('抓着的时候也按得了暂停', await solo.page.evaluate(() => !!document.querySelector('#resumeBtn')));
  if (await solo.page.locator('#resumeBtn').isVisible()) await solo.page.locator('#resumeBtn').tap();
  await sleep(300);
  await solo.page.evaluate(() => Object.assign(hangOn.touch.aim, { x: 1, y: 0 }));
  check('手边有能抓的：两只手套亮起来', (await until(() => solo.page.evaluate(() => document.querySelectorAll('#touch .grab.can').length === 2), 3000)) >= 0);
  await solo.page.evaluate(() => Object.assign(hangOn.touch.grab, { r: true }));
  check('抓住了：右手套握成拳', (await until(() => solo.page.evaluate(() => document.querySelector('#touch .grab.r').classList.contains('hold')), 3000)) >= 0);
  // 浏览器不发 pointer 事件了（菜单里滑过以后，Chromium 有时候会这样）：摇杆、手套、暂停照样用，抬起来就松（pad/controls.ts 看 touch 事件）
  await solo.page.evaluate(() => {
    window.deaf = true;
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) window.addEventListener(type, (e) => window.deaf && e.stopImmediatePropagation(), true);
  });
  const zone = await spot('#touch .stickzone', 1);
  const right = await spot('#touch .grab.r', 2);
  await two.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [zone] });
  await two.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...zone, x: zone.x - 70 }] });
  await two.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...zone, x: zone.x - 70 }, right] });
  await sleep(150);
  const felt = await solo.page.evaluate(() => ({ x: hangOn.touch.aim.x, r: hangOn.touch.grab.r }));
  await two.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(100);
  const after = await solo.page.evaluate(() => ({ x: hangOn.touch.aim.x, r: hangOn.touch.grab.r }));
  await solo.page.evaluate(() => (window.deaf = false));
  check('一个 pointer 事件都没有：摇杆推得动、手套抓得住，抬起来都松', felt.x < -0.9 && felt.r && after.x === 0 && !after.r, JSON.stringify({ felt, after }));
  await solo.page.evaluate(() => { const l = hangOn.sim.level; hangOn.sim.teleport(0, l.spawn.x, l.spawn.y); });
  await sleep(500);
  await solo.page.evaluate(() => { Object.assign(hangOn.touch.aim, { x: 1, y: 0 }); Object.assign(hangOn.touch.grab, { r: true }); });
  await until(() => solo.page.evaluate(() => !!hangOn.sim.players[0].arms[1].grip), 3000);
  // 抓着的时候开暂停（切出去回条微信也一样）：手不松，接着玩以后还多抓三秒，手套闪着等拇指回来；没按回去才松（pad/keep.ts）
  const grips = () => solo.page.evaluate(() => { const g = document.querySelector('#touch .grab.r'); return { on: !!hangOn.sim.players[0].arms[1].grip, blink: g.classList.contains('hold') && g.classList.contains('keep') }; });
  await solo.page.locator('#pauseBtn').tap();
  await sleep(700);
  await solo.page.locator('#resumeBtn').tap();
  await sleep(1200);
  const kept = await grips();
  check('抓着的时候暂停，接着玩：手没松，手套闪着', kept.on && kept.blink, JSON.stringify(kept));
  await sleep(2600);
  const gone = await grips();
  check('过了三秒拇指没回来：松开', !gone.on && !gone.blink, JSON.stringify(gone));
  await solo.page.evaluate(() => { Object.assign(hangOn.touch.grab, { r: false }); Object.assign(hangOn.touch.aim, { x: 0, y: 0 }); });
  await solo.page.goBack().catch(() => {});
  check('返回键：不离开这一局，打开暂停', (await until(() => shown(solo.page, '.sheet #restartBtn'), 3000)) >= 0 && (await solo.page.evaluate(() => hangOn.phase === 'playing')));
  const before = await solo.page.evaluate(() => hangOn.sim.time);
  await solo.page.locator('#restartBtn').tap();
  check('重来：从头开始', before > 1 && (await until(() => solo.page.evaluate(() => hangOn.sim.time < 1), 3000)) >= 0, `${before.toFixed(1)} s`);

  // ---------- 晒一下：结算页出一张图 ----------
  await solo.page.evaluate(() => { const g = hangOn.sim.level.goal; hangOn.sim.teleport(0, g.x + g.w / 2, g.y + g.h - 30); });
  await until(() => solo.page.evaluate(() => hangOn.phase === 'results'), 12000);
  await solo.page.locator('#cardBtn').tap();
  const made = await until(() => solo.page.evaluate(() => { const i = document.querySelector('.card-img'); return !!i && i.naturalWidth === 1080 && i.naturalHeight === 1440 && /\.jpg$/.test(document.getElementById('cardSave').download); }), 8000);
  check('结算页「晒一下」：画出一张竖图，能存', made >= 0, `${made} ms`);
  await screenshot(solo.page, 'share-card');

  // ---------- 第一次玩：手把手教，做到了自己往下走 ----------
  const first = await context(PHONE, 'first');
  await first.page.goto(`${BASE}/hang-on/?lang=zh&level=table-01&render=0`);
  await ready(first.page);
  await first.page.locator('#startBtn').tap();
  await until(() => first.page.evaluate(() => hangOn.phase === 'playing'), 8000);
  const lesson = () => first.page.evaluate(() => document.querySelector('.coach')?.dataset.step ?? 'gone');
  const reaches = (step, ms = 3000) => until(async () => (await lesson()) === step, ms);
  const hold = (x, l, r) => first.page.evaluate(([x, l, r]) => { Object.assign(hangOn.touch.aim, { x, y: 0 }); Object.assign(hangOn.touch.grab, { l, r }); }, [x, l, r]);
  check('第一次玩：开局先教推摇杆', (await reaches('reach')) >= 0);
  await screenshot(first.page, 'first-lesson');
  await hold(-1, false, false);
  await sleep(800);
  check('推反了不算会', (await lesson()) === 'reach');
  await hold(1, false, false);
  check('推对了：接着教按住手套', (await reaches('grab')) >= 0);
  await hold(1, false, true);
  check('抓住了：接着教左右手轮流', (await reaches('swap')) >= 0);
  for (let k = 0; k < 12 && (await lesson()) === 'swap'; k++) {
    await hold(1, k % 2 === 0, k % 2 === 1);
    await sleep(450);
  }
  check('轮流抓了几下：会了，记下来，下次不再教', ['done', 'gone'].includes(await lesson()) && (await first.page.evaluate(() => localStorage.getItem('hang-on:taught'))) === '1', await lesson());
  await hold(0, false, false);
  check('教完自己收起来', (await reaches('gone', 6000)) >= 0);
  await first.ctx.close();

  // ---------- 电视局的手柄不下载画面 ----------
  const tv = await context({ viewport: { width: 1280, height: 720 } }, 'tv');
  await tv.page.goto(`${BASE}/hang-on/?render=0&lang=zh&phone=0`);
  const tvCode = await ready(tv.page);
  check('电脑上打开还是电视局', await tv.page.evaluate(() => !hangOn.phoneMode));
  const tvPad = await context(PHONE, 'tvpad');
  await tvPad.page.goto(`${BASE}/hang-on/r/${tvCode}`);
  await tvPad.page.locator('#name').fill('阿三');
  await tvPad.page.locator('#joinBtn').tap();
  await tvPad.page.locator('#home').waitFor({ state: 'visible' });
  await until(() => tv.page.evaluate(() => hangOn.peers().length === 1 && hangOn.peers()[0].direct), 10000);
  await sleep(800);
  check('电视局的手柄不变成画面', await tvPad.page.evaluate(() => !document.body.classList.contains('viewing') && document.getElementById('view').hidden));
  check('电视局的手柄不下载画面（Pixi）', !tvPad.requests.some((u) => /\/(view|stage)-[^/]*\.js/.test(u)), tvPad.requests.filter((u) => u.includes('/assets/')).map((u) => u.split('/').pop()).join(' '));
  await screenshot(tvPad.page, 'tv-pad');
  // 来过的人再扫码：名字记着，不用再填，直接进去
  await tvPad.page.goto(`${BASE}/hang-on/r/${tvCode}`);
  check('来过的人再扫码：直接进大厅，不用再填名字', (await until(() => shown(tvPad.page, '#home'), 8000)) >= 0 && (await until(() => tv.page.evaluate(() => hangOn.home().people.map((p) => p.name).join() === '阿三'), 4000)) >= 0);
  // 房间码不对：说一声，留在加入那页
  const lost = await context(PHONE, 'lost');
  await lost.page.goto(`${BASE}/hang-on/pad/?lang=zh`);
  await lost.page.locator('#code').fill('ZZZZ');
  await lost.page.locator('#joinBtn').tap();
  check('房间码不对：留在加入那页，写清楚', (await until(async () => /没有这个房间/.test((await lost.page.locator('#err').textContent()) ?? ''), 5000)) >= 0 && (await shown(lost.page, '#joinBtn')));
  await screenshot(lost.page, 'no-room');

  // ---------- 自己做一关（编辑器，12-22 起手机上也能做）：搭、试玩、分享、别人打开 ----------
  const maker = await context(PHONE, 'maker');
  const make = maker.page;
  await make.goto(`${BASE}/hang-on/editor/?lang=zh`);
  assert(check('编辑器打开了，十五样工具都在', (await until(() => make.evaluate(() => !!window.editor && !document.getElementById('boot')), 20000)) >= 0 && (await make.locator('#tools .tool').count()) === 15));
  const fingertip = await maker.ctx.newCDPSession(make);
  const spotOf = (x, y) => make.evaluate(([x, y]) => editor.toScreen({ x, y }), [x, y]);
  const drag = async (x0, y0, x1, y1) => {
    const [a, b] = [await spotOf(x0, y0), await spotOf(x1, y1)];
    const press = (type, p) => fingertip.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
    await press('touchStart', a);
    for (let k = 1; k <= 5; k++) await press('touchMove', { x: a.x + ((b.x - a.x) * k) / 5, y: a.y + ((b.y - a.y) * k) / 5 });
    await press('touchEnd');
  };
  await make.locator('[data-tool="rect"]').tap();
  await drag(700, 420, 1000, 480);
  const third = () => make.evaluate(() => editor.level.rects[2]);
  check('拖一下，放好一块台子', JSON.stringify(await third()) === JSON.stringify({ x: 700, y: 420, w: 300, h: 60, kind: 'ground', material: 'wood' }), JSON.stringify(await third()));
  await make.locator('[data-mat="ceramic"]').tap();
  await drag(850, 450, 850, 350);
  check('换成青花瓷，按住往上挪 100', JSON.stringify([(await third()).material, (await third()).y]) === '["ceramic",320]', JSON.stringify(await third()));
  await make.locator('#delBtn').tap();
  await make.locator('#undoBtn').tap();
  check('删掉再撤销，还在', (await make.evaluate(() => editor.level.rects.length)) === 3);
  await screenshot(make, 'editor');
  await make.locator('#testBtn').tap();
  assert(check('试玩：不换页就能玩，摇杆和手套都在', (await until(() => make.evaluate(() => (editor.sim?.time ?? 0) > 0.3), 20000)) >= 0 && (await shown(make, '#touch .grab.r'))));
  await make.evaluate(() => { const g = editor.level.goal; editor.sim.teleport(0, g.x + g.w / 2, g.y + g.h / 2); });
  check('到顶了：问要不要分享', (await until(() => shown(make, '#wonShare'), 12000)) >= 0);
  await make.locator('#wonShare').tap();
  check('分享：整关在链接里', (await until(() => shown(make, '#playUrl'), 5000)) >= 0);
  const link = await make.locator('#playUrl').inputValue();
  await screenshot(make, 'editor-share');
  await maker.ctx.close();
  const guest = await context(PHONE, 'guest');
  await guest.page.goto(`${link}&render=0&lang=zh`);
  await ready(guest.page);
  const opened = await guest.page.evaluate(() => [hangOn.level.id.startsWith('custom-'), hangOn.level.rects.length, hangOn.level.rects[2]?.material]);
  check('别人打开链接，就是这一关', JSON.stringify(opened) === '[true,3,"ceramic"]', JSON.stringify(opened));
  await guest.ctx.close();

  check('页面无脚本错误', errors.length === 0, errors.join(' | '));
} catch (error) {
  check('手机局流程完成', false, error.stack ?? String(error));
  if (host) await screenshot(host, 'failure').catch(() => {});
} finally {
  for (const ctx of contexts) await ctx.close();
  await browser.close();
}
console.log(`phone-check: ${failures.length ? `FAIL (${failures.length})` : 'PASS'}; screenshots: ${out}`);
process.exitCode = failures.length ? 1 : 0;
