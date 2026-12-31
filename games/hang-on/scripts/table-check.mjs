#!/usr/bin/env node
// 联机桌和大屏（12-26 Steve 说的三样）：大屏没有声音要说一声、点一下就响；桌子的主人在手机上带大家一起回桌上；
// 玩到一半出去再回来，竖着拿的手机照样转过来，摇杆和手套不叠成一团。桌子那两页（/t/桌号、/tv/桌号）和房间服务器的 info
// 在这里都是假的；真的一整套走 site/scripts/hangon_table_check.py。
// 用法：另一个终端 npm run dev（先 npm run build），然后 npm run table-check。SHOTS=1 把画面画出来、每一步拍一张；ENGINE=webkit 用 Safari 的引擎。
import { BASE, fits, kit, phase, SIZES, sleep, unfull } from './check-kit.mjs';

const { check, shot, run, errors, browser, contexts } = await kit('table', { engine: process.env.ENGINE });
const DRAW = process.env.SHOTS ? '' : 'render=0&';
const T = 'T1';
/** 桌子现在怎么样（房间服务器的 /room/桌号/info）。 */
let table = { exists: true, game: 'hangon', host: 'Steve' };

/** 没人点过就不让响的浏览器：真的手机、电脑、电视都是这样，检查用的浏览器什么都让响。 */
const quietTillTapped = () => {
  let tapped = false;
  for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, (e) => void (e.isTrusted && (tapped = true)), { capture: true });
  const Real = window.AudioContext;
  window.AudioContext = class extends Real {
    constructor(o) {
      super(o);
      this.held = !tapped;
      if (this.held) void super.suspend();
    }
    get state() {
      return this.held ? 'suspended' : super.state;
    }
    resume() {
      if (!tapped) return new Promise(() => {});
      this.held = false;
      return super.resume();
    }
  };
};

/** 数一数这一页放过几声（window.notes）。 */
const countNotes = () => {
  window.notes = 0;
  for (const C of [AudioScheduledSourceNode, AudioBufferSourceNode]) {
    const real = C.prototype.start;
    C.prototype.start = function (...a) {
      // 开声音时塞进去的那一格空的不算
      if (!(this.buffer && this.buffer.length <= 1)) window.notes++;
      return real.apply(this, a);
    };
  }
};

async function open(who, url, { w = 393, h = 852, mobile = true, quiet = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'zh-CN', ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  contexts.push(ctx);
  await ctx.addInitScript((n) => {
    localStorage.setItem('hang-on:taught', '1');
    localStorage.setItem('hang-on:name', n);
  }, who);
  await ctx.addInitScript(countNotes);
  if (quiet) await ctx.addInitScript(quietTillTapped);
  await ctx.route('https://rooms.changle.ca/room/**', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(table) }));
  for (const at of ['t', 'tv']) await ctx.route(`${BASE}/${at}/${T}`, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><title>桌子</title><p>${at}</p>` }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  page.on('console', (m) => (m.text().includes('Content Security Policy') || m.text().includes('[hang-on]')) && errors.push(`${who}: ${m.text()}`));
  await page.goto(`${BASE}${url}`);
  return page;
}
const openRoom = async (o = {}) => (await (await fetch(`${BASE}/hang-on/api/rooms`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) })).json()).code;
/** 等到 fn 成立；等不到是 false。 */
const comes = (page, fn, arg = null, timeout = 8000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
const screenAt = async (code, o = {}) => {
  const p = await open('大屏', `/hang-on/?${DRAW}fest=none&level=table-01&phone=0&room=${code}&table=${T}`, { w: 1280, h: 720, mobile: false, ...o });
  await p.waitForFunction(() => window.hangOn?.link?.room && !document.getElementById('home').hidden, null, { timeout: 30000 });
  return p;
};
const padUrl = (code, host) => `/hang-on/pad/?code=${code}&auto=1&table=${T}${host ? '&host=1' : ''}`;
const padPhase = (page, want, timeout = 20000) => page.waitForFunction((w) => document.body.dataset.phase === w, want, { timeout });
const at = (page) => new URL(page.url()).pathname;
const goes = (page, path, timeout) => page.waitForURL((u) => u.pathname === path, { timeout }).then(() => true, () => false);
const over = (page, key = 'hangon.over') => page.evaluate((k) => sessionStorage.getItem(k), key);
const tip = (page) => page.locator('#soundAsk').innerText().catch(() => '');

/** 摇杆、两只手套、道具键：都在屏幕里，谁也不压着谁（圆的：圆心离得比两个半径加起来远；手套本来就挨着，容一点）。 */
const apart = (page) =>
  page.evaluate(() => {
    const bad = [];
    const at = ['.stick', '.grab:not(.r)', '.grab.r', '.itembtn'].flatMap((s) => {
      const e = document.querySelector(`#pad ${s}, #touch ${s}`);
      if (!e || !e.getClientRects().length) return [];
      const r = e.getBoundingClientRect();
      return [{ s, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }];
    });
    if (at.length < 3) return [`只有 ${at.length} 个键`];
    for (const a of at) if (a.x - a.r < -1 || a.y - a.r < -1 || a.x + a.r > innerWidth + 1 || a.y + a.r > innerHeight + 1) bad.push(`${a.s} 出了屏幕`);
    for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) if (Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * 0.9) bad.push(`${a.s} 压着 ${b.s}`);
    return bad;
  });
