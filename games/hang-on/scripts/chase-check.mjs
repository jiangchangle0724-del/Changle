#!/usr/bin/env node
// 来追我走一遍（12-24，src/chase.ts）：一部手机到顶、起个名字、把影子发出去；另一部点开链接，影子站在旁边挥手，
// 跟着他一起出发；慢了写差几秒，再追一次追上了就能回敬；改名字；发的人回来看得到谁追过。
// 链接过期、不想追、电脑上点开、又来了一个人，都走到。最后各种大小的手机、长名字、英文、宽字体都放得下。
// 用法：另一个终端 npm run dev（先 npm run build），然后 npm run chase-check。截图放在系统的临时目录。
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8787';
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(BASE).hostname), 'Use the local npm run dev server.');
const pw = await import(process.env.PLAYWRIGHT ?? 'playwright');
const { chromium } = pw.default ?? pw;
const out = await mkdtemp(join(tmpdir(), 'hang-on-chase-'));
const browser = await chromium.launch();
const contexts = [];
const failures = [];
const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures.push(name);
  return ok;
}
let shots = 0;
const shot = (page, name) => page.screenshot({ path: join(out, `${String(++shots).padStart(2, '0')}-${name}.png`) });
/** 一台设备：手机、电脑；系统的「分享」换成记下来发了什么。 */
async function device(name, { w = 844, h = 390, mobile = true, stored = {}, share = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'zh-CN', ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  contexts.push(ctx);
  await ctx.addInitScript(
    ([stored, share]) => {
      if (!sessionStorage.getItem('check:put')) {
        for (const [k, v] of Object.entries({ 'hang-on:taught': '1', ...stored })) localStorage.setItem(k, v);
        sessionStorage.setItem('check:put', '1');
      }
      window.shared = [];
      const put = (key, value) => Object.defineProperty(Navigator.prototype, key, { configurable: true, value });
      if (share) {
        put('share', async (d) => void window.shared.push({ title: d.title, text: d.text, url: d.url, files: d.files?.length ?? 0 }));
        put('canShare', () => true);
      } else put('share', undefined);
    },
    [stored, share],
  );
  const open = async (url) => {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    page.on('console', (m) => (m.text().includes('Content Security Policy') || m.text().includes('[hang-on]')) && errors.push(`${name}: ${m.text()}`));
    await page.goto(`${BASE}${url}`);
    await page.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot'), null, { timeout: 30000 });
    await page.waitForFunction(() => hangOn.home()?.menu.canStart || !hangOn.home()?.menu.players, null, { timeout: 15000 });
    return page;
  };
  return { ctx, open };
}
const phase = (page, want, timeout = 25000) => page.waitForFunction((w) => hangOn.phase === w, want, { timeout });
/** 开局、一路走到顶（用了 seconds 秒以后才进终点）。 */
async function climb(page, seconds, key = '#startBtn') {
  await page.locator(key).click();
  await phase(page, 'playing');
  await page.evaluate(async (seconds) => {
    const s = hangOn.sim;
    const { spawn, checkpoints, goal } = s.level;
    const stops = [spawn, ...checkpoints.map((c) => ({ x: c.x, y: c.y - 20 }))];
    while (s.time < seconds) {
      const k = Math.min(0.999, s.time / seconds) * (stops.length - 1);
      const [a, b] = [stops[Math.floor(k)], stops[Math.floor(k) + 1] ?? stops.at(-1)];
      s.teleport(0, a.x + (b.x - a.x) * (k % 1), a.y + (b.y - a.y) * (k % 1) - 30);
      await new Promise((r) => setTimeout(r, 60));
    }
    s.teleport(0, goal.x + goal.w / 2, goal.y + goal.h / 2);
  }, seconds);
  await phase(page, 'results');
  await page.locator('#results h2').waitFor({ state: 'visible' });
  // 几块东西弹进来要一会儿
  await sleep(1500);
}
const text = (page, sel) => page.locator(sel).first().textContent();
const api = async (path, body) => {
  const r = await fetch(`${BASE}/hang-on/api/chase${path}`, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};

/** 这一屏（root 里）看得见的键：都在屏幕里、没被挡住、够大，上面的字没切掉。 */
const fits = (page, root) =>
  page.evaluate((root) => {
    const bad = [];
    const box = document.querySelector(root);
    if (!box) return [`没有 ${root}`];
    for (const b of [...box.querySelectorAll('button, a.key, input')].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden')) {
      const id = b.id || b.className;
      const r = b.getBoundingClientRect();
      // 榜长了自己滚：滚到下面去的不算挡住
      const list = b.closest('ol, .res-side, .body')?.getBoundingClientRect();
      if (list && (r.top < list.top - 1 || r.bottom > list.bottom + 1)) continue;
      if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push(`${id} 出了屏幕`);
      else if (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button, a.key, input') !== b) bad.push(`${id} 被挡住`);
      if (Math.min(r.width, r.height) < 43.5) bad.push(`${id} 太小 ${Math.round(r.width)}×${Math.round(r.height)}`);
      const range = document.createRange();
      range.selectNodeContents(b);
      const inner = b.tagName === 'INPUT' || b.querySelector('.tx, .who > span') ? null : range.getBoundingClientRect();
      if (inner && (inner.left < r.left - 1 || inner.right > r.right + 1)) bad.push(`${id} 的字切掉了`);
    }
    return bad;
  }, root);
const SIZES = [[932, 430], [844, 390], [812, 340], [667, 375], [568, 320], [390, 844], [320, 568]];
async function everySize(page, what, root) {
  await page.evaluate(() => (document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : null));
  const was = page.viewportSize();
  const bad = [];
  for (const wide of [false, true]) {
    await page.evaluate((wide) => (wide ? document.documentElement.style.setProperty('--fb', "'DejaVu Sans', Verdana, sans-serif") : document.documentElement.style.removeProperty('--fb')), wide);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await sleep(220);
      for (const b of await fits(page, root)) bad.push(`${width}×${height}${wide ? ' 宽字体' : ''} ${b}`);
      if (process.env.SHOTS && !wide) await shot(page, `${what}-${width}`);
    }
  }
  await page.evaluate(() => document.documentElement.style.removeProperty('--fb'));
  await page.setViewportSize(was);
  await sleep(200);
  check(`${what}：${SIZES.length} 种大小、两种字体，键都在、都点得到、字没切掉`, bad.length === 0, bad.slice(0, 6).join('；'));
}

try {
  // ---------------------------------------------------------------- 发出去
  const A = await device('小明');
  const a = await A.open('/hang-on/?render=0&level=table-03&fest=none&phone=1');
  await climb(a, 7);
  check('到顶以后有「让朋友来追」，最大的键还是「下一关」', (await text(a, '#chaseBtn')) === '让朋友来追' && (await text(a, '#nextBtn')) === '下一关');
  await everySize(a, '到顶的结算页', '#results');
  await a.locator('#chaseBtn').click();
  await a.locator('.namer').waitFor({ state: 'visible' });
  check('没起过名字：先问一句朋友看到的名字', true);
  await everySize(a, '起名字', '.namer');
  await a.locator('#chaseName').fill('小明');
  await a.locator('#chaseNameOk').click();
  await a.locator('#chaseSend').waitFor({ state: 'visible', timeout: 20000 });
  await everySize(a, '发出去的那一张', '.sheet.share-card');
  await a.locator('#chaseSend').click();
  await a.waitForFunction(() => window.shared.length > 0);
  const [sent] = await a.evaluate(() => window.shared);
  const id = /\/hang-on\/c\/([A-Z2-9]{8})\?from=friend$/.exec(sent.url)?.[1] ?? '';
  const t = (await api(`/${id}`)).body?.t;
  check('发出去的是链接，标题写着谁、几秒', !!id && new RegExp(`^小明 ${t.toFixed(1)} 秒到顶，来追我！$`).test(sent.title), `${sent.title} ${sent.url}`);
  await shot(a, 'send');
  const here = () => a.evaluate(() => [location.pathname + location.search, document.title]);
  const during = await here();
  await a.locator('.sheet > header > .disc').click();
  const later = await here();
  check('这张纸开着的时候，这一页的地址和标题就是那条链接（微信右上角转发的也是它），关上就换回来', during[0] === `/hang-on/c/${id}?from=friend` && during[1] === sent.title && /^\/hang-on\/\?/.test(later[0]) && later[1] === '抓紧了 · Hang On', `${during.join(' ')} → ${later.join(' ')}`);
  await a.locator('#chaseBtn').click();
  await a.locator('#chaseSend').waitFor({ state: 'visible', timeout: 20000 });
  await a.locator('#chaseSend').click();
  await a.waitForFunction(() => window.shared.length > 1);
  check('同一次再发一遍还是那条链接，不再问名字', (await a.evaluate(() => window.shared[1].url)) === sent.url);

  // ---------------------------------------------------------------- 链接是什么样
  const page = await fetch(`${BASE}/hang-on/c/${id.toLowerCase()}?from=friend`);
  const html = await page.text();
  check('发到聊天里：标题、说明、图都是他的', html.includes(`<title>小明 ${t.toFixed(1)} 秒到顶，来追我！</title>`) && /og:title" content="小明 /.test(html) && /og:image" content="[^"]+\/hang-on\/chase\.jpg"/.test(html) && page.headers.get('cache-control') === 'no-store');
  const pic = await fetch(`${BASE}/hang-on/chase.jpg`);
  check('那张图在', pic.status === 200 && (pic.headers.get('content-type') ?? '').startsWith('image/'));
  const whole = JSON.stringify((await api(`/${id}`)).body);
  const board = await a.evaluate(() => localStorage.getItem('hang-on:board-id'));
  check('给别人看的里面没有这台设备的随机号', !!board && !whole.includes(board) && !html.includes(board));
  check('乱交的不收，没有的编号说没有', (await api('', { level: 'x' })).status === 400 && (await api('', 'x'.repeat(200000))).status === 400 && (await api(`/${id}`, { t: 1 })).status === 400 && (await api('/AAAAAAAA')).status === 404 && (await api('/%3Cb%3E')).status !== 200);

  // ---------------------------------------------------------------- 点开就追
  const B = await device('阿花');
  const b = await B.open(`/hang-on/c/${id}?render=0&from=friend`);
  check('点开：就是那一关，卡片写着谁在等、几秒，大键是「开始追」', (await b.evaluate(() => hangOn.level.id)) === 'table-03' && /^小明 等你来追/.test(await text(b, '#levelCard .what')) && (await text(b, '#chaseTime')) === `${t.toFixed(1)} 秒到顶` && (await text(b, '#startBtn')) === '开始追');
  check('他的影子站在旁边', await b.evaluate(() => hangOn.stage.ghost?.stand === true && hangOn.stage.ghost.name === '小明' && hangOn.stage.ghost.p.body.x - hangOn.sim.players[0].body.x > 60));
  await everySize(b, '追他的大厅', '#home');
  await shot(b, 'lobby');
  await b.locator('#levelCard').click();
  await b.locator('.chase-board').waitFor({ state: 'visible' });
  check('点卡片看谁追过：现在只有他的影子', (await b.locator('.chase-rows li').count()) === 1);
  await everySize(b, '谁追过', '.sheet.chase-board');
  await b.locator('.sheet > header > .disc').click();
  // 慢一点：他先到顶
  await b.evaluate(() => (window.said = []) && new MutationObserver(() => window.said.push(document.getElementById('banner').textContent)).observe(document.getElementById('banner'), { childList: true, subtree: true, characterData: true }));
  await climb(b, t + 1.2);
  check('影子和自己一起出发，他先到顶了会说一声', (await b.evaluate(() => window.said.some((s) => /^小明 到顶了/.test(s)))) && (await b.evaluate(() => hangOn.stage.ghost?.rival === true)));
  await b.waitForFunction(() => !document.getElementById('chaseLine'), null, { timeout: 10000 });
  const row = (page) => page.evaluate(() => [...document.querySelectorAll('#deathList li')].map((l) => `${l.querySelector('.who').textContent}${l.classList.contains('me') ? '!' : ''}${l.classList.contains('ghosty') ? '*' : ''}`));
  const lost = await row(b);
  check('没追上：写差几秒，影子排前面，最大的键是「再追一次」', /^就差 \d\.\d 秒！$/.test(await text(b, '#winTitle')) && lost.length === 2 && lost[0] === '小明*' && lost[1].endsWith('!') && (await text(b, '#againBtn')) === '再追一次' && (await b.locator('#againBtn.big').count()) === 1, `${await text(b, '#winTitle')} ${lost.join('、')}`);
  await everySize(b, '没追上', '#results');
  await shot(b, 'lost');
  // 交成绩的时候断网：说没交上去，点一下再交
  await b.route('**/hang-on/api/chase/*', (r) => r.abort());
  await climb(b, Math.max(3.4, t - 2.5), '#againBtn');
  await b.locator('button#chaseLine').waitFor({ state: 'visible', timeout: 10000 });
  await b.unroute('**/hang-on/api/chase/*');
  check('断网：说成绩没交上去，点一下再交', /没交上去/.test(await text(b, '#chaseLine')));
  await b.locator('button#chaseLine').click();
  await b.waitForFunction(() => !document.getElementById('chaseLine'), null, { timeout: 10000 });
  const won = await row(b);
  check('追上了：自己排前面，最大的键是「回敬」', (await text(b, '#winTitle')) === '追上了！' && /^比小明快 \d\.\d 秒！$/.test(await text(b, '#versus')) && won[0].endsWith('!') && won[1] === '小明*' && (await text(b, '#chaseBtn')) === '回敬 小明', won.join('、'));
  await everySize(b, '追上了', '#results');
  await b.locator('#chaseRename').click();
  await b.locator('#chaseName').fill('阿花');
  await b.locator('#chaseNameOk').click();
  await b.waitForFunction(() => /^阿花/.test(document.querySelector('#deathList .me .who')?.textContent ?? ''));
  let after;
  for (let i = 0; i < 40 && after?.rows?.[0]?.name !== '阿花'; i++) {
    await sleep(100);
    after = (await api(`/${id}`)).body;
  }
  check('在榜上点自己改名字：一个人还是一行，成绩是最快的那次', after.rows.length === 1 && after.rows[0].name === '阿花' && after.rows[0].t < t && after.of === 1 && after.won === 1, JSON.stringify(after.rows.map((r) => [r.name, r.t])));
  await shot(b, 'won');
  await b.locator('#chaseBtn').click();
  await b.locator('#chaseSend').waitFor({ state: 'visible', timeout: 20000 });
  await b.locator('#chaseSend').click();
  await b.waitForFunction(() => window.shared.length > 0);
  const back = await b.evaluate(() => window.shared[0]);
  check('回敬：是阿花自己的影子，写着追上了谁', /^阿花 追上了 小明：\d\.\d 秒到顶，轮到你了！$/.test(back.title) && !back.url.includes(id), back.title);
  await shot(b, 'back');
  await b.locator('.sheet > header > .disc').click();

  // ---------------------------------------------------------------- 发的人回来
  const a2 = await A.open('/hang-on/?render=0&fest=none&phone=1');
  await a2.locator('#chaseNews').waitFor({ state: 'visible', timeout: 15000 });
  check('发的人回到大厅：有一条说谁追上他了', /^阿花 追上你了！快 \d\.\d 秒$/.test(await text(a2, '#chaseNews .tx')), await text(a2, '#chaseNews .tx'));
  check('没换过装的人，下回打开还是发出去的那一身', isDeepStrictEqual(await a2.evaluate(() => JSON.parse(localStorage.getItem('hang-on:look'))), (await api(`/${id}`)).body.look));
  await everySize(a2, '有人追过的大厅', '#home');
  await shot(a2, 'news');
  await a2.locator('#chaseNews').click();
  await a2.locator('.chase-board').waitFor({ state: 'visible' });
  check('点开看得到谁、几秒', (await a2.locator('.chase-rows li').count()) === 2 && (await text(a2, '.chase-rows li .who')) === '阿花');
  await everySize(a2, '谁追过我', '.sheet.chase-board');
  await a2.locator('#chaseResend').click();
  await a2.locator('#chaseSend').waitFor({ state: 'visible', timeout: 20000 });
  await a2.locator('#chaseSend').click();
  await a2.waitForFunction(() => window.shared.length > 0);
  check('再发给别人：还是那一条链接', (await a2.evaluate(() => window.shared[0].url)) === sent.url);
  await a2.locator('.sheet > header > .disc').click();
  check('看过就收起来', !(await a2.locator('#chaseNews').isVisible()));
  // 又有人追上了：去追回来
  await api(`/${id}`, { name: '大汤圆', look: {}, t: Math.max(3.1, t - 3), who: 'someone4567890123' });
  await a2.evaluate(() => sessionStorage.clear());
  await a2.reload();
  await a2.locator('#chaseNews').waitFor({ state: 'visible', timeout: 25000 });
  check('又来一个新的才又说，只说新来的', /^大汤圆 追上你了！/.test(await text(a2, '#chaseNews .tx')), await text(a2, '#chaseNews .tx'));
  await a2.locator('#chaseNews').click();
  check('被追上了：最大的键是「去追回来」', (await text(a2, '#chaseRun')) === '去追回来');
  await a2.locator('#chaseRun').click();
  await a2.waitForFunction(() => hangOn.level.id === 'table-03' && hangOn.home()?.menu.canStart, null, { timeout: 8000 });
  check('按了就到那一关，一个人闯', await a2.evaluate(() => hangOn.mode === 'climb' && hangOn.side === 'solo' && !hangOn.home().menu.chase));
  await a2.close();
  const a3 = await A.open(`/hang-on/c/${id}?render=0`);
  await sleep(3500);
  check('没有新的成绩就不再说；自己点开自己的链接写着是自己的', !(await a3.locator('#chaseNews').isVisible()) && (await text(a3, '#levelCard .what')) === '你发出去的影子' && (await text(a3, '#startBtn')) === '开始');
  await a3.close();

  // ---------------------------------------------------------------- 第一次玩的人
  const N = await device('头一回玩', { stored: { 'hang-on:taught': '0' } });
  const nb = await N.open(`/hang-on/c/${id}?render=0`);
  await nb.locator('#startBtn').click();
  await phase(nb, 'playing');
  await nb.locator('.coach').waitFor({ state: 'visible' });
  await nb.waitForFunction(() => hangOn.sim.time > 1.5, null, { timeout: 15000 });
  check('第一次玩：先教，他的影子在旁边等着', await nb.evaluate(() => hangOn.stage.ghost?.stand === true && Math.abs(hangOn.stage.ghost.p.body.x - hangOn.sim.players[0].body.x) > 60));
  await shot(nb, 'learning');
  await nb.locator('#coachSkip').click();
  await nb.waitForFunction(() => /开追/.test(document.getElementById('banner').textContent), null, { timeout: 8000 });
  check('会了：从头开追，钟从零开始，影子一起出发', await nb.waitForFunction(() => hangOn.sim.time > 0.2 && hangOn.sim.time < 3 && hangOn.stage.ghost?.rival && !hangOn.stage.ghost.stand, null, { timeout: 8000 }).then(() => true, () => false));
  await nb.close();

  // ---------------------------------------------------------------- 不想追、又来了人、链接过期、电脑
  const C = await device('路人');
  const c = await C.open(`/hang-on/c/${id}?render=0&fest=none`);
  const code = await c.evaluate(() => hangOn.link.code);
  const D = await device('第二个人', { stored: { 'hang-on:name': '大汤圆' } });
  const pad = await D.ctx.newPage();
  await pad.goto(`${BASE}/hang-on/pad/?render=0&code=${code}`);
  await c.waitForFunction(() => hangOn.home()?.menu.players === 2, null, { timeout: 20000 });
  check('又来了一个人：不追了，变回平常的大厅', await c.waitForFunction(() => !hangOn.home().menu.chase && !document.querySelector('.level-card.chase') && document.getElementById('chaseLeave').hidden, null, { timeout: 5000 }).then(() => true, () => false));
  await D.ctx.close();
  await c.close();
  const own = await C.open(`/hang-on/c/${id}?render=0&fest=none`);
  await own.locator('#chaseLeave').click();
  await own.waitForFunction(() => !document.querySelector('.level-card.chase'), null, { timeout: 5000 });
  await sleep(300);
  check('「自己玩」：还是这一关，没有影子了，地址也换回来', (await text(own, '#startBtn')) === '开始' && (await own.evaluate(() => hangOn.level.id === 'table-03' && !hangOn.stage.ghost && location.pathname === '/hang-on/')));
  const gone = await C.open('/hang-on/c/ZZZZZZZZ?render=0&fest=none');
  await gone.locator('.note.over').waitFor({ state: 'visible', timeout: 5000 });
  check('链接过期：说一声，照样能玩', /过期/.test(await text(gone, '.note.over')) && (await text(gone, '#startBtn')) === '开始' && (await gone.evaluate(() => location.pathname === '/hang-on/')));
  const P = await device('电脑', { w: 1440, h: 810, mobile: false, share: false });
  const pc = await P.open(`/hang-on/c/${id}?render=0`);
  await pc.waitForFunction(() => document.getElementById('startBtn').textContent === '开始追' && !document.getElementById('startBtn').disabled, null, { timeout: 10000 }).then(() => check('电脑上点开：键盘已经接好，直接能追', true), async () => check('电脑上点开：键盘已经接好，直接能追', false, await text(pc, '#startBtn')));
  await shot(pc, 'desktop');
  await climb(pc, 3.6);
  check('电脑上追完也有榜和「回敬」', (await pc.locator('#deathList li').count()) === 4 && (await text(pc, '#chaseBtn')) === '回敬 小明');
  await shot(pc, 'desktop-won');
  await pc.locator('#chaseBtn').click();
  await pc.locator('#chaseNameOk').click();
  await pc.locator('#chaseSend').waitFor({ state: 'visible', timeout: 20000 });
  const wideBad = [];
  for (const [width, height] of [[1440, 810], [1280, 720], [1024, 600], [1920, 1080]]) {
    await pc.setViewportSize({ width, height });
    await sleep(250);
    for (const b of await fits(pc, '.sheet.share-card')) wideBad.push(`${width}×${height} ${b}`);
  }
  check('电脑上没有系统的分享：键写「复制链接」，按了说复制好了，字都放得下', (await text(pc, '#chaseSend')) === '复制链接' && !wideBad.length && (await pc.locator('#chaseSend').click().then(() => sleep(400)).then(() => text(pc, '.card-note'))).length > 5, wideBad.join('；'));
  await shot(pc, 'desktop-send');

  // ---------------------------------------------------------------- 每日一关的结算：没有下一关，键最多的一页
  const E = await device('每日一关', { stored: { 'hang-on:name': '小明' } });
  const e = await E.open('/hang-on/?render=0&fest=none&daily=1');
  await climb(e, 5.5);
  await e.waitForFunction(() => document.getElementById('dailyBoardBtn'), null, { timeout: 10000 });
  check('每日一关到顶也能让朋友来追，最大的键是「再来一次」', (await text(e, '#againBtn')) === '再来一次' && (await e.locator('#againBtn.big').count()) === 1 && (await text(e, '#chaseBtn')) === '让朋友来追');
  await everySize(e, '每日一关的结算页', '#results');

  // ---------------------------------------------------------------- 长名字、八个人的榜、英文
  for (const [lang, long] of [['zh', '十二个字的名字真的很长啊'], ['en', 'WWWWWWWWWWWW']]) {
    const mine = (await api(`/${id}`)).body;
    const made = await api('', { level: 'table-03', v: mine.v, t: mine.t, cp: mine.cp, d: mine.d, name: long, look: mine.look, assist: true, who: `check${lang}${Math.random().toString(36).slice(2, 12).padEnd(10, 'x')}`, lang });
    for (let i = 0; i < 9; i++) await api(`/${made.body.id}`, { name: `${long.slice(0, 11)}${i}`, look: mine.look, t: 20 + i * 61, who: `runner${lang}${String(i).padStart(8, '0')}` });
    const L = await device(lang, { stored: { 'hang-on:name': long, 'hang-on:lang': lang } });
    const p = await L.open(`/hang-on/c/${made.body.id}?render=0&lang=${lang}`);
    await everySize(p, `${lang} 长名字的大厅`, '#home');
    await p.locator('#levelCard').click();
    await everySize(p, `${lang} 长名字的榜`, '.sheet.chase-board');
    await p.locator('.sheet > header > .disc').click();
    await climb(p, mine.t + 0.6);
    await everySize(p, `${lang} 长名字没追上`, '#results');
    await climb(p, Math.max(3.4, mine.t - 2), '#againBtn');
    await p.waitForFunction(() => !document.getElementById('chaseLine'), null, { timeout: 10000 });
    await everySize(p, `${lang} 长名字追上了`, '#results');
    await shot(p, `long-${lang}`);
    await p.locator('#chaseBtn').click();
    await p.locator('#chaseSend').waitFor({ state: 'visible', timeout: 20000 });
    await everySize(p, `${lang} 长名字回敬`, '.sheet.share-card');
    await shot(p, `long-card-${lang}`);
    await p.close();
    // 只有一个人来追过的：写着他的长名字
    const one = await api('', { level: 'table-03', v: mine.v, t: mine.t, cp: mine.cp, d: mine.d, name: long, look: mine.look, who: `owner${lang}xxxxxxxxxx`, lang });
    await api(`/${one.body.id}`, { name: long, look: mine.look, t: mine.t - 2, who: `chaser${lang}xxxxxxxxxx` });
    const O = await device(`${lang} 发的人`, { stored: { 'hang-on:name': long, 'hang-on:lang': lang, 'hang-on:sent': JSON.stringify([{ id: one.body.id, level: 'table-03', t: mine.t, at: Date.now(), seen: 0 }]) } });
    const o = await O.open(`/hang-on/?render=0&fest=none&lang=${lang}`);
    await o.locator('#chaseNews').waitFor({ state: 'visible', timeout: 15000 });
    await everySize(o, `${lang} 长名字的人来追过`, '#home');
    await shot(o, `news-${lang}`);
  }
  check('页面无脚本错误', errors.length === 0, errors.slice(0, 5).join(' | '));
} catch (error) {
  check('来追我走完', false, error.stack ?? String(error));
  for (const [i, c] of contexts.entries()) for (const p of c.pages()) await shot(p, `failure-${i}`).catch(() => {});
} finally {
  for (const c of contexts) await c.close().catch(() => {});
  await browser.close();
}
console.log(`chase-check: ${failures.length ? `FAIL (${failures.length})` : 'PASS'}; screenshots: ${out}`);
process.exitCode = failures.length ? 1 : 0;
