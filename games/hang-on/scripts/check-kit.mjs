// 来追我、每日一关那两遍检查（chase-check、daily-check）合用的：开几台设备、走到哪一步、一路爬到顶、
// 各种大小的手机上键都在不在。`const k = await kit('chase')`，走完 `await k.done()`。
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const BASE = process.env.BASE ?? 'http://127.0.0.1:8787';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const text = (page, sel) => page.locator(sel).first().textContent();
export const phase = (page, want, timeout = 25000) => page.waitForFunction((w) => window.hangOn?.phase === w, want, { timeout });

/** 开局、一路走到顶（用了 seconds 秒以后才进终点）。path：照着一条录好的路走（[x, y] 一张一张的）；不给就从一个检查点直直走到下一个。 */
export async function climb(page, seconds, { key = '#startBtn', path = null, settle = 1500 } = {}) {
  await page.locator(key).click();
  await phase(page, 'playing');
  await page.evaluate(
    async ([seconds, path]) => {
      const s = hangOn.sim;
      const { spawn, checkpoints, goal } = s.level;
      const stops = path ? path.map(([x, y]) => ({ x, y: y + 30 })) : [spawn, ...checkpoints.map((c) => ({ x: c.x, y: c.y - 20 }))];
      while (s.time < seconds && !s.won) {
        const k = Math.min(0.999, s.time / seconds) * (stops.length - 1);
        const [a, b] = [stops[Math.floor(k)], stops[Math.floor(k) + 1] ?? stops.at(-1)];
        s.teleport(0, a.x + (b.x - a.x) * (k % 1), a.y + (b.y - a.y) * (k % 1) - 30);
        await new Promise((r) => setTimeout(r, path ? 25 : 60));
      }
      if (!s.won) s.teleport(0, goal.x + goal.w / 2, goal.y + goal.h / 2);
    },
    [seconds, path],
  );
  await phase(page, 'results');
  await page.locator('#results h2').waitFor({ state: 'visible' });
  // 几块东西弹进来要一会儿
  await sleep(settle);
}

/** 这一屏（root 里）看得见的键：都在屏幕里、没被挡住、够大，上面的字没切掉。榜长了自己滚，滚到外面去的不算。 */
export const fits = (page, root) =>
  page.evaluate((root) => {
    const bad = [];
    const box = document.querySelector(root);
    if (!box) return [`没有 ${root}`];
    // 竖着拿、横着画的时候整块转了 90 度（body.rot）：字是从上往下走的，看有没有切掉就看上下两头
    const [from, to] = document.body.classList.contains('rot') ? ['top', 'bottom'] : ['left', 'right'];
    for (const b of [...box.querySelectorAll('button, a.key, input')].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden')) {
      const id = b.id || b.className;
      const r = b.getBoundingClientRect();
      const list = (b.closest('.res-side, .body') ?? b.closest('ol'))?.getBoundingClientRect();
      if (list && (r.top < list.top - 1 || r.bottom > list.bottom + 1 || r.left < list.left - 1 || r.right > list.right + 1)) continue;
      if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push(`${id} 出了屏幕`);
      else if (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button, a.key, input') !== b) bad.push(`${id} 被挡住`);
      if (Math.min(r.width, r.height) < 43.5) bad.push(`${id} 太小 ${Math.round(r.width)}×${Math.round(r.height)}`);
      const range = document.createRange();
      range.selectNodeContents(b);
      const inner = b.tagName === 'INPUT' || b.querySelector('.tx, .who > span') ? null : range.getBoundingClientRect();
      if (inner && (inner[from] < r[from] - 1 || inner[to] > r[to] + 1)) bad.push(`${id} 的字切掉了`);
    }
    return bad;
  }, root);
/** 手机开局会全屏，全屏的窗口改不了大小（CI 的浏览器真的会全屏）：量各种大小以前先退出来。 */
export const unfull = (page) => page.evaluate(() => (document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : null));
export const SIZES = [[932, 430], [844, 390], [812, 340], [667, 375], [568, 320], [390, 844], [320, 568]];

export async function kit(name, { engine = 'chromium' } = {}) {
  assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(BASE).hostname), 'Use the local npm run dev server.');
  const pw = await import(process.env.PLAYWRIGHT ?? 'playwright');
  const out = await mkdtemp(join(tmpdir(), `hang-on-${name}-`));
  const browser = await (pw.default ?? pw)[engine].launch();
  const contexts = [];
  const failures = [];
  const errors = [];
  function check(what, ok, detail = '') {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ` (${detail})` : ''}`);
    if (!ok) failures.push(what);
    return ok;
  }
  let shots = 0;
  const shot = (page, what) => page.screenshot({ path: join(out, `${String(++shots).padStart(2, '0')}-${what}.png`) });

  /** 一台设备：手机、电脑；系统的「分享」换成记下来发了什么。ready：页面打开以前对这台浏览器做点什么（拦网络、换钟）。 */
  async function device(who, { w = 844, h = 390, mobile = true, stored = {}, share = true, ready } = {}) {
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
    await ready?.(ctx);
    const open = async (url) => {
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
      page.on('console', (m) => (m.text().includes('Content Security Policy') || m.text().includes('[hang-on]')) && errors.push(`${who}: ${m.text()}`));
      await page.goto(`${BASE}${url}`);
      await page.waitForFunction(() => window.hangOn?.link && !document.getElementById('home').hidden && !document.getElementById('boot'), null, { timeout: 30000 });
      await page.waitForFunction(() => hangOn.home()?.menu.canStart || !hangOn.home()?.menu.players, null, { timeout: 15000 });
      return page;
    };
    return { ctx, open };
  }

  async function everySize(page, what, root) {
    await unfull(page);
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

  /** 走一遍 fn；中间断了的，每一页拍一张再收。 */
  async function run(title, fn) {
    try {
      await fn();
      check('页面无脚本错误', errors.length === 0, errors.slice(0, 5).join(' | '));
    } catch (error) {
      check(`${title}走完`, false, error.stack ?? String(error));
      for (const [i, c] of contexts.entries()) for (const p of c.pages()) await shot(p, `failure-${i}`).catch(() => {});
    } finally {
      for (const c of contexts) await c.close().catch(() => {});
      await browser.close();
    }
    console.log(`${name}-check: ${failures.length ? `FAIL (${failures.length})` : 'PASS'}; screenshots: ${out}`);
    process.exitCode = failures.length ? 1 : 0;
  }
  return { check, shot, device, everySize, run, errors, browser, contexts };
}
