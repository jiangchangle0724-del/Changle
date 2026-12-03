const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const films = process.env.FILM ? process.env.FILM.split(',') : [];
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() !== 'log') console.log('console', m.type(), m.text().slice(0, 300)); });
  await page.goto('http://127.0.0.1:8790/index.html');
  await page.waitForFunction(() => window.castReady);
  const t0 = Date.now();
  const a = await page.evaluate((p) => window.makeClips(p), plan);
  fs.mkdirSync('out/raw', { recursive: true }); fs.mkdirSync('out/look', { recursive: true });
  fs.writeFileSync('out/raw/anims.glb', Buffer.from(a.glb, 'base64'));
  console.log('clips', a.names.join(' '), Buffer.from(a.glb, 'base64').length, 'bytes', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  for (const f of films) {
    const [name, add, times, base] = f.split(':');
    const ts = times.split('/').map(Number);
    const r = await page.evaluate(([n, ad, t, b]) => window.film(n, t, { additive: ad === 'a', base: b || 'idle' }), [name, add, ts, base]);
    r.imgs.forEach((im, i) => fs.writeFileSync(`out/look/${name}.${i}.png`, Buffer.from(im.split(',')[1], 'base64')));
    console.log('film', name, r.imgs.length);
  }
  for (const m of plan.cast) {
    if (only && !only.includes(m.key)) continue;
    const r = await page.evaluate((mm) => window.makeMember(mm), m);
    fs.writeFileSync(`out/raw/${m.key}.glb`, Buffer.from(r.glb, 'base64'));
    r.views.forEach((im, i) => fs.writeFileSync(`out/look/${m.key}.v${i}.png`, Buffer.from(im.split(',')[1], 'base64')));
    console.log('member', m.key, Buffer.from(r.glb, 'base64').length);
  }
  await browser.close();
})();
