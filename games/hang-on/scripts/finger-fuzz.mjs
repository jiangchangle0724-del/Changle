#!/usr/bin/env node
/**
 * 三根手指在真页面上乱按（12-23）：按下、挪、抬、一下全取消，按在摇杆、手套、道具、暂停、表情上，菜单开开关关。
 * 要的是两条：手指一直按着手套，手就一直抓着；手指全抬起来了，摇杆就回中、手就松开。
 * 以前看 pointer 事件的时候，一百来轮以后摇杆和手套就一起死掉（为什么见 src/pad/controls.ts）。
 * 改了摇杆、手套、菜单、补 click（ui/second-finger.ts）以后跑几遍，一遍两三分钟：
 *
 *   npx wrangler dev --config .wrangler/dev.jsonc --port 8787 &
 *   node scripts/finger-fuzz.mjs [第几种乱法] [几轮] [tall]        tall：竖着拿，画面是转过来的
 *
 * 只有 Chromium 能一次按几根手指（CDP 的 Input.dispatchTouchEvent）。
 */
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright').then((m) => m.default ?? m);
const BASE = process.env.BASE ?? 'http://127.0.0.1:8787';
const SEED = Number(process.argv[2] ?? 1);
const ROUNDS = Number(process.argv[3] ?? 150);
const TALL = process.argv[4] === 'tall';
const size = TALL ? { width: 393, height: 760 } : { width: 852, height: 393 };

let s = SEED * 7919;
const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = (list) => list[Math.floor(rnd() * list.length)];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: size, isMobile: true, hasTouch: true, locale: 'zh-CN' });
await ctx.addInitScript(() => localStorage.setItem('hang-on:taught', '1'));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${BASE}/hang-on/?lang=zh&fest=none&side=solo&level=table-01&render=0`);
await page.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot'), null, { timeout: 60000 });
await page.locator('#startBtn').tap();
await page.waitForFunction(() => hangOn.phase === 'playing', null, { timeout: 30000 });
await page.waitForTimeout(500);

const cdp = await ctx.newCDPSession(page);
const send = (type, fingers) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: fingers.map(({ x, y, id }) => ({ x, y, id })) });
const box = (sel) =>
  page.evaluate((q) => {
    const r = document.querySelector(q)?.getBoundingClientRect();
    return r?.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
  }, sel);
const zone = await box('.stickzone');
const keys = { L: await box('#touch .grab:not(.r)'), R: await box('#touch .grab.r'), pause: await box('#pauseBtn'), emote: await box('#emoteBtn'), item: await box('.itembtn') };
/** 在一个键上，离正中间最多 jitter 的一半。 */
const near = (r, jitter) => ({ x: r.x + r.w / 2 + (rnd() - 0.5) * jitter, y: r.y + r.h / 2 + (rnd() - 0.5) * jitter });
const state = () =>
  page.evaluate(() => {
    const { aim, grab } = hangOn.touch;
    const p = hangOn.sim.players[0];
    return { menu: !!document.querySelector('.sheet'), x: aim.x, y: aim.y, l: grab.l, r: grab.r, body: [p.aim.x, p.aim.y], phase: hangOn.phase };
  });

let wrong = 0;
let menus = 0;
const bad = (round, what, now, log) => {
  wrong++;
  console.log(`第 ${round} 轮：${what} ${JSON.stringify(now)}\n  ${log.join('，')}`);
};
for (let round = 0, id = 1; round < ROUNDS && wrong < 6; round++) {
  const down = [];
  const log = [];
  const say = (what, f) => log.push(`${what}${f ? ` ${f.on}#${f.id}` : ''}`);
  for (let n = 4 + Math.floor(rnd() * 14); n > 0; n--) {
    const a = rnd();
    if (down.length < 3 && (a < 0.45 || !down.length)) {
      const on = pick(['stick', 'stick', 'L', 'R', 'L', 'R', 'pause', 'emote', 'item'].filter((k) => k === 'stick' || keys[k]));
      const at = on === 'stick' ? { x: zone.x + zone.w * (0.1 + 0.8 * rnd()), y: zone.y + zone.h * (0.3 + 0.6 * rnd()) } : near(keys[on], on === 'L' || on === 'R' ? 24 : 8);
      const f = { ...at, id: id++, on, still: true };
      down.push(f);
      say('按', f);
      await send('touchStart', down);
      // 菜单开着的时候按下去的，按的是那张纸，不是手套
      f.paper = await page.evaluate(({ x, y }) => !document.elementFromPoint(x, y)?.closest('#touch'), at);
    } else if (a < 0.8) {
      const f = pick(down);
      f.still = false;
      const by = f.on === 'stick' ? 160 : f.on === 'L' || f.on === 'R' ? 120 : 10;
      f.x = Math.max(2, Math.min(size.width - 2, f.x + (rnd() - 0.5) * by));
      f.y = Math.max(2, Math.min(size.height - 2, f.y + (rnd() - 0.5) * by));
      say('挪', f);
      await send('touchMove', down);
    } else if (a < 0.96) {
      const [f] = down.splice(Math.floor(rnd() * down.length), 1);
      say('抬', f);
      await send('touchEnd', [f]);
    } else {
      down.length = 0;
      say('全取消');
      await send('touchCancel', []);
    }
    await page.waitForTimeout(8 + rnd() * 50);
    if (rnd() > 0.3) continue;
    await page.waitForTimeout(30);
    const now = await state();
    // 菜单一开手就交给 Keep 了，这根手指后面不看
    if (now.menu) down.forEach((f) => (f.paper = true));
    else if (now.phase === 'playing') for (const f of down) if (f.still && !f.paper && (f.on === 'L' || f.on === 'R') && !(f.on === 'L' ? now.l : now.r)) bad(round, `手指按着 ${f.on}，手没抓`, now, log);
  }
  while (down.length) {
    const [f] = down.splice(Math.floor(rnd() * down.length), 1);
    say('抬', f);
    await send('touchEnd', [f]);
    await page.waitForTimeout(5 + rnd() * 20);
  }
  await page.waitForTimeout(110);
  let now = await state();
  if (now.menu) {
    menus++;
    if (await page.locator('#resumeBtn').isVisible()) await page.locator('#resumeBtn').tap();
    await page.waitForTimeout(350);
    now = await state();
  }
  if (now.phase !== 'playing') {
    bad(round, '不在玩了', now, log);
    break;
  }
  if (Math.abs(now.x) + Math.abs(now.y) > 1e-6 || now.l || now.r || Math.abs(now.body[0]) + Math.abs(now.body[1]) > 0.02) {
    bad(round, '手指全抬起来了，摇杆还推着或者手还抓着', now, log);
    await page.evaluate(() => hangOn.touch.reset());
  }
}
if (errors.length) console.log(`页面报错：${errors.slice(0, 3).join('；')}`);
console.log(`finger-fuzz ${SEED}${TALL ? ' tall' : ''}: ${wrong || errors.length ? 'FAIL' : 'PASS'}，${ROUNDS} 轮，菜单开了 ${menus} 次`);
await browser.close();
process.exit(wrong || errors.length ? 1 : 0);
