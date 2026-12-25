#!/usr/bin/env node
// 示范（12-24）：一个人玩卡住了，叫陪练把这一段做一遍给你看（src/lessons.ts）。一个人能过的每一关，拿录好的单人回放
// （levels/replays/，节日关在 levels/fest/replays/）真的在物理里跑一遍，记成 src/lessons/关.json。
//   npm run lessons            重做每一份
//   npm run lessons -- table-01 van-07   只看这几关录成什么样（不写）
// 改了关卡、换了回放，就要重跑；src/lessons.test.ts 会查对不对得上。
import { build } from 'esbuild';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src/lessons');
const only = process.argv.slice(2);

/** levels.ts 里的 import.meta.glob（vite 的）：照样把 levels/ 下的 json 读进来。 */
globalThis.__levelFiles = (pattern) => {
  const dir = resolve(root, 'src', pattern.replace(/\/\*\.json$/, ''));
  return Object.fromEntries((existsSync(dir) ? readdirSync(dir) : []).filter((f) => f.endsWith('.json')).map((f) => [`${pattern.replace('*.json', '')}${f}`, JSON.parse(readFileSync(join(dir, f), 'utf8'))]));
};
const tmp = await mkdtemp(join(tmpdir(), 'hang-on-lessons-'));
const file = join(tmp, 'game.mjs');
await build({
  stdin: { contents: `export { recordLesson } from './src/host/lesson-record'; export { FEST_LEVELS, ruleTierOfLevel, SOLO_LEVELS } from './src/levels';`, resolveDir: root },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: file,
  logLevel: 'silent',
  loader: { '.css': 'empty', '.woff2': 'empty' },
  define: { 'import.meta.glob': 'globalThis.__levelFiles' },
});
const g = await import(pathToFileURL(file).href);
await rm(tmp, { recursive: true, force: true });

// 困难的那几关只有一个人玩，回放的名字里不写人数
const replayOf = (id) => [`levels/replays/${id}.p1.json`, `levels/replays/${id}.json`, `levels/fest/replays/${id}.p1.json`].map((p) => join(root, p)).find(existsSync);
if (!only.length) {
  await mkdir(out, { recursive: true });
  for (const f of await readdir(out)) if (f.endsWith('.json')) await rm(join(out, f));
}
let size = 0;
for (const level of [...g.SOLO_LEVELS, ...g.FEST_LEVELS]) {
  if (only.length && !only.includes(level.id)) continue;
  const from = replayOf(level.id);
  if (!from) {
    console.log(`${level.id} 没有单人回放，没有示范`);
    continue;
  }
  const f = await g.recordLesson(level, g.ruleTierOfLevel(level), readFileSync(from, 'utf8'));
  const text = `${JSON.stringify(f)}\n`;
  size += text.length;
  const legs = f.legs.map(([cp, a, b]) => (b > a ? `${cp + 1}：${((b - a) / 20).toFixed(1)}s` : `${cp + 1}：没有`)).join(' ');
  console.log(`${level.id} ${level.name?.zh ?? ''}  ${(f.n / 20).toFixed(1)} 秒 ${(text.length / 1024).toFixed(1)} KB  ${legs}  歇脚 ${f.rest.filter((r) => r[2]).length} 站 ${f.rest.filter((r) => !r[2]).length} 挂  机关 ${f.vary.length} 列`);
  if (!only.length) await writeFile(join(out, `${level.id}.json`), text);
}
console.log(`一共 ${(size / 1024).toFixed(0)} KB`);
