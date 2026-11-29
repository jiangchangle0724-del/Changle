/** Reusable deterministic ho-C24 checks. The CLI also runs these against a frozen old simulator. */
import { CFG } from './config';
import { forPlayers, leverRect, type Level, type Pt, type Rect } from './level';
import { liftChairs, liftParts, moverAt, pendulumAt, spinnerAngle, spinnerArm } from './motion';
import { createSim, type Rules } from './world';

export type SimFactory = typeof createSim;
/** Match the real level pools: gold needs its ingot and individual spawn positions. */
export function scanRules(level: Level): Rules {
  const mode = level.ingot ? 'gold' : level.arena ? 'last' : level.id.startsWith('team-') ? 'team' : 'climb';
  const number = Number(/(\d+)$/.exec(level.id)?.[1] ?? Infinity);
  const tier = level.tier ?? (number <= 6 ? 0 : number <= 12 ? 1 : 2);
  const stamina = level.stamina && mode === 'climb' && tier >= 1 ? (tier === 2 ? 'hard' : 'medium') : undefined;
  return stamina ? { mode, stamina } : { mode };
}
export interface StartFailure { level: string; players: number; direction: number; player: number; moved: number; deaths: number }
/** Real controls: reach toward the floor, grab and pull, release to repeat. No teleport or walking. */
export function crawlInput(direction: number, frame: number): { ax: number; ay: number; gl: boolean; gr: boolean } {
  const phase = frame % 120;
  return phase < 36
    ? { ax: direction * 0.6, ay: 0.8, gl: false, gr: false }
    : { ax: direction, ay: 0, gl: direction < 0, gr: direction > 0 };
}
/** Each direction starts from the real initial pose. */
export async function scanStartup(level: Level, players: number, factory: SimFactory = createSim): Promise<StartFailure[]> {
  const failures: StartFailure[] = [];
  for (const direction of [-1, 1]) {
    const sim = await factory(level, players, scanRules(level));
    try {
      const start = sim.players.map((p) => ({ ...p.body }));
      const moved = start.map(() => 0);
      for (let f = 0; f < 240; f++) {
        for (let i = 0; i < players; i++) sim.setInput(i, crawlInput(direction, f));
        sim.step(CFG.step);
        sim.players.forEach((p, i) => {
          // A death/respawn must not count as movement away from the spawn.
          if (!p.dead && p.deaths === 0) moved[i] = Math.max(moved[i]!, direction * (p.body.x - start[i]!.x));
        });
      }
      sim.players.forEach((p, i) => {
        if (moved[i]! <= 40) failures.push({ level: level.id, players, direction, player: i, moved: +moved[i]!.toFixed(2), deaths: p.deaths });
      });
    } finally { sim.destroy(); }
  }
  return failures;
}

export interface OverlapFailure { level: string; layout: number; gap: number; moved: number[] }
/** A duplicate phone spawn must separate under opposite real reach/grab/pull controls. */
export async function scanOverlap(level: Level, factory: SimFactory = createSim): Promise<OverlapFailure[]> {
  const layout = supportedCounts(level).find((n) => n >= 2);
  if (layout === undefined) return [];
  const sim = await factory(level, layout, scanRules(level));
  try {
    const at = { ...sim.players[0]!.body };
    sim.teleport(0, at.x, at.y);
    sim.teleport(1, at.x, at.y);
    const moved = [0, 0];
    let gap = 0;
    for (let f = 0; f < 240; f++) {
      for (let i = 0; i < 2; i++) sim.setInput(i, crawlInput(i === 0 ? -1 : 1, f));
      sim.step(CFG.step);
      const [a, b] = sim.players;
      if (a!.dead || b!.dead || a!.deaths || b!.deaths) continue;
      gap = Math.max(gap, b!.body.x - a!.body.x);
      for (let i = 0; i < 2; i++) moved[i] = Math.max(moved[i]!, (i === 0 ? -1 : 1) * (sim.players[i]!.body.x - at.x));
    }
    return gap >= CFG.bodyR * 2 && moved.every((m) => m > 40) ? [] : [{ level: level.id, layout, gap: +gap.toFixed(2), moved: moved.map((m) => +m.toFixed(2)) }];
  } finally { sim.destroy(); }
}

