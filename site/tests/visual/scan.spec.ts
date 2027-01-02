import type { CDPSession, Page } from '@playwright/test';
import QRCode from 'qrcode';
import { expect, test } from './fixtures';

/* The camera that reads QR codes (src/online/Viewfinder.tsx, lens.ts), pointed at a TV across the room. Steve, 2027-01-01,
   on the sofa: two fingers on the picture made the page bigger, not the picture, and the code was never read.
   The camera here is a drawing of that room, with an iPhone's zoom: nearer, there is more to see, as through a real one. */

const CODE = 'https://changle.ca/t/GTMD?from=qr';

/** `dots`: how many of the camera's dots one square of the code is wide before any zoom. `own`: how far the camera zooms by itself (none: it can't). */
async function scanner(page: Page, { dots, own }: { dots: number; own?: number }) {
  const { size, data } = QRCode.create(CODE, { errorCorrectionLevel: 'M' }).modules;
  await page.addInitScript(({ size, data, dots, own }) => {
    localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', players: [], sound: false }));
    const code = document.createElement('canvas');
    code.width = code.height = (size + 6) * 16;
    const ink = code.getContext('2d')!;
    ink.fillStyle = '#fff';
    ink.fillRect(0, 0, code.width, code.height);
    ink.fillStyle = '#0e0c22';
    data.forEach((on, i) => on && ink.fillRect(((i % size) + 3) * 16, (Math.floor(i / size) + 3) * 16, 16, 16));
    navigator.mediaDevices.getUserMedia = async () => {
      let zoom = 1;
      const room = document.createElement('canvas');
      room.width = 1080;
      room.height = 1920;
      const g = room.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      const draw = () => {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = '#4a4038';
        g.fillRect(0, 0, 1080, 1920);
        g.setTransform(zoom, 0, 0, zoom, 540, 960);
        g.fillStyle = '#131030';
        g.fillRect(-380, -240, 760, 430);
        g.fillStyle = '#8c86ff';
        for (let i = 0; i < 9; i++) g.fillRect(-340, -200 + i * 40, 120 + ((i * 53) % 90), 14);
        const side = (size + 6) * dots;
        g.filter = 'blur(0.6px)';
        g.drawImage(code, 40 - side / 2, -30 - side / 2, side, side);
        g.filter = 'none';
      };
      draw();
      // (a stream only has a new picture when something was drawn)
      let tick = 0;
      window.setInterval(() => (g.setTransform(1, 0, 0, 1, 0, 0), (g.fillStyle = tick++ % 2 ? '#000' : '#111'), g.fillRect(0, 0, 2, 2)), 100);
      const stream = room.captureStream(10);
      const [track] = stream.getVideoTracks();
      track.getCapabilities = () => (own ? { zoom: { min: 1, max: own } } : {}) as MediaTrackCapabilities;
      track.getSettings = () => ({ facingMode: 'environment', ...(own ? { zoom } : {}) });
      track.applyConstraints = async asked => {
        zoom = (asked?.advanced?.[0] as { zoom?: number } | undefined)?.zoom ?? zoom;
        draw();
      };
      return stream;
    };
  }, { size, data: Array.from(data), dots, own });
  await page.goto('/');
  await page.locator('.dock-join').tap();
  await page.locator('.join-scan').tap();
}

const scale = (page: Page) => page.evaluate(() => window.visualViewport!.scale);

/** Two fingers round `at`, moved apart from `a` to `b` of the phone's points. */
async function pinch(cdp: CDPSession, at: { x: number; y: number }, a: number, b: number) {
  const fingers = (apart: number) => [{ x: at.x - apart / 2, y: at.y, id: 0 }, { x: at.x + apart / 2, y: at.y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(a) });
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(a + ((b - a) * i) / 12) });
    await new Promise(on => setTimeout(on, 16));
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const middle = async (page: Page, of: string) => {
  const box = (await page.locator(of).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test('a code on a TV across the room is read as it is', async ({ page }) => {
  await scanner(page, { dots: 2.1, own: 10 });
  await expect(page).toHaveURL(/\/t\/GTMD/);
});

test('two fingers on the picture bring the camera nearer, and not the page', async ({ page, context }) => {
  await scanner(page, { dots: 1, own: 10 });
  await expect(page.locator('.ui-sheet-up .scan-steps')).toBeVisible();
  const cdp = await context.newCDPSession(page);
  // (on the words under it they are the page's, as everywhere: that this counts as a pinch here)
  const words = await middle(page, '.scan-status');
  await pinch(cdp, words, 100, 260);
  // (and back on the same words: with the page zoomed, Chrome counts a finger's place from the corner of what is in sight, so the
  // same numbers as before were now and then on the picture, where two fingers are the camera's. Once it has stopped moving)
  const sight = { x: 0, y: 0 };
  await expect
    .poll(async () => {
      const was = `${await scale(page)} ${sight.x} ${sight.y}`;
      await page.waitForTimeout(150);
      Object.assign(sight, await page.evaluate(() => ({ x: window.visualViewport!.offsetLeft, y: window.visualViewport!.offsetTop })));
      const is = await scale(page);
      return is > 1.3 && was === `${is} ${sight.x} ${sight.y}`;
    })
    .toBe(true);
  await pinch(cdp, { x: words.x - sight.x, y: words.y - sight.y }, 300, 60);
  await expect.poll(() => scale(page)).toBe(1);
  // too far away: nothing so far
  await page.waitForTimeout(1200);
  await expect(page).toHaveURL('/');
  await pinch(cdp, await middle(page, '.scan-view'), 100, 300);
  expect(await scale(page)).toBe(1);
  await expect(page).toHaveURL(/\/t\/GTMD/);
});

test('the three steps; and a camera without a zoom of its own shows its middle', async ({ page, context }) => {
  await scanner(page, { dots: 0.4 });
  const lit = page.locator('.scan-steps [aria-pressed="true"]');
  const shown = () => page.locator('.scan-view video').evaluate(v => new DOMMatrix(getComputedStyle(v).transform).a);
  await expect(lit).toHaveText('1×');
  await page.getByRole('button', { name: '镜头 2×' }).tap();
  await expect(lit).toHaveText('2×');
  expect(await shown()).toBe(2);
  const cdp = await context.newCDPSession(page);
  await pinch(cdp, await middle(page, '.scan-view'), 80, 120);
  await expect(lit).toHaveText('3×');
  expect(await shown()).toBeCloseTo(3, 1);
  // as near as it goes, and back
  await pinch(cdp, await middle(page, '.scan-view'), 40, 240);
  await expect(lit).toHaveText('4×');
  await page.getByRole('button', { name: '镜头 1×' }).tap();
  await expect(lit).toHaveText('1×');
  expect(await shown()).toBe(1);
  expect(await scale(page)).toBe(1);
  for (const key of await page.locator('.scan-steps button').all()) {
    const box = (await key.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
  }
});
