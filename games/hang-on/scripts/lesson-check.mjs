#!/usr/bin/env node
// 叫陪练走一遍（12-24，src/host/teacher.ts）：一个人在一个地方摔了三次，陪练从屏幕底下探头问；点了，这一局停着，他做一遍，
// 两根拇指画在摇杆和手套上；放完换你，墙上留着手印；按着的手没松；再看一遍放慢；走过去了说一声。从暂停里也叫得出来，
// 电脑上按 C，返回键收他；各种大小的手机、英文、两个人玩（不出来）都走到。
// 用法：另一个终端 npm run dev（先 npm run build），然后 npm run lesson-check。SHOTS=1 才画画面，截图放在系统的临时目录。
import { BASE, kit, phase, SIZES, sleep, text, unfull } from './check-kit.mjs';

const { check, shot, device, everySize, run } = await kit('lesson');
const LEVEL = 'table-04';
// 没有显卡的机器（CI）画一帧要几百毫秒：平常不画，看截图的时候 SHOTS=1
const Q = `${process.env.SHOTS ? '' : 'render=0&'}fest=none&level=${LEVEL}`;

/** 等到 fn 成立（一帧以后才换过来的、慢机器上晚一点的都等一等）；等不到是 false。 */
const comes = (page, fn, arg = null, timeout = 5000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
const lesson = (page) => page.evaluate(() => !!hangOn.teacher.lesson);
const ended = (page, timeout = 40000) => page.waitForFunction(() => !hangOn.teacher.lesson, null, { timeout });
/** 开局，等示范下好。 */
async function begin(page) {
  await page.locator('#startBtn').click();
  await phase(page, 'playing');
  await page.waitForFunction(() => hangOn.teacher.can, null, { timeout: 10000 });
}
/** 从 dx 那儿掉下去，摔 n 次。 */
async function fall(page, n, dx = 150) {
  for (let k = 0; k < n; k++) {
    await page.evaluate((dx) => hangOn.sim.teleport(0, hangOn.sim.level.spawn.x + dx, hangOn.sim.level.spawn.y), dx);
    await sleep(260);
    const was = await page.evaluate(() => {
      const s = hangOn.sim;
      const n = s.players[0].deaths;
      s.teleport(0, s.level.spawn.x, s.level.deathY + 30);
      return n;
    });
    await page.waitForFunction((was) => hangOn.sim.players[0].deaths > was && !hangOn.sim.players[0].dead, was, { timeout: 10000 });
  }
}
/** 探头的那句话在屏幕里、点得到，压没压着摇杆、手套。 */
const clear = (page) =>
  page.evaluate(() => {
    const say = document.querySelector('.ask-coach .say').getBoundingClientRect();
    if (say.left < 0 || say.top < 0 || say.right > innerWidth || say.bottom > innerHeight) return ['出了屏幕'];
    if (document.elementFromPoint((say.left + say.right) / 2, (say.top + say.bottom) / 2)?.closest('button')?.id !== 'askCoach') return ['点不到'];
    if (Math.min(say.width, say.height) < 44) return ['太小'];
    return [...document.querySelectorAll('#touch .stick, #touch .grab')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        // 圆的：看话泡离圆心最近的那一点
        const [cx, cy, R] = [r.left + r.width / 2, r.top + r.height / 2, r.width / 2];
        const x = Math.max(say.left, Math.min(cx, say.right));
        const y = Math.max(say.top, Math.min(cy, say.bottom));
        return Math.hypot(x - cx, y - cy) < R - 6;
      })
      .map((e) => e.className);
  });
async function askFits(page, what) {
  const bad = [];
  await unfull(page);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await sleep(220);
    // 一挪屏幕话就可能说完了：重新说一遍
    await page.evaluate(() => document.getElementById('askCoach').classList.remove('mini'));
    for (const b of await clear(page)) bad.push(`${width}×${height} ${b}`);
  }
  check(`${what}：${SIZES.length} 种大小，话泡都在屏幕里、点得到、不压着摇杆和手套`, bad.length === 0, bad.join('；'));
}
/** 放着的定住一会儿，好慢慢看各种大小。 */
const hold = (page, on) =>
  page.evaluate((on) => {
    const l = hangOn.teacher.lesson;
    if (on) l.step = () => [];
    else delete l.step;
  }, on);