/** 开着的那张纸（或者整个大厅），在各种大小的屏幕上键都点得到。 */
async function sheetFits(page, what, root = '.sheet') {
  await unfull(page);
  const was = page.viewportSize();
  const bad = [];
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await sleep(220);
    for (const b of await fits(page, root)) bad.push(`${width}×${height} ${b}`);
    if (process.env.SHOTS) await shot(page, `${what}-${width}`);
  }
  await page.setViewportSize(was);
  await sleep(200);
  check(`${what}：${SIZES.length} 种大小，键都在、都点得到、字没切掉`, bad.length === 0, bad.slice(0, 6).join('；'));
}

await run('联机桌', async () => {
  // ---------------------------------------------------------------- 大屏的声音
  const code = await openRoom();
  const tv = await screenAt(code, { quiet: true });
  check('浏览器不让响：大屏上说一声，点一下全屏、开声音', await comes(tv, () => /点一下屏幕/.test(document.querySelector('#soundAsk:not([hidden])')?.textContent ?? '')), await tip(tv));
  check('……这时候真的没有声音', await tv.evaluate(() => !hangOn.sfx.ready));
  await shot(tv, '大屏-没声音');
  const steve = await open('Steve', padUrl(code, true));
  const mia = await open('Mia', padUrl(code, false));
  for (const p of [steve, mia]) await padPhase(p, 'lobby');
  await tv.waitForFunction(() => hangOn.home()?.menu.players === 2, null, { timeout: 15000 });

  check('桌子主人的手机上写着：去点一下大屏', await comes(steve, () => /大屏还没有声音/.test(document.querySelector('.home .why').textContent)));
  check('……别人的手机上不写', !/大屏还没有声音/.test(await mia.locator('.home .why').innerText()), await mia.locator('.home .why').innerText());
  await sheetFits(steve, '主人手机的大厅', '#home');
  await steve.locator('#settingsBtn').click();
  await steve.locator('.sheet').waitFor();
  check('手柄的设置里也写着：去点一下大屏', /大屏的声音[\s\S]*点一下大屏/.test(await steve.locator('.sheet').innerText()));
  await sheetFits(steve, '主人手机的设置');
  await steve.keyboard.press('Escape');
  await steve.locator('.sheet').waitFor({ state: 'detached' });

  // 点在哪儿都行：点场景中间
  await tv.mouse.click(640, 250);
  check('点一下屏幕：声音开了，那一条收了', (await comes(tv, () => hangOn.sfx.ready)) && (await comes(tv, () => document.getElementById('soundAsk').hidden)));
  check('……主人手机上那一句也收了', await comes(steve, () => !/大屏还没有声音/.test(document.querySelector('.home .why').textContent)));
  check('……真的有声音出来（大厅的音乐）', await tv.evaluate(async () => {
    const a = hangOn.sfx.audio();
    const ear = a.ctx.createAnalyser();
    ear.fftSize = 2048;
    a.bus.connect(ear);
    const buf = new Float32Array(2048);
    const t0 = performance.now();
    while (performance.now() - t0 < 6000) {
      ear.getFloatTimeDomainData(buf);
      if (buf.some((x) => Math.abs(x) > 0.005)) return true;
      await new Promise((r) => setTimeout(r, 40));
    }
    return false;
  }));
  if (await tv.evaluate(() => !!document.fullscreenEnabled)) check('……从桌子换过来丢了的全屏也回来了', await comes(tv, () => !!document.fullscreenElement));

  // 有大屏的时候手机一声不响（Steve 12-26「联机大屏模式下，只应该大屏有声音」），只有自己点的试听响
  await mia.locator('#meBtn').click();
  await mia.locator('.ward [data-tab="voice"]').click();
  await sleep(300);
  check('大屏在：手机上按键不出声', (await mia.evaluate(() => window.notes)) === 0, String(await mia.evaluate(() => window.notes)));
  await mia.locator('.ward .opt').nth(2).click();
  check('……换嗓子试听一下是响的', await comes(mia, () => window.notes > 0));
  await sleep(700);
  const heard = await mia.evaluate(() => window.notes);
  await mia.locator('.ward [data-tab="hat"]').click();
  await mia.locator('.ward .opt').nth(1).click();
  await sleep(300);
  check('……听完了还是不出声', (await mia.evaluate(() => window.notes)) === heard, `${heard} → ${await mia.evaluate(() => window.notes)}`);
  await mia.keyboard.press('Escape');
  await mia.locator('.sheet').waitFor({ state: 'detached' });

  // 手机上关、开大屏的声音
  await mia.locator('#settingsBtn').click();
  const row = mia.locator('.sheet .row-tog', { hasText: '大屏的声音' });
  await row.click();
  check('手机上关得掉大屏的声音，大屏上写着关了', await comes(tv, () => hangOn.sfx.muted && /声音关着/.test(document.getElementById('soundAsk').textContent)));
  await tv.locator('#soundAsk button').click();
  check('……大屏上点那一条就开了', (await comes(tv, () => !hangOn.sfx.muted && hangOn.sfx.ready)) && (await comes(mia, () => hangOnPad.menu.sound === 'on')));
  await mia.keyboard.press('Escape');

  // ---------------------------------------------------------------- 玩到一半出去再回来
  await steve.locator('#startBtn').click();
  for (const p of [steve, mia]) await padPhase(p, 'playing');
  check('开局：竖着拿的手机转过来了', await steve.evaluate(() => document.body.classList.contains('rot')));
  check('……摇杆和手套各在各的地方', (await apart(steve)).length === 0, (await apart(steve)).join('；'));
  await steve.reload();
  await padPhase(steve, 'playing');
  check('玩到一半这一页重开：回到这一局，画面还是转过来的', await comes(steve, () => document.body.classList.contains('rot')));
  check('……摇杆和手套没有叠成一团', (await apart(steve)).length === 0, (await apart(steve)).join('；'));
  await sleep(300);
  await shot(steve, '回来以后');
  await steve.evaluate(() => document.body.classList.remove('rot'));
  check('就算没转过来，键也不会叠成一团', (await apart(steve)).length === 0, (await apart(steve)).join('；'));
  await steve.evaluate(() => void dispatchEvent(new Event('focus')));
  check('切出去的时候系统把方向报错了：回来再看一眼，又转过来', await steve.evaluate(() => document.body.classList.contains('rot')));
  const pad = await open('平板', padUrl(code, false), { w: 820, h: 1180 });
  await padPhase(pad, 'playing');
  await sleep(200);
  check('平板竖着当手柄：不转，也不叠', (await pad.evaluate(() => !document.body.classList.contains('rot'))) && (await apart(pad)).length === 0, (await apart(pad)).join('；'));
  await pad.context().close();

  // ---------------------------------------------------------------- 回桌上：别的人只是自己走
  await mia.locator('#pauseBtn').click();
  const key = (p) => p.locator('.sheet #tableBtn');
  await key(mia).waitFor();
  check('别人的菜单：写着只有我回、大家接着玩', /我先回桌上[\s\S]*大家接着玩/.test(await key(mia).innerText()), await key(mia).innerText());
  await sheetFits(mia, '别人手机的菜单');
  await key(mia).click();
  check('……点一下就走，回到桌上', await goes(mia, `/t/${T}`, 5000));
  check('……这局照玩：大屏和主人都还在', (await tv.evaluate(() => hangOn.phase)) === 'playing' && at(steve) === '/hang-on/pad/' && !(await over(mia)));
  await mia.goto(`${BASE}${padUrl(code, false)}`);
  await padPhase(mia, 'playing');
  check('……再回来，还是这一局', await mia.evaluate(() => document.body.classList.contains('rot')));

  // ---------------------------------------------------------------- 回桌上：主人带大家一起回
  await steve.locator('#pauseBtn').click();
  await key(steve).waitFor();
  check('主人的菜单：写着大家一起回', /大家一起回桌上[\s\S]*大屏和手机都回去/.test(await key(steve).innerText()), await key(steve).innerText());
  await sheetFits(steve, '主人手机的菜单');
  await key(steve).click();
  check('……第一下只问一声', /再按一下/.test(await key(steve).innerText()) && (await tv.evaluate(() => hangOn.phase)) === 'playing');
  await shot(steve, '再按一下');
  check('……过一会儿没按就算了', await comes(steve, () => !/再按一下/.test(document.querySelector('.sheet #tableBtn').textContent), null, 5000));
  await key(steve).click();
  await key(steve).click();
  const [a, b, c] = await Promise.all([goes(tv, `/tv/${T}`, 8000), goes(steve, `/t/${T}`, 8000), goes(mia, `/t/${T}`, 8000)]);
  check('……再按一下：大屏、主人、别人的手机都回到桌上', a && b && c, [at(tv), at(steve), at(mia)].join(' '));
  check('……每一台都留了「这局完了」的记号，桌子看到就收桌', (await over(tv, 'hangon.over.tv')) === code && (await over(steve)) === code && (await over(mia)) === code);

  // ---------------------------------------------------------------- 大屏睡着了，主人照样回得去
  const code2 = await openRoom();
  await steve.goto(`${BASE}${padUrl(code2, true)}`);
  const tv2 = await screenAt(code2);
  check('让自己出声的浏览器：不用点就有声音，只说全屏', (await comes(tv2, () => hangOn.sfx.ready)) && !(await sleep(900)) && !/声音/.test(await tip(tv2)), await tip(tv2));
  await padPhase(steve, 'lobby');
  await steve.waitForFunction(() => !!document.querySelector('#home:not([hidden]) #tableBtn:not([hidden])'), null, { timeout: 15000 });
  await tv2.context().close();
  await steve.locator('#home #tableBtn').click();
  await steve.locator('#home #tableBtn').click();
  check('大屏关掉了：主人按「回桌上」，自己先回去收桌', (await goes(steve, `/t/${T}`, 6000)) && (await over(steve)) === code2);

  // ---------------------------------------------------------------- 主人一个人先回了桌子，在桌上「结束这局」
  const code3 = await openRoom();
  const tv3 = await screenAt(code3);
  await steve.goto(`${BASE}${padUrl(code3, true)}`);
  await mia.goto(`${BASE}${padUrl(code3, false)}`);
  for (const p of [steve, mia]) await padPhase(p, 'lobby');
  await sleep(5500);
  table = { exists: true, game: null, host: 'Kev' };
  await sleep(7500);
  check('主人还在玩，留在桌上的人收了桌：这边不散', at(tv3) === '/hang-on/' && at(mia) === '/hang-on/pad/');
  await steve.goto(`${BASE}/t/${T}`);
  table = { exists: true, game: null, host: 'Steve' };
  check('主人自己回了桌子、收了这局：大屏和别人几秒里跟着回', (await goes(tv3, `/tv/${T}`, 9000)) && (await goes(mia, `/t/${T}`, 6000)), `${at(tv3)} ${at(mia)}`);
  table = { exists: true, game: 'hangon', host: 'Steve' };

  // ---------------------------------------------------------------- 手机投到电视上当大屏，人还竖着拿
  const code5 = await openRoom();
  const cast = await screenAt(code5, { w: 393, h: 852, mobile: true, quiet: true });
  const level = () => {
    const f = document.getElementById('frame').getBoundingClientRect();
    return { k: f.width / f.height, wide: Math.round(f.width), rot: document.body.classList.contains('rot'), word: !document.getElementById('uprightWord').hidden };
  };
  const up = await cast.evaluate(level);
  check('手机当大屏、竖着拿：画面照横着的样子缩在中间，写着把手机横过来', Math.abs(up.k - 844 / 475) < 0.02 && up.wide === 393 && up.word && !up.rot, JSON.stringify(up));
  // （几块东西滑进来要一会儿）
  check('……二维码、关卡、开始都在，没有切掉', await comes(cast, () => ['.joinbox', '.level-card', '#startBtn', '.logo'].every((s) => {
    const f = document.getElementById('frame').getBoundingClientRect();
    const r = document.querySelector(`#home ${s}`).getBoundingClientRect();
    return r.width > 0 && r.left >= f.left - 1 && r.right <= f.right + 1 && r.top >= f.top - 1 && r.bottom <= f.bottom + 1;
  })));
  check('……没有声音也说一声，是照原来的大小说的', await comes(cast, () => (document.querySelector('#soundAsk:not([hidden]) button')?.getBoundingClientRect().height ?? 0) >= 48), await tip(cast));
  await shot(cast, '手机当大屏-竖着');
  await cast.touchscreen.tap(200, 760);
  check('……点一下就响', (await comes(cast, () => hangOn.sfx.ready)) && (await comes(cast, () => document.getElementById('soundAsk').hidden || document.getElementById('soundAsk').dataset.ask === 'full')));
  await steve.goto(`${BASE}${padUrl(code5, true)}`);
  await padPhase(steve, 'lobby');
  await cast.waitForFunction(() => hangOn.home()?.menu.canStart, null, { timeout: 15000 });
  await steve.locator('#startBtn').click();
  await phase(cast, 'playing');
  check('……开了局也不转（转了电视上就是横躺着的）', await cast.evaluate(() => !document.body.classList.contains('rot') && document.body.classList.contains('upright')));
  await unfull(cast);
  await cast.setViewportSize({ width: 852, height: 393 });
  check('……横过来就铺满', await comes(cast, () => {
    const f = document.getElementById('frame').getBoundingClientRect();
    return f.width === innerWidth && f.height === innerHeight && document.getElementById('uprightWord').hidden;
  }));
  await cast.context().close();

  // ---------------------------------------------------------------- 手机局：房主的手机竖着、玩到一半重开
  const code4 = await openRoom({ hostPlays: true });
  const ann = await open('Ann', `/hang-on/?${DRAW}fest=none&level=table-01&phone=1&room=${code4}&table=${T}`);
  await ann.waitForFunction(() => window.hangOn?.home()?.menu.canStart, null, { timeout: 30000 });
  check('手机局：声音不用另外说', !(await ann.locator('#soundAsk').count()));
  // （一个人玩的重新打开是回大厅，scripts/away-check.mjs；这里有朋友在，接着玩）
  const bo = await open('Bo', padUrl(code4, false));
  await ann.waitForFunction(() => hangOn.home()?.menu.players === 2 && hangOn.home().menu.canStart, null, { timeout: 20000 });
  await ann.locator('#startBtn').click();
  await phase(ann, 'playing');
  await ann.reload();
  await phase(ann, 'playing', 30000);
  check('手机局：房主玩到一半这一页重开，画面照样转过来、键不叠', (await comes(ann, () => document.body.classList.contains('rot'))) && (await apart(ann)).length === 0, (await apart(ann)).join('；'));
  for (const p of [ann, bo]) await p.context().close();

  // ---------------------------------------------------------------- 五个人的大厅：最窄的手机上「邀请」也点得到（以前压在派对夜底下、出了屏幕）
  const full = await openRoom();
  const wall = await screenAt(full);
  const five = [];
  for (const n of ['Steve', 'Mia', '长长的名字啊', 'Kev', 'Alexandra']) five.push(await open(n, padUrl(full, n === 'Steve')));
  await wall.waitForFunction(() => hangOn.home()?.menu.players === 5, null, { timeout: 20000 });
  await comes(five[0], () => hangOnPad.menu?.players === 5);
  await sheetFits(five[0], '五个人的大厅', '#home');
});
