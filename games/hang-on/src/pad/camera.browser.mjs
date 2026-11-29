// Built local Worker required. BASE=http://127.0.0.1:8792 OUT=<screenshots> node src/pad/camera.browser.mjs
// Fixtures freeze received rendering poses only; no physics/level/replay files are changed.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8792';
assert(['localhost', '127.0.0.1'].includes(new URL(BASE).hostname));
const out = resolve(process.env.OUT ?? 'node_modules/.cache/ho-c23');
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];
const measurements = [];
const shot = (page, name) => page.screenshot({ path: resolve(out, name + '.png') });
const mobile = (width, height, reducedMotion = 'no-preference') => ({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion, locale: 'zh-CN' });
const open = async (opts) => {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message));
  return { ctx, page };
};

try {
  // shots-1128/2.jpg: multi-07, the space multiplayer level with the low pendulums and three long rails.
  for (const [W, H] of [[852, 393], [667, 375]]) {
    for (const reduced of [false, true]) {
      console.log(`Checking ${W}x${H}, reduced=${reduced}`);
      const { ctx: hostCtx, page: host } = await open(mobile(W, H, reduced ? 'reduce' : 'no-preference'));
      await host.goto(`${BASE}/hang-on/?phone=1&side=multi&tier=2&level=multi-07&render=0&fest=none`);
      await host.waitForFunction(() => /^[A-Z2-9]{4}$/.test(document.querySelector('#code')?.textContent ?? ''));
      const code = await host.locator('#code').textContent();

      const { ctx, page } = await open(mobile(W, H, reduced ? 'reduce' : 'no-preference'));
      await page.goto(`${BASE}/hang-on/pad/?code=${code}&auto=1&name=C23&fest=none`);
      await page.waitForFunction(() => hangOnPad.view?.snaps > 3 && hangOnPad.view.me >= 0);
      if (await host.evaluate(() => hangOn.phase === 'lobby')) {
        await host.locator('#startBtn').tap();
        await host.waitForFunction(() => hangOn.phase === 'playing');
      }
      await page.waitForFunction(() => hangOnPad.view.phase === 'playing');
      await page.evaluate(() => {
        const v = hangOnPad.view;
        v.snap = () => {};
        v.sim.advance = () => {};
        v.stage.introT = 0;
        v.sim.time = 48.1;
        v.sim.won = false;
      });
      const pose = async (x, y) => page.evaluate(({ x, y }) => {
        const v = hangOnPad.view;
        const p = v.sim.players[v.me];
        const dx = x - p.body.x, dy = y - p.body.y;
        p.dead = false;
        Object.assign(p.body, { x, y, vx: 0, vy: 0 });
        for (const a of p.arms) {
          for (const q of a.pts) { q.x += dx; q.y += dy; }
          a.hand = a.pts.at(-1);
        }
        for (let i = 0; i < 180; i++) v.stage.updateCamera(v.sim, 1 / 60, v.me);
        return v.stage.toScreen(p.body);
      }, { x, y });
      for (const [label, x, y] of [['bottom-right', 2800, 2086], ['right-edge', 3560, 2086]]) {
        const at = await pose(x, y);
        const rects = await page.locator('.grab, .itembtn, .summon').evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => {
          const r = e.getBoundingClientRect(), s = getComputedStyle(e);
          return { id: e.id, x: r.x, y: r.y, w: r.width, h: r.height, blur: s.backdropFilter, opacity: s.opacity, bg: s.backgroundColor };
        }));
        assert(rects.every((r) => r.w >= 48 && r.h >= 48 && r.blur === 'none'), JSON.stringify(rects));
        assert(at.x > 24 && at.x < W - 240 && at.y > 70 && at.y < H - 54, JSON.stringify(at));
        measurements.push({ viewport: [W, H], reduced, label, player: at, controls: rects });
        await shot(page, `${W}x${H}-${reduced ? 'reduced-' : ''}${label}`);
      }
      // Exercise all controls independently during a camera transition/teleport, including a held hand.
      for (const id of ['grabL', 'grabR', 'itemUse', 'summonBtn']) {
        const present = await page.locator('#' + id).count();
        if (!present) throw new Error(`missing #${id}`);
        await page.evaluate((id) => {
          const v = hangOnPad.view, st = v.stage, p = v.sim.players[v.me];
          const r = document.getElementById(id).getBoundingClientRect();
          st.cam.x = p.body.x - (r.x + r.width / 2 - innerWidth / 2) / st.cam.z;
          st.cam.y = p.body.y - (r.y + r.height / 2 - innerHeight / 2) / st.cam.z;
          st.originalUpdate ??= st.updateCamera;
          st.updateCamera = function(sim, _dt, me) { this.originalUpdate(sim, 0, me); };
          st.updateCamera(v.sim, 0, v.me);
        }, id);
        assert(await page.locator('#' + id).evaluate((e) => e.classList.contains('player-behind') && Number(getComputedStyle(e).opacity) < .15), id);
        if (id === 'grabR') {
          await page.locator('#grabR').dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch' });
          assert(await page.locator('#grabR').evaluate((e) => e.classList.contains('down') && Number(getComputedStyle(e).opacity) < .15));
          await shot(page, `${W}x${H}-${reduced ? 'reduced-' : ''}overlap-held`);
          await page.locator('#grabR').dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch' });
        }
      }
      await page.evaluate(() => { const s = hangOnPad.view.stage; s.updateCamera = s.originalUpdate; });
      await pose(2800, 2086);
      assert(await page.locator('.player-behind').count() === 0);
      if (reduced) assert(await page.locator('.itembtn .fill').evaluate((e) => getComputedStyle(e).transitionDuration === '0s'));
      const hostAt = await host.evaluate(() => {
        const h = hangOn;
        h.sim.step = () => {};
        h.sim.teleport(0, 100, 2086);
        h.sim.teleport(h.localIndex, 2800, 2086);
        h.stage.resize();
        h.stage.introT = 0;
        for (let i = 0; i < 180; i++) h.stage.updateCamera(h.sim, 1 / 60);
        h.stage.draw(h.sim, 0);
        return h.stage.toScreen(h.sim.players[h.localIndex].body);
      });
      assert(hostAt.x > 24 && hostAt.x < W - 240 && hostAt.y > 70 && hostAt.y < H - 54, JSON.stringify(hostAt));
      if (!reduced) await shot(host, `${W}x${H}-host-bottom-right`);
      await ctx.close();
      await hostCtx.close();
    }
  }
  const { page: tv } = await open({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  await tv.goto(`${BASE}/hang-on/?phone=0&level=space-43&fest=none`);
  await tv.waitForFunction(() => window.hangOn?.sim);
  await tv.locator('#kbBtn').click();
  await tv.locator('#startBtn').click();
  await tv.waitForFunction(() => hangOn.phase === 'playing');
  await shot(tv, 'tv-1280x720');
  assert(await tv.evaluate(() => !hangOn.phoneMode && !document.body.classList.contains('phone') && document.querySelector('#touch').hidden));
  assert.deepEqual(errors, []);
  await writeFile(resolve(out, 'measurements.json'), JSON.stringify(measurements, null, 2));
  console.log(`C23 browser checks PASS; screenshots and measurements: ${out}`);
} finally { await browser.close(); }
