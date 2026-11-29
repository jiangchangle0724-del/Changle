#!/usr/bin/env node
// 开局能不能动（C24）：每关、每种人数，用真玩家的爬法往左、往右各试 2 秒，列出被困在出生地方的人。
// node scripts/stuck-scan.mjs [--ids table-06,multi-04] [--physics bundle.mjs]
// --physics 换一个打好包、导出 createSim 的物理（比如老版本的 main），用来比改前改后。有人被困退出码是 1。
import { build } from 'esbuild';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const ids = option('--ids')?.split(',');
const temporary = await mkdtemp(join(tmpdir(), 'hang-on-stuck-'));
try {
  const bundle = join(temporary, 'scan.mjs');
  await build({ stdin: { contents: "export * from './src/physics/stuck-scan'; export {createSim} from './src/physics/world'; export {arenaLevels,goldArenas} from './src/physics/arenas';", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', outfile: bundle, logLevel: 'silent' });
  const check = await import(pathToFileURL(bundle).href);
  const factory = option('--physics') ? (await import(pathToFileURL(resolve(option('--physics'))).href)).createSim : check.createSim;
  const levels = [];
  for (const sub of ['', 'multi', 'team', 'fest']) {
    const dir = join(root, 'levels', sub);
    for (const file of (await readdir(dir)).filter((f) => f.endsWith('.json')).sort()) levels.push(JSON.parse(await readFile(join(dir, file), 'utf8')));
  }
  levels.push(...check.arenaLevels(), ...check.goldArenas());
  const selected = levels.filter((l) => !ids || ids.includes(l.id));
  if (!selected.length) throw new Error('No matching levels');
  let cases = 0;
  const trapped = [];
  for (const level of selected) {
    for (const n of check.supportedCounts(level)) {
      cases += n;
      trapped.push(...(await check.scanStartup(level, n, factory)));
    }
  }
  for (const t of trapped) console.log(`${t.level} ${t.players}P: P${t.player + 1} 往左 ${t.left}px 往右 ${t.right}px`);
  console.log(`${selected.length} 关，${cases} 人次，被困 ${trapped.length}`);
  process.exitCode = trapped.length ? 1 : 0;
} finally {
  await rm(temporary, { recursive: true, force: true });
}