const quiet = (page) => page.evaluate(() => (hangOn.sfx.muted = true));

await run('叫陪练', async () => {
  // ---------------------------------------------------------------- 手机：卡住了他自己来问
  const A = await device('小明');
  const a = await A.open(`/hang-on/?${Q}&phone=1`);
  await quiet(a);
  await begin(a);
  await fall(a, 2);
  await sleep(300);
  check('摔了两次还不出来', !(await a.locator('#askCoach').isVisible()));
  await fall(a, 1);
  await a.locator('#askCoach').waitFor({ state: 'visible', timeout: 5000 });
  await sleep(700);
  check('同一个地方摔了三次，他从底下探头问', (await text(a, '#askCoach b')) === '看我做一遍？' && (await text(a, '#askCoach small')) === '这一局停着等你');
  await askFits(a, '他探头问');
  await a.setViewportSize({ width: 844, height: 390 });
  await sleep(300);
  await shot(a, 'ask');

  // 左手一直按着手套抓着：放的时候不能松
  const cdp = await A.ctx.newCDPSession(a);
  const glove = await a.locator('#touch .grab:not(.r)').boundingBox();
  await a.evaluate(() => {
    const s = hangOn.sim;
    s.teleport(0, s.level.spawn.x + 60, s.level.spawn.y);
  });
  const finger = { x: glove.x + glove.width / 2, y: glove.y + glove.height / 2, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
  await a.waitForFunction(() => hangOn.sim.players[0].arms[0].grip, null, { timeout: 5000 });
  // 点他的脸（另一根手指）
  await a.evaluate(() => document.getElementById('askCoach').click());
  await a.waitForFunction(() => hangOn.teacher.lesson, null, { timeout: 3000 });
  const t0 = await a.evaluate(() => hangOn.sim.time);
  await a.locator('.lesson').waitFor({ state: 'visible', timeout: 5000 });
  check('点了：套上一圈框，顶上写着陪练做给你看，底下一个「我来」', (await a.locator('.lesson').isVisible()) && (await text(a, '.lesson .tab b')) === '陪练做给你看' && (await text(a, '#lessonSkip')) === '我来' && !(await a.locator('#askCoach').isVisible()) && !(await a.locator('#pauseBtn').isVisible()));
  await sleep(500);
  await hold(a, true);
  await shot(a, 'show');
  await everySize(a, '他正做着', '.lesson');
  await hold(a, false);
  const seen = { push: false, tap: false, prints: 0, name: '', you: '' };
  while (await lesson(a)) {
    const s = await a.evaluate(() => ({
      push: !!document.querySelector('.zones.demo .stick .cue.on'),
      tap: !!document.querySelector('.zones.demo .grab.tap'),
      prints: hangOn.stage.prints.length,
      name: hangOn.stage.styles[0].name,
      you: hangOn.stage.ghost?.name,
    }));
    if (!(await lesson(a))) break;
    seen.push ||= s.push;
    seen.tap ||= s.tap;
    seen.prints = Math.max(seen.prints, s.prints);
    seen.name ||= s.name;
    seen.you ||= s.you;
    await sleep(60);
  }
  check('看得见他两根拇指怎么推、怎么按，抓一处印一处，自己淡淡地留在原地', seen.push && seen.tap && seen.prints > 0 && seen.name === '陪练' && seen.you === '你', JSON.stringify(seen));
  await sleep(150);
  check('放的时候这一局没走，放完说「换你了！」，手没松', (await text(a, '#banner')) === '换你了！' && (await a.evaluate((t0) => hangOn.sim.time - t0 < 1 && !!hangOn.sim.players[0].arms[0].grip, t0)));
  await shot(a, 'yours');
  await sleep(1600);
  const left = await a.evaluate(() => ({ prints: hangOn.stage.prints.length, name: hangOn.stage.styles[0].name, time: hangOn.sim.time }));
  check('接着玩：样子换回自己，墙上留着他的手印，键变成再看一遍', left.prints > 0 && left.name !== '陪练' && left.time > t0 && (await text(a, '#askCoach b')) === '再看一遍', JSON.stringify(left));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await shot(a, 'prints');
  await a.locator('.ask-coach .say').click();
  await sleep(1200);
  check('再看一遍放慢', (await lesson(a)) && (await text(a, '.lesson .rate')) === '慢放' && (await a.evaluate(() => hangOn.teacher.lesson.rate < 1)));
  await a.locator('#lessonSkip').click();
  check('点「我来」马上收', (await comes(a, () => !hangOn.teacher.lesson)) && !(await a.locator('.lesson').isVisible()));
  // 他说八秒就只剩一个头；慢机器上的八秒比墙上的钟长
  const mini = (want) => comes(a, (want) => document.getElementById('askCoach').classList.contains('mini') === want, want, 40000);
  const small = await mini(true);
  await fall(a, 3);
  check('他等着，又摔了三次：话再说一遍', small && (await mini(false)));
  check('话说完了只剩一个头，点他还是一样', (await mini(true)) && (await a.locator('#askCoach').isVisible()));
  await shot(a, 'mini');
  const face = await a.locator('.ask-coach .ava').boundingBox();
  await a.touchscreen.tap(face.x + face.width / 2, Math.min(385, face.y + face.height * 0.6));
  await a.waitForFunction(() => hangOn.teacher.lesson, null, { timeout: 3000 });
  await a.goBack();
  check('手机的返回键：收了他，还在这一局里', (await comes(a, () => !hangOn.teacher.lesson)) && (await a.evaluate(() => hangOn.phase)) === 'playing' && !(await a.locator('.sheet').isVisible()));

  // 照着他走过去：说一声「过去了」，手印收掉
  await a.evaluate(async () => {
    window.said = [];
    new MutationObserver(() => window.said.push(document.getElementById('banner').textContent)).observe(document.getElementById('banner'), { childList: true, subtree: true, characterData: true });
    const { tape } = hangOn.teacher;
    const leg = tape.legAfter(hangOn.sim.checkpoint);
    for (let i = leg.from; i < leg.to - 4; i += 3) {
      hangOn.sim.teleport(0, tape.x[i], tape.y[i]);
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  await a.waitForFunction(() => window.said.includes('过去了！'), null, { timeout: 5000 }).catch(() => 0);
  check('走过去了：说一声，他不再问', (await a.evaluate(() => window.said.includes('过去了！'))) && !(await a.locator('#askCoach').isVisible()), (await a.evaluate(() => window.said)).join());

  // ---------------------------------------------------------------- 从暂停里叫
  await a.locator('#pauseBtn').click();
  await a.locator('#watchBtn').waitFor({ state: 'visible' });
  await everySize(a, '暂停那张纸', '.sheet');
  await shot(a, 'pause');
  await a.locator('#watchBtn').click();
  await a.waitForFunction(() => hangOn.teacher.lesson, null, { timeout: 3000 });
  check('没卡住也能从暂停里叫', await comes(a, () => !document.querySelector('.sheet')));
  await a.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.visibilityState;
  });
  await sleep(300);
  const stood = await a.evaluate(() => hangOn.teacher.lesson.frame);
  await sleep(700);
  check('放着的时候切出去：暂停，他也停着等', (await a.locator('.sheet').isVisible()) && (await a.evaluate((f) => hangOn.teacher.lesson.frame === f, stood)));
  await a.locator('#resumeBtn').click();
  check('回来接着放', await comes(a, (f) => (hangOn.teacher.lesson?.frame ?? Infinity) > f, stood));
  await ended(a);

  // ---------------------------------------------------------------- 来了第二个人：不停着，也叫不出来
  await a.evaluate(() => document.getElementById('askCoach').click());
  await a.waitForFunction(() => hangOn.teacher.lesson, null, { timeout: 3000 });
  const code = await a.evaluate(() => hangOn.link.code);
  const B = await device('小红');
  const b = await B.ctx.newPage();
  await b.goto(`${BASE}/hang-on/pad/?render=0&code=${code}`);
  await b.locator('#joinBtn').click({ timeout: 10000 });
  await a.waitForFunction(() => hangOn.sim.players.length === 2, null, { timeout: 20000 });
  check('放着的时候朋友进来：马上收，这一局接着走', await comes(a, () => !hangOn.teacher.lesson));
  await a.evaluate(() => hangOn.openMenu());
  await a.locator('#resumeBtn').waitFor({ state: 'visible' });
  check('两个人玩：暂停里没有这一行', !(await a.locator('#watchBtn').isVisible()));
  await B.ctx.close();
  await A.ctx.close();

  // ---------------------------------------------------------------- 每日一关：带路的那个也是他，不能一个画面里两个
  // （每天是哪一关会换，换到开头那段跟不上带路的一关，站在起点摔三次他就不来问：日子定在 2026-12-25 中午那一关）
  const D = await device('每日一关', {
    ready: async (ctx) => {
      await ctx.addInitScript(() => {
        const D = Date;
        const off = D.parse('2026-12-25T20:00:00Z') - D.now();
        globalThis.Date = class extends D {
          constructor(...a) {
            if (a.length) super(...a);
            else super(D.now() + off);
          }
          static now() {
            return D.now() + off;
          }
        };
      });
      await ctx.route('**/hang-on/api/daily*', (r) => r.abort());
    },
  });
  const d = await D.open(`/hang-on/?${process.env.SHOTS ? '' : 'render=0&'}fest=none&phone=1&daily=1`);
  await quiet(d);
  await d.waitForFunction(() => hangOn.stage.ghost?.name === '陪练', null, { timeout: 10000 });
  await begin(d);
  await d.waitForFunction(() => hangOn.stage.ghost?.fade === 1, null, { timeout: 10000 });
  await fall(d, 3, 0);
  await d.locator('#askCoach').waitFor({ state: 'visible', timeout: 5000 });
  check('每日一关：他从底下探头的时候，前面带路的那个先淡掉', await comes(d, () => hangOn.stage.ghost?.fade === 0));
  await shot(d, 'daily');
  await d.locator('.ask-coach .say').click();
  await d.waitForFunction(() => hangOn.teacher.lesson, null, { timeout: 3000 });
  check('每日一关也叫得出来', await comes(d, () => hangOn.stage.ghost?.name === '你'));
  await d.locator('#lessonSkip').click();
  await D.ctx.close();

  // ---------------------------------------------------------------- 电脑、英文
  const C = await device('电脑', { w: 1280, h: 720, mobile: false });
  const c = await C.open(`/hang-on/?${Q}`);
  await c.evaluate(() => hangOn.setKeyboard());
  await c.waitForFunction(() => hangOn.home()?.menu.canStart, null, { timeout: 8000 });
  await begin(c);
  await fall(c, 3);
  await c.locator('#askCoach').waitFor({ state: 'visible', timeout: 5000 });
  check('电脑上写着按 C', (await text(c, '#askCoach small')) === '按 C，这一局停着等你');
  await sleep(500);
  await shot(c, 'desk-ask');
  await c.keyboard.press('c');
  await c.waitForFunction(() => hangOn.teacher.lesson, null, { timeout: 3000 });
  const keys = new Set();
  for (let i = 0; i < 60 && (await lesson(c)); i++) {
    for (const k of await c.evaluate(() => [...document.querySelectorAll('.caps kbd.on')].map((e) => e.textContent))) keys.add(k);
    if (i === 25) await shot(c, 'desk-show');
    await sleep(80);
  }
  check('电脑上画的是他按着哪几个键', ['Q', 'E'].some((k) => keys.has(k)) && ['W', 'A', 'S', 'D'].some((k) => keys.has(k)), [...keys].join());
  if (await lesson(c)) await c.keyboard.press('Escape');
  check('Esc 收了他，不是打开菜单', (await comes(c, () => !hangOn.teacher.lesson)) && !(await c.locator('.sheet').isVisible()));
  await C.ctx.close();

  const E = await device('English', { stored: { 'hang-on:lang': 'en' } });
  const e = await E.open(`/hang-on/?${Q}&phone=1&lang=en`);
  await quiet(e);
  await begin(e);
  await fall(e, 3);
  await e.locator('#askCoach').waitFor({ state: 'visible', timeout: 5000 });
  check('英文', (await text(e, '#askCoach b')) === 'Watch me do it?', await text(e, '#askCoach b'));
  await askFits(e, '英文：他探头问');
  await e.setViewportSize({ width: 568, height: 320 });
  await sleep(200);
  await shot(e, 'en-ask');
  await e.locator('.ask-coach .say').click();
  await sleep(1400);
  await hold(e, true);
  await shot(e, 'en-show');
  await everySize(e, '英文：正做着', '.lesson');
  await E.ctx.close();
});
