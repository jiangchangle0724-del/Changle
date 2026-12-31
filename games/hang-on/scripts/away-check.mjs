#!/usr/bin/env node
// 主人的手机就是主机（没有大屏的手机局），他出去再回来（12-31）：切出去一会儿，别人的手机马上说一声、房间等着，回来接着原来那一局；
// 网页被系统收掉、又打开，还是原来的房间、原来那一关、派对夜的比分；他按了大厅，别人马上知道。
// 用法：另一个终端 npm run dev（先 npm run build），然后 npm run away-check。SHOTS=1 每一步拍一张；ENGINE=webkit 用 Safari 的引擎。
import { BASE, kit, phase, sleep } from './check-kit.mjs';

const { check, shot, run, errors, browser, contexts } = await kit('away', { engine: process.env.ENGINE });
const DRAW = process.env.SHOTS ? '' : 'render=0&';

async function open(who, url) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, locale: 'zh-CN', isMobile: true, hasTouch: true });
  contexts.push(ctx);
  await ctx.addInitScript((n) => {
    localStorage.setItem('hang-on:taught', '1');
    localStorage.setItem('hang-on:name', n);
  }, who);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  page.on('console', (m) => (m.text().includes('Content Security Policy') || m.text().includes('[hang-on]')) && errors.push(`${who}: ${m.text()}`));
  await page.goto(`${BASE}${url}`);
  return page;
}
/** 等到 fn 成立；等不到是 false。 */
const comes = (page, fn, arg = null, timeout = 10000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
const padPhase = (page, want, timeout = 20000) => page.waitForFunction((w) => document.body.dataset.phase === w, want, { timeout });
const note = (page) => page.evaluate(() => (document.getElementById('note').hidden ? '' : document.getElementById('note').textContent));
const code = (page) => page.evaluate(() => hangOn.link.code);
const hostUp = async (url) => {
  const p = await open('Ann', url);
  await p.waitForFunction(() => window.hangOn?.link?.room && !document.getElementById('home').hidden, null, { timeout: 30000 });
  return p;
};

await run('主人出去再回来', async () => {
  const ann = await hostUp(`/hang-on/?${DRAW}fest=none&phone=1`);
  const at = await code(ann);
  const kev = await open('Kev', `/hang-on/pad/?${DRAW}code=${at}&auto=1`);
  const bo = await open('Bo', `/hang-on/pad/?${DRAW}code=${at}&auto=1`);
  for (const p of [kev, bo]) await padPhase(p, 'lobby');
  await ann.waitForFunction(() => hangOn.home()?.menu.players === 3 && hangOn.home().menu.canStart, null, { timeout: 15000 });
  // 换到别的难度、别的关：回来的时候看得出是不是原来那一关
  await ann.evaluate(() => (hangOn.setTier(1), hangOn.pickLevel(2)));
  await ann.waitForFunction(() => hangOn.home()?.menu.canStart, null, { timeout: 15000 });
  const level = await ann.evaluate(() => hangOn.level.id);
  // 倒数的时候主人的线断了一下：说「开始玩」的那一句没出去，连回来要补上（以前就停在「1」）
  await ann.evaluate(() => {
    const line = hangOn.link.sock;
    const send = line.send;
    line.send = (m) => (m.t === 'act' && m.action.type === 'PLAY' ? false : send.call(line, m));
    setTimeout(() => ((line.send = send), line.kick()), 5000);
  });
  await ann.locator('#startBtn').click();
  for (const p of [kev, bo]) await padPhase(p, 'playing');
  await phase(ann, 'playing');

  // ---------------------------------------------------------------- 切去微信一会儿，网页还在（手机把网页停住：连接没断，一句话也不说）
  await ann.waitForFunction(() => hangOn.sim.time > 1, null, { timeout: 15000 });
  const t = await ann.evaluate(() => hangOn.sim.time);
  const away = ann.evaluate(() => {
    const from = performance.now();
    while (performance.now() - from < 9000);
  });
  check('主人切出去：别人的手机几秒里就说「出去了一下」', await comes(kev, () => /房主出去了一下/.test(document.querySelector('#note:not([hidden])')?.textContent ?? ''), null, 8500), await note(kev));
  check('……这一局还在，没有散', (await kev.evaluate(() => document.body.dataset.phase)) === 'playing');
  await shot(kev, '房主出去了');
  await away;
  check('……回来接着原来那一局，不从头来', (await comes(ann, (was) => hangOn.phase === 'playing' && hangOn.sim.time > was, t)) && (await ann.evaluate(() => hangOn.level.id)) === level);
  check('……别人的手机上那一句收了', await comes(kev, () => document.getElementById('note').hidden));

  // ---------------------------------------------------------------- 网页被系统收掉、又打开
  await ann.reload();
  await ann.waitForFunction(() => window.hangOn?.link?.room, null, { timeout: 30000 });
  check('主人的网页重新打开：还是原来的房间', (await code(ann)) === at, `${at} → ${await code(ann)}`);
  check('……原来那一关，重新倒数一次', (await comes(ann, () => hangOn.phase === 'countdown' || hangOn.phase === 'playing')) && (await ann.evaluate(() => hangOn.level.id)) === level, `${level} → ${await ann.evaluate(() => hangOn.level.id)}`);
  for (const p of [kev, bo]) await padPhase(p, 'playing');
  check('……三个人都在，接着玩', await comes(ann, () => hangOn.phase === 'playing' && hangOn.sim.players.length === 3));
  check('……朋友的手机上画的是那一关', await comes(kev, (id) => hangOnPad.view?.sim.level.id === id, level), String(await kev.evaluate(() => hangOnPad.view?.sim.level.id)));
  check('……键都在，画面横着', await ann.evaluate(() => document.body.classList.contains('rot')));
  await shot(ann, '重新打开以后');

  // ---------------------------------------------------------------- 换一个标签页打开（从主屏幕、从首页又点进来）
  await ann.evaluate(() => sessionStorage.clear());
  const again = await ann.context().newPage();
  await ann.close();
  await sleep(600);
  await again.goto(`${BASE}/hang-on/?${DRAW}fest=none&phone=1`);
  await again.waitForFunction(() => window.hangOn?.link?.room, null, { timeout: 30000 });
  check('关了页面、换一个标签页打开：房间空着等他，也回得去', (await code(again)) === at, `${at} → ${await code(again)}`);
  await phase(again, 'playing', 30000);

  // ---------------------------------------------------------------- 派对夜打到一半
  await again.evaluate(() => hangOn.link.act({ type: 'LOBBY' }));
  await phase(again, 'lobby');
  await kev.locator('#partyBtn').click();
  await again.waitForFunction(() => hangOn.home()?.menu.party?.on && hangOn.home().menu.canStart, null, { timeout: 15000 });
  await again.locator('#startBtn').click();
  await phase(again, 'playing');
  // 第一局（接红包）快进到完
  await again.evaluate(() => Object.assign(hangOn.sim.rain, { caught: [2, 5, 1], left: 0.05 }));
  await phase(again, 'results', 30000);
  const was = await again.evaluate(() => hangOn.party);
  await again.reload();
  await again.waitForFunction(() => window.hangOn?.link?.room, null, { timeout: 30000 });
  check('派对夜的记分板上重新打开：回大厅，比分都在，接着打第二局', (await comes(again, () => hangOn.phase === 'lobby' && hangOn.party?.at === 1)) && JSON.stringify((await again.evaluate(() => hangOn.party)).rows.map((r) => [r.name, r.got])) === JSON.stringify(was.rows.map((r) => [r.name, r.got])), JSON.stringify((await again.evaluate(() => hangOn.party))?.rows.map((r) => [r.name, r.got])));
  check('……大键写着接着打', await comes(again, () => /接着打/.test(document.getElementById('startBtn').textContent)), await again.locator('#startBtn').innerText());

  // ---------------------------------------------------------------- 主人按了左上角的大厅
  await again.locator('#hallBtn').click();
  await again.locator('#hallBtn').click();
  check('主人按两下大厅：别人的手机马上说房主把房间关了', await comes(kev, () => /房主把房间关了/.test(document.body.innerText), null, 5000));
  check('……主人去了首页', await again.waitForURL((u) => u.pathname === '/', { timeout: 5000 }).then(() => true, () => false));
  check('……再进来是一个新房间', await (async () => {
    await again.goto(`${BASE}/hang-on/?${DRAW}fest=none&phone=1`);
    await again.waitForFunction(() => window.hangOn?.link?.room, null, { timeout: 30000 });
    return (await code(again)) !== at;
  })());

  // ---------------------------------------------------------------- 一个人玩的
  await again.evaluate(() => (hangOn.setTier(1), hangOn.pickLevel(1)));
  await again.waitForFunction(() => hangOn.home()?.menu.canStart, null, { timeout: 15000 });
  const [mine, solo] = await again.evaluate(() => [hangOn.link.code, hangOn.level.id]);
  await again.locator('#startBtn').click();
  await phase(again, 'playing');
  await again.reload();
  await again.waitForFunction(() => window.hangOn?.link?.room, null, { timeout: 30000 });
  check('一个人玩到一半重新打开：在大厅里，还是那一关，等他自己按', (await comes(again, () => hangOn.phase === 'lobby' && !document.getElementById('home').hidden)) && (await again.evaluate(() => [hangOn.link.code, hangOn.level.id].join())) === [mine, solo].join());
  check('……大厅照手机怎么拿就怎么排，没有横过来', await again.evaluate(() => !document.body.classList.contains('rot')));
  for (const p of [again, kev, bo]) await p.context().close();

  // ---------------------------------------------------------------- 有大屏的：大屏那一页刷新了
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'zh-CN' });
  contexts.push(tvCtx);
  const tv = await tvCtx.newPage();
  tv.on('pageerror', (e) => errors.push(`大屏: ${e.message}`));
  await tv.goto(`${BASE}/hang-on/?${DRAW}fest=none`);
  await tv.waitForFunction(() => window.hangOn?.link?.room, null, { timeout: 30000 });
  const room = await code(tv);
  const [mia, jay] = [await open('Mia', `/hang-on/pad/?code=${room}&auto=1`), await open('Jay', `/hang-on/pad/?code=${room}&auto=1`)];
  for (const p of [mia, jay]) await padPhase(p, 'lobby');
  await tv.waitForFunction(() => hangOn.home()?.menu.players === 2 && hangOn.home().menu.canStart, null, { timeout: 15000 });
  await tv.evaluate(() => (hangOn.setTier(1), hangOn.pickLevel(1)));
  await tv.waitForFunction(() => hangOn.home()?.menu.canStart, null, { timeout: 15000 });
  const wall = await tv.evaluate(() => hangOn.level.id);
  await mia.locator('#startBtn').click();
  await padPhase(mia, 'playing');
  await tv.reload();
  await tv.waitForFunction(() => window.hangOn?.link?.room, null, { timeout: 30000 });
  check('大屏刷新了：还是原来的房间、原来那一关，两部手机都还在', (await comes(tv, () => hangOn.phase === 'playing' && hangOn.sim.players.length === 2, null, 20000)) && (await tv.evaluate(() => [hangOn.link.code, hangOn.level.id].join())) === [room, wall].join(), await tv.evaluate(() => [hangOn.link.code, hangOn.level.id, hangOn.phase].join()));
  await tv.close();
  check('大屏关了：手机上写着大屏断了', await comes(mia, () => /大屏断了/.test(document.querySelector('#note:not([hidden])')?.textContent ?? '')), await note(mia));
  await mia.locator('#pauseBtn').click();
  await mia.locator('.sheet').waitFor();
  check('……菜单里没有「回房间」，有「不等了，我先走」', (await mia.locator('.sheet #lobbyBtn').count()) === 0 && (await mia.locator('.sheet #leaveBtn').isVisible()));
  await shot(mia, '大屏断了');
  await mia.locator('.sheet #leaveBtn').click();
  check('……按了就走', await mia.waitForURL((u) => u.pathname === '/', { timeout: 5000 }).then(() => true, () => false));
});
