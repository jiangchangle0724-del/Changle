#!/usr/bin/env node
// 派对夜走一晚（12-23，src/party.ts）：房主一部手机、加入的两部手机，五局打到底，每局把钟拨到快到点，
// 看记分板、皇冠、领奖台在每部手机上都对得上，各种大小的屏幕上键都点得到；打到一半回大厅能接着打。再在电视上看一局。
// 手机上记着名字，扫了码就自己进房间，不用按「进去玩」。
// 用法：另一个终端 npm run dev（先 npm run build），然后 npm run party-check。截图放在系统的临时目录。
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8787';
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(BASE).hostname), 'Use the local npm run dev server.');
const pw = await import(process.env.PLAYWRIGHT ?? 'playwright');
const { chromium } = pw.default ?? pw;
const out = await mkdtemp(join(tmpdir(), 'hang-on-party-'));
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
async function open(name, url, w, h, mobile = true) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  contexts.push(ctx);
  await ctx.addInitScript((n) => {
    localStorage.setItem('hang-on:taught', '1');
    localStorage.setItem('hang-on:name', n);
  }, name);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => (m.text().includes('Content Security Policy') || m.text().includes('[hang-on]')) && errors.push(`${name}: ${m.text()}`));
  await page.goto(`${BASE}${url}`);
  return page;
}
const ready = (page) => page.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot'), null, { timeout: 30000 });
const phase = (host, want, timeout = 20000) => host.waitForFunction((w) => hangOn.phase === w, want, { timeout });

/** 这一屏的键都在屏幕里、没被挡住、够大；锅（记分板）、领奖台没有被挤没。 */
const fits = (page) =>
  page.evaluate(() => {
    const bad = [];
    const keys = [...document.querySelectorAll('#results button')].filter((b) => b.offsetParent);
    for (const b of keys) {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button');
      if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push(`${b.id} 出了屏幕`);
      else if (hit !== b) bad.push(`${b.id} 被挡住`);
      if (Math.min(r.width, r.height) < 43.5) bad.push(`${b.id} 太小 ${Math.round(Math.min(r.width, r.height))}`);
    }
    const pot = document.querySelector('#results .pot, #results .hall')?.getBoundingClientRect();
    if (!pot || Math.min(pot.width, pot.height) < 130) bad.push(`锅只剩 ${Math.round(pot?.width ?? 0)}×${Math.round(pot?.height ?? 0)}`);
    const nx = document.querySelector('#results .nx');
    if (nx && nx.scrollHeight > nx.clientHeight + 2) bad.push(`下一局的卡片切掉了 ${nx.scrollHeight - nx.clientHeight}`);
    const h2 = document.querySelector('#results h2')?.getBoundingClientRect();
    if (!h2 || h2.top < 0 || h2.right > innerWidth + 1) bad.push('标题出了屏幕');
    return bad;
  });
/** 手机局一开局就进全屏：先退出来，才改得了窗口大小。 */
async function resize(page, size) {
  await page.evaluate(() => (document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : null));
  await sleep(150);
  await page.setViewportSize(size);
}
const SIZES = [[844, 390], [812, 340], [750, 342], [667, 375], [568, 320]];
async function everySize(page, what) {
  const was = page.viewportSize();
  const bad = [];
  for (const [width, height] of SIZES) {
    await resize(page, { width, height });
    await sleep(250);
    for (const b of await fits(page)) bad.push(`${width}×${height} ${b}`);
  }
  await resize(page, was);
  check(`${what}：${SIZES.length} 种大小的手机上，键都在、都点得到`, bad.length === 0, bad.slice(0, 4).join('；'));
}
/** 这一局快到点了；最好的是第 best 个人。 */
const hurry = (host, best) =>
  host.evaluate((best) => {
    const s = hangOn.sim;
    const n = s.players.length;
    if (s.rain) {
      for (let i = 0; i < n; i++) s.rain.caught[i] = i === best ? 9 : i + 1;
      s.rain.left = 0.3;
    } else if (hangOn.mode === 'last') {
      for (let i = 0; i < n; i++) if (i !== best) s.teleport(i, 640, 1200 + i * 40);
    } else {
      if (s.gold) s.gold.holdT[best] = 6;
      else s.teleport(best, s.level.checkpoints[0].x, s.level.checkpoints[0].y);
      setTimeout(() => (s.time = hangOn.mode === 'climb' ? 179.7 : hangOn.mode === 'race' ? 149.7 : 74.7), 200);
    }
    return hangOn.mode;
  }, best);
