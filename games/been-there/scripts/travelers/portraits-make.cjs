// Every traveler's portraits for the game: a strip of six moods (160 px each) and a big happy one (384).
//   node portraits-make.cjs <out dir>
const { execFileSync } = require('child_process');
const fs = require('fs');
const sharp = require('sharp');
const out = process.argv[2];
const KEYS = ['click', 'snooze', 'flaggy', 'packy', 'trunky', 'globey'];
// (the order of the game's moods, art/characters.tsx Mood; each at its gesture's most telling moment)
const MOODS = [['idle', null, 0.5], ['happy', 'cheer', 0.9], ['shock', 'shock', 0.5], ['sad', 'sad', 0.9], ['curious', 'think', 0.9], ['smug', 'smug', 0.9]];
const FRAME = { dist: 1.42, drop: 0.05, lift: 0.08, yaw: 0.38 };
const tmp = '/tmp/portraits';
fs.mkdirSync(tmp, { recursive: true });
const jobs = [];
for (const k of KEYS) {
  for (const [m, g, t] of MOODS) jobs.push([`${tmp}/${k}-${m}.png`, k, g, t, 320, FRAME]);
  jobs.push([`${tmp}/${k}-hero.png`, k, 'cheer', 0.9, 768, FRAME]);
}
fs.writeFileSync(`${tmp}/jobs.json`, JSON.stringify(jobs));
execFileSync('node', [__dirname + '/portrait.cjs', 'final', `${tmp}/jobs.json`], { stdio: 'inherit', env: process.env });
(async () => {
  for (const k of KEYS) {
    const cells = await Promise.all(MOODS.map(([m]) => sharp(`${tmp}/${k}-${m}.png`).resize(160, 160).toBuffer()));
    await sharp({ create: { width: 160 * MOODS.length, height: 160, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(cells.map((input, i) => ({ input, left: i * 160, top: 0 })))
      .webp({ quality: 80, alphaQuality: 90, effort: 6 })
      .toFile(`${out}/portrait-${k}.webp`);
    await sharp(`${tmp}/${k}-hero.png`).resize(384, 384).webp({ quality: 80, alphaQuality: 90, effort: 6 }).toFile(`${out}/portrait-${k}-hero.webp`);
  }
  for (const f of fs.readdirSync(out).filter((f) => f.startsWith('portrait-'))) console.log(f, fs.statSync(`${out}/${f}`).size);
})();