export function supportedCounts(level: Level): number[] {
  const [min, max] = level.v2 && level.players ? level.players : [1, 6];
  return Array.from({ length: Math.min(6, max) - Math.max(1, min) + 1 }, (_, i) => i + Math.max(1, min));
}

export interface HandSite extends Pt { label: string; aim: Pt }
/** Sample every solid's edges, underside, wall corners and ceiling, including each moving mechanism. */
export function handSites(level: Level): HandSite[] {
  const sites: HandSite[] = [];
  const addRect = (r: Rect, label: string): void => {
    const yTop = r.y - CFG.bodyR - 2;
    const yUnder = r.y + r.h + CFG.bodyR + 2;
    for (const [x, side] of [[r.x - CFG.bodyR - 2, 'left'], [r.x + r.w + CFG.bodyR + 2, 'right']] as const) {
      sites.push({ x, y: yTop, label: `${label}:${side}-edge`, aim: { x: side === 'left' ? 1 : -1, y: 1 } });
      sites.push({ x, y: yUnder, label: `${label}:${side}-corner`, aim: { x: side === 'left' ? 1 : -1, y: -1 } });
    }
    sites.push({ x: r.x + r.w / 2, y: yUnder, label: `${label}:underside`, aim: { x: 0, y: -1 } });
    sites.push({ x: r.x + r.w / 2, y: yTop, label: `${label}:top`, aim: { x: 0, y: 1 } });
    if (r.h > 80) for (const side of [-1, 1]) sites.push({ x: r.x + (side < 0 ? -CFG.bodyR - 2 : r.w + CFG.bodyR + 2), y: r.y + r.h / 2, label: `${label}:wall-${side}`, aim: { x: -side, y: 0 } });
  };
  for (const key of ['rects', 'fading', 'springs', 'crates', 'plates', 'gates', 'vents'] as const) (level[key] ?? []).forEach((r, i) => addRect(r, `${key}[${i}]`));
  (level.movers ?? []).forEach((r, i) => addRect({ ...r, ...moverAt(r, 0) }, `movers[${i}]`));
  (level.seesaws ?? []).forEach((r, i) => addRect({ x: r.pivot.x - r.w / 2, y: r.pivot.y - (r.h ?? 14) / 2, w: r.w, h: r.h ?? 14 }, `seesaws[${i}]`));
  (level.spinners ?? []).forEach((s, i) => {
    for (let j = 0; j < s.arms; j++) {
      const a = spinnerArm(s, j, spinnerAngle(s, 0));
      sites.push({ x: a.x, y: a.y + CFG.bodyR + a.h / 2 + 2, label: `spinners[${i}]:arm-${j}`, aim: { x: 0, y: -1 } });
    }
  });
  (level.pendulums ?? []).forEach((p, i) => { const at = pendulumAt(p, 0); sites.push({ x: at.x, y: at.y + (p.r ?? 34) + CFG.bodyR + 2, label: `pendulums[${i}]`, aim: { x: 0, y: -1 } }); });
  (level.lifts ?? []).forEach((l, i) => liftChairs(l, 0).forEach((c, j) => { if (c.on) for (const [part, r] of Object.entries(liftParts(l))) addRect({ ...r, x: r.x + c.x, y: r.y + c.y }, `lifts[${i}]:${j}:${part}`); }));
  (level.boulders ?? []).forEach((p, i) => sites.push({ x: p.x + (p.r ?? CFG.boulderR) + CFG.bodyR + 2, y: p.y, label: `boulders[${i}]`, aim: { x: -1, y: 0 } }));
  const carry = (at: Pt, w: number, h: number, label: string): void => addRect({ x: at.x - w / 2, y: at.y - h / 2, w, h }, label);
  (level.keys ?? []).forEach((p, i) => carry(p, CFG.keyW, CFG.keyH, `keys[${i}]`));
  (level.lanterns ?? []).forEach((p, i) => carry(p, CFG.lanternW, CFG.lanternH, `lanterns[${i}]`));
  if (level.tray?.[0]) carry(level.tray[0], CFG.trayW, CFG.trayH, 'tray[0]');
  if (level.ingot) carry(level.ingot, 46, 26, 'ingot');
  (level.levers ?? []).forEach((l, i) => addRect(leverRect(l), `levers[${i}]`));
  return sites;
}

