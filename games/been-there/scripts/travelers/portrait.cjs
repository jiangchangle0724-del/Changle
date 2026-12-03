// Drive www/portrait.html (served at 127.0.0.1:8790, as for bake.cjs): `node portrait.cjs names <key>`
// lists a traveler's head and spine bones; `node portrait.cjs final jobs.json` renders a list of
// [file, key, gesture or null, time, size, framing] (portraits-make.cjs writes it).
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const mode = process.argv[2];
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 200)); });
    await page.goto('http://127.0.0.1:8790/portrait.html');
    await page.waitForFunction(() => window.portraitReady);
    if (mode === 'names') {
      const n = await page.evaluate((k) => window.names(k), process.argv[3] || 'click');
      console.log(n.filter((x) => /head|neck|spine|prop/i.test(x)).join(' '));
    } else {
      // jobs: JSON list of [file, key, gesture|null, t, size, opts]
      const jobs = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
      for (const [file, key, gesture, t, size, opts] of jobs) {
        const [img] = await page.evaluate(([k, g, tt, s, o]) => window.portrait(k, g, [tt], s, o), [key, gesture, t, size, opts || {}]);
        fs.writeFileSync(file, Buffer.from(img.split(',')[1], 'base64'));
      }
      console.log('done', jobs.length);
    }
  } finally {
    await browser.close();
  }
})();
