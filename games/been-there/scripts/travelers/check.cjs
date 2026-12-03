const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [key, base, gesture, times, out] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 200)); });
  await page.goto('http://127.0.0.1:8790/check.html');
  await page.waitForFunction(() => window.checkReady);
  const r = await page.evaluate(([k, b, g, t]) => window.check(k, b, g === '-' ? null : g, t.split(',').map(Number)), [key, base, gesture, times]);
  r.imgs.forEach((im, i) => fs.writeFileSync(`${out}.${i}.png`, Buffer.from(im.split(',')[1], 'base64')));
  delete r.imgs;
  console.log(JSON.stringify(r));
  await browser.close();
})();