export interface HandFailure { level: string; layout: number; site: string; maxDepth: number; maxRun: number; embeddedSteps: number; heldSteps: number; first: { frame: number; arm: number; at: Pt; held: boolean } }
export interface HandSkipped { level: string; layout: number; site: string; at: Pt; reason: 'initial body intersects solid' }
export interface HandScan { sites: number; skipped: HandSkipped[]; steps: number; palmChecks: number; gripSteps: number; failures: HandFailure[] }
const seedOf = (s: string): number => { let v = 2166136261; for (let i = 0; i < s.length; i++) v = Math.imul(v ^ s.charCodeAt(i), 16777619); return v >>> 0; };
function random(seed: number): () => number { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }
/** Every 120Hz substep is checked. Gripped hands count too; 0.5px allows solver roundoff only. */
export async function scanHands(level: Level, layout: number, seconds = 3, factory: SimFactory = createSim): Promise<HandScan> {
  const result: HandScan = { sites: 0, skipped: [], steps: 0, palmChecks: 0, gripSteps: 0, failures: [] };
  const sites = handSites(forPlayers(level, layout));
  for (const site of sites) {
    // Reset the entire simulator for each site so clocks, hazards, deaths and props do not leak.
    const sim = await factory(level, layout, scanRules(level));
    sim.setPlayers(1); // Keep this player count's terrain without unrelated players in each probe.
    try {
      let bodyBlocked = false;
      sim.world.forEachCollider((col) => {
        if (!(sim as unknown as { solid(c: typeof col): boolean }).solid(col)) return;
        const projected = col.projectPoint(site, true);
        if (projected && (projected.isInside || Math.hypot(projected.point.x - site.x, projected.point.y - site.y) < CFG.bodyR - 1)) bodyBlocked = true;
      });
      if (bodyBlocked) {
        result.skipped.push({ level: level.id, layout, site: site.label, at: { x: site.x, y: site.y }, reason: 'initial body intersects solid' });
        continue; // Adjacent solids can make a nominal edge an impossible body pose.
      }
      sim.teleport(0, site.x, site.y);
      const p = sim.players[0]!;
      const rand = random(seedOf(`${level.id}|${layout}|${site.label}`));
      const run = [0, 0];
      let maxRun = 0, maxDepth = 0, embeddedSteps = 0, heldSteps = 0;
      let first: HandFailure['first'] | undefined;
      let input = { ax: site.aim.x, ay: site.aim.y, gl: false, gr: false };
      for (let f = 0; f < Math.round(seconds / CFG.step); f++) {
        // Reach first, then hold alternating/both hands while random directions pull against corners.
        if (f % 24 === 0) input = f < 72 ? { ax: site.aim.x, ay: site.aim.y, gl: f >= 24, gr: f >= 48 } : { ax: rand() * 2 - 1, ay: rand() * 2 - 1, gl: rand() < 0.7, gr: rand() < 0.7 };
        sim.setInput(0, input);
        const before = sim.time;
        sim.step(CFG.step);
        if (sim.time === before) break; // Finished last-player arenas stop advancing physics.
        result.steps++;
        if (p.dead) { run.fill(0); continue; }
        for (let a = 0; a < 2; a++) {
          const arm = p.arms[a]!;
          result.palmChecks++;
          if (arm.grip) result.gripSteps++;
          const depth = (sim as unknown as { embedDepth(pt: Pt): number }).embedDepth(arm.hand);
          run[a] = depth > 0.5 ? run[a]! + 1 : 0;
          if (depth > 0.5) {
            embeddedSteps++;
            if (arm.grip) heldSteps++;
            first ??= { frame: f, arm: a, at: { ...arm.hand }, held: !!arm.grip };
            maxRun = Math.max(maxRun, run[a]!);
            maxDepth = Math.max(maxDepth, depth);
          }
        }
      }
      result.sites++;
      if (first) result.failures.push({ level: level.id, layout, site: site.label, maxDepth: +maxDepth.toFixed(3), maxRun: +(maxRun * CFG.step).toFixed(3), embeddedSteps, heldSteps, first });
    } finally { sim.destroy(); }
  }
  return result;
}

/** Scan each distinct player-count arrangement instead of identical terrain six times. */
export function handLayouts(level: Level): number[] {
  const seen = new Set<string>();
  return supportedCounts(level).filter((n) => { const key = JSON.stringify(forPlayers(level, n)); if (seen.has(key)) return false; seen.add(key); return true; });
}
