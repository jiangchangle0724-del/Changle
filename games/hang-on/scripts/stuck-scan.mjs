#!/usr/bin/env node
// ho-C24 reproducible scan: node scripts/stuck-scan.mjs [--startup|--hands|--topology] [--ids multi-04,table-15]
// --physics PATH uses a frozen esbuild bundle exporting createSim (for before/after comparison).
// --seconds N controls hand probes (default 3). --json PATH saves all findings; stdout stays compact.
import { build } from 'esbuild';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const ids = option('--ids')?.split(',');
const seconds = Number(option('--seconds') ?? 3);
const scanStartup = !args.includes('--hands') && !args.includes('--topology');
const scanHands = !args.includes('--startup') && !args.includes('--topology');
const scanTopology = !args.includes('--startup') && !args.includes('--hands');
if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('--seconds must be positive');
const temporary = await mkdtemp(join(tmpdir(), 'hang-on-stuck-'));
try {
  const bundle = join(temporary, 'scan.mjs');
  await build({ stdin: { contents: "export * from './src/physics/stuck-scan'; export {createSim} from './src/physics/world'; export {arenaLevels,goldArenas} from './src/physics/arenas'; export {sampleLevel,machinesLevel,gatesLevel,kitchenLevel,snowLevel,houseLevel,spaceLevel,gadgetsLevel,boulderLevel,scrollLevel,showcaseLevel} from './src/physics/level';", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', outfile: bundle, logLevel: 'silent' });
  const check = await import(pathToFileURL(bundle).href);
  const factory = option('--physics') ? (await import(pathToFileURL(resolve(option('--physics'))).href)).createSim : check.createSim;
  const levels = [];
  for (const sub of ['', 'multi', 'team', 'fest']) {
    const dir = join(root, 'levels', sub);
    for (const file of (await readdir(dir)).filter((f) => f.endsWith('.json')).sort()) levels.push(JSON.parse(await readFile(join(dir, file), 'utf8')));
  }
  levels.push(...check.arenaLevels(), ...check.goldArenas(), check.showcaseLevel(), check.sampleLevel(), check.machinesLevel('table'), check.machinesLevel('van'), check.gatesLevel(), check.kitchenLevel(), check.snowLevel(), check.houseLevel(), check.spaceLevel(), check.gadgetsLevel(), check.boulderLevel(), check.scrollLevel());
  const selected = levels.filter((l) => !ids || ids.includes(l.id));
  if (!selected.length) throw new Error('No matching levels');
  const report = { levels: selected.length, rules: Object.fromEntries(selected.map((l) => [l.id, check.scanRules(l)])), startupCases: 0, startupFailures: [], overlapCases: 0, overlapFailures: [], handLayouts: 0, handSites: 0, handSkipped: [], handSteps: 0, palmChecks: 0, gripSteps: 0, handFailures: [], topologyCases: 0, topologySteps: 0, topologyFailures: [], topologySkipped: [] };
  for (const level of selected) {
    let startup = 0, hands = 0, topology = 0;
    if (scanStartup) for (const n of check.supportedCounts(level)) {
      const failures = await check.scanStartup(level, n, factory);
      report.startupCases += n * 2;
      report.startupFailures.push(...failures);
      startup += failures.length;
    }
    if (scanStartup && check.supportedCounts(level).some((n) => n >= 2)) { report.overlapCases++; report.overlapFailures.push(...await check.scanOverlap(level, factory)); }
    if (scanHands) for (const n of check.handLayouts(level)) {
      const finding = await check.scanHands(level, n, seconds, factory);
      report.handLayouts++;
      report.handSites += finding.sites;
      report.handSkipped.push(...finding.skipped);
      report.handSteps += finding.steps;
      report.palmChecks += finding.palmChecks;
      report.gripSteps += finding.gripSteps;
      report.handFailures.push(...finding.failures);
      hands += finding.failures.length;
    }
    if (scanTopology) for (const n of check.handLayouts(level)) {
      const finding = await check.scanTopology(level, n, factory);
      report.topologyCases += finding.cases;
      report.topologySteps += finding.steps;
      report.topologyFailures.push(...finding.failures);
      report.topologySkipped.push(...finding.skipped);
      topology += finding.failures.length;
    }
    console.log(`${level.id}: startup=${startup} hand-sites=${hands} topology=${topology}`);
    // Preserve useful progress if interrupted during the exhaustive sweep.
    if (option('--json')) await writeFile(resolve(option('--json')), JSON.stringify(report, null, 2));
  }
  console.log(JSON.stringify({ ...report, rules: undefined, handSkipped: report.handSkipped.length, topologySkipped: report.topologySkipped.length, topologyFailures: report.topologyFailures.length, startupFailures: report.startupFailures.length, overlapFailures: report.overlapFailures.length, handFailures: report.handFailures.length, embeddedSteps: report.handFailures.reduce((n, f) => n + f.embeddedSteps, 0), heldEmbeddedSteps: report.handFailures.reduce((n, f) => n + f.heldSteps, 0) }, null, 2));
  process.exitCode = report.startupFailures.length || report.overlapFailures.length || report.handFailures.length || report.topologyFailures.length ? 1 : 0;
} finally { await rm(temporary, { recursive: true, force: true }); }