/** 记分板爬完了：每个人几分（照页面上画的念）。 */
const totals = (page) => page.evaluate(() => [...document.querySelectorAll('#results .nd')].map((li) => Number(li.querySelector('.tot').textContent)));
const booked = (host) => host.evaluate(() => hangOnParty().rows.map((r) => (r.head ?? 0) + r.got.reduce((a, b) => a + (b ?? 0), 0)));

try {
  const host = await open('房主', '/hang-on/?render=0&lang=zh&phone=1&fest=none', 844, 390);
  await ready(host);
  await host.evaluate(() => (window.hangOnParty = () => hangOn.party));
  check('一个人的时候没有「派对夜」这个键', !(await host.locator('#partyBtn').isVisible()));
  const code = await host.evaluate(() => hangOn.link.code);
  const pads = [await open('小糯米', `/hang-on/pad/?render=0&lang=zh&code=${code}`, 750, 342), await open('Dumpling', `/hang-on/pad/?render=0&lang=en&code=${code}`, 667, 375)];
  await host.waitForFunction(() => hangOn.peers().filter((p) => p.connected).length === 2, null, { timeout: 20000 });
  for (const p of [host, ...pads]) await p.locator('#partyBtn').waitFor({ state: 'visible', timeout: 10000 });
  check('来了人：每部手机的「开始」旁边都有「派对夜」', true);
  await pads[0].locator('#partyBtn').tap();
  for (const p of [host, ...pads]) await p.locator('.level-card.night').waitFor({ state: 'visible', timeout: 8000 });
  check('谁按都行：三部手机的卡片都换成派对夜，排着五局', (await Promise.all([host, ...pads].map((p) => p.locator('.level-card .plate').count()))).every((n) => n === 5));
  await shot(host, 'lobby');
  const kinds = await host.evaluate(() => hangOnParty().rounds.map((r) => r.kind));
  check('先接红包、压轴比谁先，五样各一局', kinds[0] === 'rain' && kinds[2] === 'climb' && kinds[4] === 'race' && new Set(kinds).size === 5, kinds.join(' '));
  await host.waitForFunction(() => hangOn.home()?.menu.canStart, null, { timeout: 10000 });
  await pads[1].locator('#startBtn').tap();
  for (let n = 1; n <= 5; n++) {
    await phase(host, 'countdown');
    if (n === 1) {
      const label = (p) => p.locator('#countLevel').textContent();
      await pads[0].waitForFunction(() => /接红包/.test(document.getElementById('countLevel').textContent ?? ''), null, { timeout: 5000 }).catch(() => undefined);
      check('倒数写着第几局、玩什么，手机上和房主一样', (await label(host)) === '第 1 局 · 接红包' && (await label(pads[0])) === '第 1 局 · 接红包', await label(pads[0]));
    }
    await phase(host, 'playing');
    await sleep(500);
    if (n === 1) {
      // 顶上的比分条：谁的数都不能被切掉（12-24 以前四个人就切掉最后一个，手机局里正是房主自己）
      await host.evaluate(() => (hangOn.sim.rain.left = 30));
      const cut = [];
      const was = host.viewportSize();
      for (const [width, height] of SIZES) {
        await resize(host, { width, height });
        await host.evaluate(() => (hangOn.sim.rain.caught = hangOn.sim.players.map((_, i) => 10 + i)));
        await sleep(1100);
        const seen = await host.evaluate(() => { const box = document.getElementById('goldScore').getBoundingClientRect(); return [...document.querySelectorAll('#goldScore b')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.left >= box.left && r.right <= box.right - 2; }).length; });
        if (seen !== 3) cut.push(`${width}×${height} 只看得见 ${seen} 个`);
      }
      await resize(host, was);
      check('接红包的时候，顶上三个人的数都看得见', cut.length === 0, cut.join('；'));
    }
    // 前四局第 0 个人好，压轴第 2 个人（房主）好
    await hurry(host, n === 5 ? 2 : 0);
    await phase(host, 'results', 30000);
    for (const p of [host, ...pads]) await p.locator('#results .pot').waitFor({ state: 'visible', timeout: 8000 });
    if (n < 5) {
      for (const p of [host, ...pads]) await p.waitForFunction(() => document.querySelector('#nextBtn') && !document.querySelector('#nextBtn').disabled, null, { timeout: 9000 });
      const want = await booked(host);
      const seen = await Promise.all([host, ...pads].map(totals));
      check(`第 ${n} 局打完：三部手机上的分都和主机的账一样`, seen.every((s) => s.join() === want.join()), want.join(' / '));
      if (n === 1) {
        await shot(host, 'board');
        await everySize(host, '记分板');
        await everySize(pads[1], '英文的记分板');
        check('领先的一个人戴着皇冠', (await host.locator('#results .climber .crown').count()) === 1);
      }
      if (n === 2) {
        await pads[0].locator('#lobbyBtn2').tap();
        await phase(host, 'lobby');
        await host.waitForFunction(() => hangOn.home()?.menu.canStart, null, { timeout: 10000 });
        await sleep(300);
        check('打到一半回大厅：大键写「接着打」，分还在', (await host.locator('#startBtn').textContent()) === '接着打' && (await booked(host)).join() === want.join());
        await shot(host, 'half');
        await host.locator('#startBtn').tap();
      } else await [host, ...pads][n % 3].locator('#nextBtn').tap();
    }
  }
  await host.locator('.pt.fin').waitFor({ state: 'visible', timeout: 15000 });
  await pads[0].locator('.pt.fin').waitFor({ state: 'visible', timeout: 8000 });
  // 皇冠落下来以前标题不说是谁
  for (const p of [host, pads[0]]) await p.waitForFunction(() => /冠军！$/.test(document.getElementById('winTitle').textContent), null, { timeout: 8000 });
  const champ = await host.evaluate(() => {
    const rows = hangOnParty().rows.map((r) => ({ name: r.name, total: r.got.reduce((a, b) => a + (b ?? 0), 0), last: r.got.at(-1) }));
    return rows.sort((a, b) => b.total - a.total || b.last - a.last)[0].name;
  });
  const titles = await Promise.all([host, pads[0]].map((p) => p.locator('#winTitle').textContent()));
  check('五局打完：皇冠落在分最高的人头上，每部手机都写着他', titles.every((t) => t.includes(champ)), titles[0]);
  check('领奖台上每个人都有名次，不是冠军的都有名头', (await host.locator('#partyRank li').count()) === 3 && (await host.evaluate(() => hangOnParty().rows.filter((r) => r.award).length)) === 2);
  await sleep(1200);
  await shot(host, 'podium');
  await everySize(host, '领奖台');
  await everySize(pads[1], '英文的领奖台');
  await host.locator('#cardBtn').tap();
  await host.locator('.share-card img[src^="data:"]').waitFor({ state: 'visible', timeout: 15000 });
  check('「晒一下」出一张领奖台的图', true);
  await shot(host, 'card');
  await host.locator('.sheet > header > .disc').last().tap();
  await sleep(400);
  await pads[1].locator('#againBtn').tap();
  await phase(host, 'countdown');
  check('「再来一晚」：从第一局、零分重新开始', (await host.evaluate(() => hangOnParty().at === 0 && hangOnParty().rows.every((r) => !r.got.length))) && (await host.locator('#countLevel').textContent()) === '第 1 局 · 接红包');

  // 下一局是哪一种，卡片上的话长短不一样；手机的字体也有宽有窄（安卓能换字体，宽的多换一行）。都摆一遍：中英文、五种大小、两种字体
  // （12-24：英文的在 667×375 上把底下的键挤出去过）
  for (const lang of ['zh', 'en']) {
    const h = await open(lang === 'zh' ? '小糯米' : 'Dumpling', `/hang-on/?render=0&lang=${lang}&phone=1&fest=none`, 844, 390);
    await ready(h);
    await open('大汤圆', `/hang-on/pad/?render=0&lang=${lang}&code=${await h.evaluate(() => hangOn.link.code)}`, 844, 390);
    await h.locator('#partyBtn').waitFor({ state: 'visible', timeout: 15000 });
    await h.locator('#partyBtn').tap();
    await h.waitForFunction(() => hangOn.home()?.menu.party?.on && hangOn.home().menu.canStart, null, { timeout: 10000 });
    await h.locator('#startBtn').tap();
    await phase(h, 'playing');
    await hurry(h, 1);
    await phase(h, 'results', 30000);
    await h.waitForFunction(() => document.querySelector('#nextBtn') && !document.querySelector('#nextBtn').disabled, null, { timeout: 9000 });
    const bad = [];
    for (const kind of ['last', 'gold', 'climb', 'race', 'finale']) {
      await h.evaluate((kind) => {
        const { rounds } = hangOn.party;
        rounds[1].kind = kind === 'finale' ? 'race' : kind;
        if (kind === 'finale') rounds.length = 2;
        // 名单对一遍，记分板就照新的再画一次
        hangOn.setKeyboard();
      }, kind);
      for (const wide of [false, true]) {
        await h.evaluate((wide) => (wide ? document.documentElement.style.setProperty('--fb', "'DejaVu Sans', Verdana, sans-serif") : document.documentElement.style.removeProperty('--fb')), wide);
        for (const [width, height] of SIZES) {
          await resize(h, { width, height });
          await sleep(150);
          for (const b of await fits(h)) bad.push(`${kind} ${width}×${height}${wide ? ' 宽字体' : ''} ${b}`);
        }
      }
    }
    check(`${lang === 'zh' ? '' : '英文的'}记分板：下一局是哪一种都放得下`, bad.length === 0, bad.slice(0, 12).join('；'));
  }

  // 电视当大屏：记分板放得下，手柄上也有一份
  const tv = await open('电视', '/hang-on/?render=0&lang=zh&fest=none&phone=0', 1280, 720, false);
  await ready(tv);
  await tv.evaluate(() => (window.hangOnParty = () => hangOn.party));
  const tvCode = await tv.evaluate(() => hangOn.link.code);
  const two = [await open('甲', `/hang-on/pad/?lang=zh&code=${tvCode}`, 844, 390), await open('乙', `/hang-on/pad/?lang=zh&code=${tvCode}`, 844, 390)];
  await two[0].locator('#partyBtn').waitFor({ state: 'visible', timeout: 15000 });
  await two[0].locator('#partyBtn').tap();
  await tv.waitForFunction(() => hangOn.home()?.menu.party?.on && hangOn.home().menu.canStart, null, { timeout: 10000 });
  await two[1].locator('#startBtn').tap();
  await phase(tv, 'playing');
  await sleep(400);
  check('手柄上写着现在是第几局、玩什么', (await two[0].locator('.hud3 .tag').textContent()) === '第 1 局 · 接红包');
  await hurry(tv, 1);
  await phase(tv, 'results', 30000);
  await tv.waitForFunction(() => document.querySelector('#nextBtn') && !document.querySelector('#nextBtn').disabled, null, { timeout: 9000 });
  const tvBad = [];
  for (const [width, height] of [[1280, 720], [1920, 1080], [1180, 820], [1024, 600]]) {
    await resize(tv, { width, height });
    await sleep(250);
    for (const b of await fits(tv)) tvBad.push(`${width}×${height} ${b}`);
  }
  check('电视和平板上的记分板：键都在屏幕里', tvBad.length === 0, tvBad.slice(0, 4).join('；'));
  check('电视上写着房间码，半路也能进来', (await tv.locator('.pt .join').textContent()).includes(tvCode));
  await shot(tv, 'tv-board');
  await shot(two[0], 'tv-pad-board');
  check('页面无脚本错误', errors.length === 0, errors.slice(0, 5).join(' | '));
} catch (error) {
  check('派对夜走完', false, error.stack ?? String(error));
  for (const [i, c] of contexts.entries()) for (const p of c.pages()) await shot(p, `failure-${i}`).catch(() => {});
} finally {
  for (const c of contexts) await c.close();
  await browser.close();
}
console.log(`party-check: ${failures.length ? `FAIL (${failures.length})` : 'PASS'}; screenshots: ${out}`);
process.exitCode = failures.length ? 1 : 0;
