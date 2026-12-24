#!/usr/bin/env node
// 追今天的第一名走一遍（12-24，src/today.ts）：第一名还空着，大厅里那一条说来占上，陪练带路，到顶戴上皇冠；
// 第二个人来，第一名戴着皇冠在旁边等，慢了写差几秒，超过他皇冠就换人；原来那个人回来看到被谁抢了，再抢回去。
// 改名字、断网、乱交的成绩、第一次玩的人、来了第二个人、电脑、长名字、英文、半夜换了一天，都走到。
// 用法：另一个终端 npm run dev（先 npm run build），然后 npm run daily-check。截图放在系统的临时目录。
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, climb, kit, phase, SIZES, sleep, text } from './check-kit.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { check, shot, device: plain, everySize, run } = await kit('daily');
const HZ = 12;
/** 服务器只收今天、昨天的成绩；页面上的日子可以随便调（哪天是哪一关是照日子算的），送出去的时候再换回今天。 */
const real = new Date(Date.now() - 7 * 3_600_000).toISOString().slice(0, 10);
const api = async (q, body) => {
  const r = await fetch(`${BASE}/hang-on/api/daily${q}`, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
/** 这台设备的日子调到哪天（中午），送给服务器的那几趟把日子换成真的今天。 */
const on = (day) => async (ctx) => {
  await ctx.addInitScript((day) => {
    const shift = Number(localStorage.getItem('check:shift') ?? 0);
    const off = Date.parse(`${day}T20:00:00Z`) + shift - Date.now();
    const D = Date;
    globalThis.Date = class extends D {
      constructor(...a) {
        if (a.length) super(...a);
        else super(D.now() + off + (window.later ?? 0));
      }
      static now() {
        return D.now() + off + (window.later ?? 0);
      }
    };
  }, day);
  await ctx.route('**/hang-on/api/daily*', async (route) => {
    const q = route.request();
    if (q.method() === 'POST') return route.continue({ postData: JSON.stringify({ ...q.postDataJSON(), day: real }) });
    const url = new URL(q.url());
    url.searchParams.set('day', real);
    return route.continue({ url: url.toString() });
  });
};
const guideOf = (id) => JSON.parse(readFileSync(join(root, `src/guides/${id}.json`), 'utf8'));
/** 陪练爬的那条路，一张一张的 [x, y]：照着它走，影子是一步步爬上去的，服务器才收。 */
function pathOf(id) {
  const d = Buffer.from(guideOf(id).d, 'base64');
  return Array.from({ length: Math.floor(d.length / 9) }, (_, i) => [d.readInt16BE(i * 9), d.readInt16BE(i * 9 + 2)]);
}
/** 哪天是哪一关：挑一关没有照钟走的机关、服务器上今天这一关还没有人的。 */
const DAYS = ['2026-12-28', '2026-12-25', '2026-12-29', '2027-01-01', '2027-01-05', '2026-12-27', '2027-01-07', '2026-12-31'];

await run('每日一关', async () => {
  let day = '';
  let level = '';
  for (const d of DAYS) {
    const T = await plain('问日子', { ready: on(d) });
    const t = await T.open('/hang-on/?render=0&fest=none&phone=1');
    const id = await t.evaluate(() => hangOn.home().menu.daily.id);
    await T.ctx.close();
    const b = (await api(`?day=${real}&level=${id}`)).body;
    if (!guideOf(id).stops.some((s) => s[4]) && !b.solo.length) {
      [day, level] = [d, id];
      break;
    }
  }
  if (!check('找得到一关今天还没有人上榜的', !!level, `${day} ${level}`)) return;
  const path = pathOf(level);
  const raw = guideOf(level).t;
  // 照着陪练的路走，最快也别快过他的一半多一点（服务器的那条线）
  const [slow, mid, fast] = [Math.max(9, raw * 1.1), Math.max(7.6, raw * 0.85), Math.max(6.2, raw * 0.7)];
  const device = (who, o = {}) => plain(who, { ready: on(day), ...o });
  const go = (page, seconds, key) => climb(page, seconds, { path, ...(key ? { key } : {}) });
  const rows = (page) => page.evaluate(() => [...document.querySelectorAll('#deathList li')].map((l) => `${l.querySelector('.rk').textContent} ${l.querySelector('.who').textContent}${l.classList.contains('me') ? '!' : ''}`));
  const settled = (page) => page.waitForFunction(() => !/正在交|Sending/.test(document.getElementById('chaseLine')?.textContent ?? ''), null, { timeout: 12000 });
  const hat = (page) => page.evaluate(() => hangOn.stage.styles[0].look.hat);
  /** 等到头上是这一顶：换了关，人要等新的一关搭好才换过来（慢的机器上要一会儿）。 */
  const wears = (page, want) => page.waitForFunction((want) => hangOn.stage.styles[0].look.hat === want, want, { timeout: 8000 }).then(() => true, () => false);
  /** 结算页刚出来的时候，自己那一行、底下那一句在不在看得见的地方；榜上露出来几行。 */
  const inView = (page) =>
    page.evaluate(() => {
      const box = document.querySelector('.res-side').getBoundingClientRect();
      const inside = (r, b) => r.top >= b.top - 1 && r.bottom <= b.bottom + 1 && r.left >= b.left - 1 && r.right <= b.right + 1;
      const li = [...document.querySelectorAll('#deathList li')];
      const note = document.getElementById('chaseLine')?.getBoundingClientRect();
      return { own: li.some((l) => l.classList.contains('me') && inside(l.getBoundingClientRect(), box)), note: !note || inside(note, { top: 0, left: 0, right: innerWidth, bottom: innerHeight }), rows: li.filter((l) => inside(l.getBoundingClientRect(), box)).length };
    });

  // ---------------------------------------------------------------- 第一名还空着
  // 头一回打开随便给的一身可能正好戴着皇冠，看不出摘没摘：给他一顶毛线帽
  const A = await device('小明', { stored: { 'hang-on:look': JSON.stringify({ hat: 'beanie', glasses: 'none', eyes: 'round', face: 'none', arms: 'noodle', voice: 'auto' }) } });
  const a = await A.open('/hang-on/?render=0&fest=none&phone=1');
  await a.waitForFunction(() => /空着/.test(document.querySelector('#todayStrip .tx')?.textContent ?? ''), null, { timeout: 10000 });
  check('平常的大厅：卡片上面一条说今天的第一名还空着，右上角就不再放一个', (await a.locator('#todayStrip').isVisible()) && !(await a.locator('#dailyBtn').isVisible()));
  await everySize(a, '第一名还空着的大厅', '#home');
  await a.locator('#levelCard').click();
  await a.locator('#mapDaily').waitFor({ state: 'visible' });
  check('地图上那一格也写着', /第一名还空着/.test(await text(a, '#mapDaily')));
  await a.locator('.sheet > header > .disc').click();
  await a.locator('#todayStrip').click();
  await a.waitForFunction((id) => hangOn.level.id === id && hangOn.home()?.menu.canStart, level, { timeout: 8000 });
  await a.waitForFunction(() => hangOn.stage.ghost?.stand, null, { timeout: 8000 });
  check('点了就到今天这一关：写着还没人上榜，陪练站在旁边', (await text(a, '#levelCard .what')) === '今天还没人上榜' && (await a.evaluate(() => hangOn.stage.ghost.name)) === '陪练' && (await text(a, '#startBtn')) === '开始');
  await everySize(a, '还没人上榜的每日一关', '#home');
  await shot(a, 'empty');
  await a.locator('#startBtn').click();
  await phase(a, 'playing');
  await a.waitForFunction(() => hangOn.stage.ghost?.stand && hangOn.sim.time > 1, null, { timeout: 25000 });
  const waits = await a.evaluate(() => hangOn.stage.ghost.p.body.x - hangOn.sim.players[0].body.x);
  check('陪练走到前面一处，停下来等', waits > 100, `在前面 ${Math.round(waits)}`);
  await a.evaluate(() => hangOn.link.act({ type: 'LOBBY' }));
  await phase(a, 'lobby');
  await a.waitForFunction(() => hangOn.home()?.menu.canStart, null, { timeout: 8000 });
  await a.evaluate(() => (window.said = []) && new MutationObserver(() => window.said.push(document.getElementById('banner').textContent)).observe(document.getElementById('banner'), { childList: true, subtree: true, characterData: true }));
  await go(a, slow);
  await settled(a);
  check('第一个到顶：今天你第一，皇冠戴上，最大的键是叫朋友来抢', (await text(a, '#winTitle')) === '今天你第一！' && (await a.locator('#winTitle .crown').count()) === 1 && (await wears(a, 'crown')) && (await text(a, '#chaseBtn')) === '叫朋友来抢' && (await a.evaluate(() => window.said.includes('皇冠是你的了！'))), `${await text(a, '#winTitle')} ${await rows(a)}`);
  check('没起过名字的不叫「房主」', !/房主/.test((await rows(a)).join()) && (await rows(a)).length === 1);
  await everySize(a, '坐上第一名的结算页', '#results');
  await shot(a, 'first');
  await a.locator('#todayRename').click();
  await a.locator('#chaseName').fill('小明');
  await a.locator('#chaseNameOk').click();
  let kept;
  for (let i = 0; i < 40 && kept?.solo?.[0]?.names[0] !== '小明'; i++) {
    await sleep(100);
    kept = (await api(`?day=${real}&level=${level}&first=1`)).body;
  }
  const ta = kept.solo[0].seconds;
  check('在榜上点自己改名字：还是一行、还是那个成绩', kept.solo.length === 1 && kept.solo[0].names[0] === '小明' && ta >= slow, JSON.stringify(kept.solo.map((e) => [e.names[0], e.seconds])));
  const who = await a.evaluate(() => localStorage.getItem('hang-on:board-id'));
  check('榜上带着他的样子、他那一次的影子，没有这台设备的随机号', !!kept.solo[0].look && kept.first?.d.length > 500 && !JSON.stringify(kept).includes(who));
  await a.locator('#dailyBoardBtn').click();
  await a.locator('.sheet.board .faces li').waitFor({ state: 'visible', timeout: 8000 });
  await everySize(a, '今天的排行榜', '.sheet.board');
  await shot(a, 'board');
  await a.locator('.sheet > header > .disc').click();
  await a.locator('#lobbyBtn2').click();
  await phase(a, 'lobby');
  await a.waitForFunction(() => /今天你第一/.test(document.querySelector('#levelCard .what')?.textContent ?? ''), null, { timeout: 8000 });
  check('回到大厅：卡片写着你第一，头上戴着皇冠，旁边没有别人', (await hat(a)) === 'crown' && (await a.evaluate(() => !hangOn.stage.ghost)));
  await everySize(a, '自己是第一名的大厅', '#home');
  await a.locator('#chaseLeave').click();
  await a.waitForFunction((id) => hangOn.level.id !== id, level, { timeout: 8000 });
  const mine = await a.waitForFunction(() => !document.getElementById('todayStrip').hidden && /你是今天的第一名/.test(document.querySelector('#todayStrip .tx').textContent), null, { timeout: 8000 }).then(() => true, () => false);
  check('「别的关」：回到平常的大厅，换回自己的帽子，那一条说你是第一名', (await wears(a, 'beanie')) && mine, `${await hat(a)} ${await text(a, '#todayStrip .tx')}`);
  await a.close();

  // ---------------------------------------------------------------- 第二个人来追
  const B = await device('阿花', { stored: { 'hang-on:name': '阿花' } });
  const b = await B.open('/hang-on/?render=0&fest=none&phone=1');
  await b.waitForFunction(() => /^今天的第一名小明$/.test(document.querySelector('#todayStrip .tx')?.textContent ?? ''), null, { timeout: 10000 });
  check('后来的人：那一条写着第一名是谁、几秒', (await text(b, '#todayStrip .t')) === `${ta.toFixed(1)} 秒`, await text(b, '#todayStrip'));
  await everySize(b, '有第一名的大厅', '#home');
  // 四个字的名字在哪种手机上都看得全（734×343 是 iPhone 15 Pro 的 Safari 横着拿）
  const cut = [];
  for (const [width, height] of [[734, 343], ...SIZES]) {
    await b.setViewportSize({ width, height });
    await sleep(200);
    const o = await b.evaluate(() => {
      const el = document.querySelector('#todayStrip .tx b');
      const was = el.textContent;
      el.textContent = '芝麻汤圆';
      const r = { need: el.scrollWidth, has: el.clientWidth };
      el.textContent = was;
      return r;
    });
    if (o.need > o.has) cut.push(`${width}×${height} ${JSON.stringify(o)}`);
  }
  await b.setViewportSize({ width: 844, height: 390 });
  check('四个字的名字，哪种大小的手机上都看得全', !cut.length, cut.join('；'));
  await b.locator('#todayStrip').click();
  await b.waitForFunction(() => hangOn.stage.ghost?.stand && hangOn.home()?.menu.canStart, null, { timeout: 10000 });
  check('他戴着皇冠站在旁边，大键是「开始追」', await b.evaluate(() => hangOn.stage.ghost.name === '小明' && hangOn.stage.ghost.look.hat === 'crown' && document.getElementById('startBtn').textContent === '开始追'));
  await everySize(b, '追第一名的大厅', '#home');
  await shot(b, 'chase');
  await go(b, ta + 1.4);
  await settled(b);
  const lost = await rows(b);
  check('没追上：写差几秒、第几名，最大的键是「再追一次」', /^就差 \d\.\d+ 秒！$/.test(await text(b, '#winTitle')) && lost[0] === '1 小明' && lost[1] === '2 阿花!' && (await b.locator('#againBtn.big').count()) === 1 && (await text(b, '#versus')) === '今天第 2 名，一共 2 个人', `${await text(b, '#winTitle')} ${lost.join('、')}`);
  check('比他慢的影子没有往服务器上传', (await api(`?day=${real}&level=${level}&first=1`)).body.first.d === kept.first.d);
  await everySize(b, '没追上第一名', '#results');
  await shot(b, 'lost');
  // 断网
  await b.route('**/hang-on/api/daily*', (r) => (r.request().method() === 'POST' ? r.abort() : r.fallback()));
  await go(b, mid, '#againBtn');
  await b.locator('button#chaseLine').waitFor({ state: 'visible', timeout: 12000 });
  await b.unroute('**/hang-on/api/daily*');
  check('断网：说没交上去，还不说是第一名', /没交上去/.test(await text(b, '#chaseLine')) && (await text(b, '#winTitle')) === '追上了！' && (await hat(b)) !== 'crown');
  await everySize(b, '没交上去的结算页', '#results');
  await b.locator('button#chaseLine').click();
  await b.waitForFunction(() => document.getElementById('winTitle').textContent === '今天你第一！', null, { timeout: 10000 });
  check('点一下再交：超过他，皇冠换到自己头上', /^比小明快 \d\.\d+ 秒！$/.test(await text(b, '#versus')) && (await rows(b))[0] === '1 阿花!' && (await wears(b, 'crown')), (await rows(b)).join('、'));
  await shot(b, 'taken');
  const now = (await api(`?day=${real}&level=${level}&first=1`)).body;
  check('服务器上的影子也换成了她的', now.solo[0].names[0] === '阿花' && now.first.d !== kept.first.d && now.first.at === now.solo[0].at);
  await b.close();

  // ---------------------------------------------------------------- 原来的第一名回来
  const a2 = await A.open('/hang-on/?render=0&fest=none&phone=1');
  await a2.waitForFunction(() => /被抢走了/.test(document.querySelector('#todayStrip .tx')?.textContent ?? ''), null, { timeout: 10000 });
  check('被抢走的人一回来就看到：是谁、快几秒', /^你的第一名被抢走了阿花$/.test(await text(a2, '#todayStrip .tx')) && /^快 \d\.\d+ 秒$/.test(await text(a2, '#todayStrip .t')), await text(a2, '#todayStrip'));
  await everySize(a2, '被抢走了的大厅', '#home');
  await shot(a2, 'dethroned');
  await a2.locator('#todayStrip').click();
  await a2.waitForFunction(() => hangOn.stage.ghost?.name === '阿花' && hangOn.home()?.menu.canStart, null, { timeout: 10000 });
  await go(a2, fast);
  await settled(a2);
  check('再抢回来', (await text(a2, '#winTitle')) === '今天你第一！', (await rows(a2)).join('、'));
  await a2.locator('#chaseBtn').click();
  await a2.locator('#chaseSend').waitFor({ state: 'visible', timeout: 20000 });
  await a2.locator('#chaseSend').click();
  await a2.waitForFunction(() => window.shared.length > 0);
  check('叫朋友来抢：发出去的是来追我的链接', /\/hang-on\/c\/[A-Z2-9]{8}\?from=friend$/.test(await a2.evaluate(() => window.shared[0].url)), await a2.evaluate(() => window.shared[0].title));
  await a2.close();

  // ---------------------------------------------------------------- 乱交的不收
  const best = (await api(`?day=${real}&level=${level}&first=1`)).body;
  const fake = { day: real, level, players: 1, seconds: fast - 1, falls: 0, names: ['作弊'], who: 'cheater123456789' };
  const v = guideOf(level).v;
  const jump = Buffer.alloc(Math.round(fake.seconds * HZ) * 9);
  for (let i = 0; i < jump.length / 9; i++) {
    const p = i < 20 ? path[0] : path.at(-1);
    jump.writeInt16BE(p[0], i * 9);
    jump.writeInt16BE(p[1], i * 9 + 2);
  }
  const jumped = await api('', { ...fake, climb: { v, cp: [], d: jump.toString('base64') } });
  const quick = await api('', { ...fake, seconds: 5.01, level: 'kitchen-26' });
  check('影子是跳过去的、快得不可能的，不收，榜一个字没动', jumped.status === 422 && quick.status === 422 && JSON.stringify((await api(`?day=${real}&level=${level}&first=1`)).body) === JSON.stringify(best), `${jumped.status} ${quick.status}`);
  check('不是成绩的不收', (await api('', { day: real })).status === 400 && (await api('', { ...fake, day: '2020-01-01' })).status === 400);

  // ---------------------------------------------------------------- 第一次玩的人、来了第二个人、断网打开
  const N = await device('头一回玩', { stored: { 'hang-on:taught': '0' } });
  const n = await N.open('/hang-on/?render=0&fest=none&phone=1');
  await sleep(1500);
  check('第一次玩的人：大厅里不多放一条，右上角的每日一关还在', !(await n.locator('#todayStrip').isVisible()) && (await n.locator('#dailyBtn').isVisible()));
  await n.locator('#dailyBtn').click();
  await n.waitForFunction(() => hangOn.stage.ghost?.stand && hangOn.home()?.menu.canStart, null, { timeout: 10000 });
  await n.locator('#startBtn').click();
  await phase(n, 'playing');
  await n.locator('.coach').waitFor({ state: 'visible' });
  check('从那儿进来的：先教，第一名在旁边等着', await n.waitForFunction(() => hangOn.sim.time > 1 && hangOn.stage.ghost?.stand && hangOn.stage.ghost.name === '小明', null, { timeout: 10000 }).then(() => true, () => false));
  await n.close();
  const C = await device('房主', { stored: { 'hang-on:name': '芝麻' } });
  const c = await C.open('/hang-on/?render=0&fest=none&phone=1&daily=1');
  await c.waitForFunction(() => hangOn.stage.ghost?.stand, null, { timeout: 10000 });
  const code = await c.evaluate(() => hangOn.link.code);
  const D = await device('第二个人', { stored: { 'hang-on:name': '大汤圆' } });
  const pad = await D.ctx.newPage();
  await pad.goto(`${BASE}/hang-on/pad/?render=0&code=${code}`);
  await c.waitForFunction(() => hangOn.home()?.menu.players === 2, null, { timeout: 20000 });
  check('又来了一个人：变回几个人一起的每日一关，不追谁', await c.waitForFunction(() => !hangOn.home().menu.daily.today && !hangOn.stage.ghost && document.getElementById('chaseLeave').hidden && !document.getElementById('dailyBtn').hidden, null, { timeout: 5000 }).then(() => true, () => false));
  await D.ctx.close();
  await c.close();
  const F = await device('断网', { ready: async (ctx) => (await on(day)(ctx), await ctx.route('**/hang-on/api/daily*', (r) => r.abort())) });
  const f = await F.open('/hang-on/?render=0&fest=none&phone=1&daily=1');
  check('问不到榜：陪练照样带路，照样能开始', await f.waitForFunction(() => hangOn.stage.ghost?.name === '陪练' && !document.getElementById('startBtn').disabled, null, { timeout: 10000 }).then(() => true, () => false));
  await everySize(f, '问不到榜的每日一关', '#home');
  await f.close();

  // ---------------------------------------------------------------- 电脑
  const P = await device('电脑', { w: 1440, h: 810, mobile: false, share: false, stored: { 'hang-on:name': '键盘侠' } });
  const pc = await P.open('/hang-on/?render=0&fest=none');
  check('电脑上还没人的时候：没有那一条，右上角的每日一关在', !(await pc.locator('#todayStrip').isVisible()) && (await pc.locator('#dailyBtn').isVisible()));
  await pc.locator('#startBtn').click();
  await pc.waitForFunction(() => hangOn.home()?.menu.players === 1, null, { timeout: 8000 });
  await pc.locator('#todayStrip').waitFor({ state: 'visible', timeout: 8000 });
  await shot(pc, 'desktop');
  await pc.locator('#todayStrip').click();
  await pc.waitForFunction(() => hangOn.stage.ghost?.stand && hangOn.home()?.menu.canStart, null, { timeout: 10000 });
  await go(pc, slow + 3);
  await settled(pc);
  check('键盘加入以后有那一条，点了就能追，跑完有榜', /^差? ?|^就差/.test(await text(pc, '#winTitle')) && (await rows(pc)).at(-1).endsWith('!'), `${await text(pc, '#winTitle')} ${(await rows(pc)).join('、')}`);
  await shot(pc, 'desktop-lost');
  await pc.close();

  // ---------------------------------------------------------------- 长名字、排在后面、英文
  const long = { zh: '十二个字的名字真的很长啊', en: 'WWWWWWWWWWWW' };
  for (const lang of ['zh', 'en']) {
    const names = [long[lang], `${long[lang].slice(0, 11)}2`, '小明', `${long[lang].slice(0, 11)}4`, `${long[lang].slice(0, 11)}5`];
    const solo = names.map((x, i) => ({ names: [x], players: 1, seconds: 61.2 + i * 61, falls: 12, assist: true, at: i + 1, look: kept.solo[0].look }));
    const L = await plain(lang, {
      stored: { 'hang-on:name': long[lang], 'hang-on:lang': lang, 'hang-on:king': JSON.stringify({ day, level, t: 75.4 }) },
      ready: async (ctx) => {
        await on(day)(ctx);
        await ctx.route('**/hang-on/api/daily*', (r) => {
          if (r.request().method() === 'GET') return r.fulfill({ json: { day, level, solo, multi: solo.map((e) => ({ ...e, players: 3, names: [e.names[0], e.names[0], e.names[0]] })), count: { solo: 48, multi: 5 }, mine: { solo: null, multi: null }, first: { at: 1, v, cp: guideOf(level).cp, d: guideOf(level).d } } });
          const q = r.request().postDataJSON();
          return r.fulfill({ json: { side: 'solo', rank: 37, of: 49, best: true, solo, fastest: q.seconds } });
        });
      },
    });
    const p = await L.open(`/hang-on/?render=0&fest=none&phone=1&lang=${lang}`);
    await p.waitForFunction(() => document.querySelector('.today-news.taken'), null, { timeout: 10000 });
    await everySize(p, `${lang} 长名字抢走了第一`, '#home');
    await p.locator('#todayStrip').click();
    await p.waitForFunction(() => hangOn.stage.ghost?.stand && hangOn.home()?.menu.canStart, null, { timeout: 10000 });
    await everySize(p, `${lang} 追长名字的第一名`, '#home');
    await go(p, slow + 4);
    await settled(p);
    check(`${lang} 排在后面的：榜上最后一行是自己，写着真名次`, (await rows(p)).length === 3 && (await rows(p))[2].startsWith('37 '), (await rows(p)).join('、'));
    await everySize(p, `${lang} 排在后面的结算页`, '#results');
    await shot(p, `long-${lang}`);
    // 最小的手机上再跑一次：榜放不下三行也滚到看得见自己
    await p.setViewportSize({ width: 568, height: 320 });
    await go(p, fast, '#againBtn');
    await settled(p);
    const small = await inView(p);
    check(`${lang} 最小的手机上，自己那一行、底下那一句一出来就看得见`, small.own && small.note && small.rows >= 2, JSON.stringify(small));
    await shot(p, `long-small-${lang}`);
    await p.setViewportSize({ width: 844, height: 390 });
    await p.locator('#dailyBoardBtn').click();
    await p.locator('.sheet.board .faces li').first().waitFor({ state: 'visible', timeout: 8000 });
    await everySize(p, `${lang} 长名字的排行榜`, '.sheet.board');
    await shot(p, `long-board-${lang}`);
    await p.close();
  }

  // ---------------------------------------------------------------- 留着没关，过了半夜
  const M = await device('没关', { stored: { 'hang-on:name': '夜猫子' } });
  const m = await M.open('/hang-on/?render=0&fest=none&phone=1');
  const before = await m.evaluate(() => hangOn.home().menu.daily.day);
  await m.evaluate(() => {
    localStorage.setItem('check:shift', String(86_400_000));
    window.later = 86_400_000;
    window.old = true;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await m.waitForFunction(() => !window.old && window.hangOn?.home?.(), null, { timeout: 20000 });
  const after = await m.evaluate(() => hangOn.home().menu.daily);
  check('第二天才又看它：重新打开，换成新的一关', before === day && after.day > day && after.id !== level, `${before} ${level} → ${after.day} ${after.id}`);
  await m.close();
});
