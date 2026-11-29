/** Reusable deterministic ho-C24 checks. The CLI also runs these against a frozen old simulator. */
import { CFG } from './config';
import { forPlayers, leverRect, type Level, type Pt, type Rect } from './level';
import { circleHitsBar, circleHitsRect, liftChairs, liftParts, moverAt, pendulumAt, spinnerAngle, spinnerArm } from './motion';
import { chainPose, createSim, type Rules } from './world';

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

export interface TopologyCase {
  level: string; layout: number; rect: number; posture: 'ground' | 'air'; direction: number; pattern: 'continuous' | 'crawl';
}
export interface TopologyFailure extends TopologyCase { moved: number; maxPalmDepth: number; acquiredAnchor: boolean; deaths: number }
export interface TopologySkipped extends TopologyCase { reason: string }
export interface TopologyScan { cases: number; steps: number; failures: TopologyFailure[]; skipped: TopologySkipped[] }
/** The eight clean-palm hooks that exposed the C24 topology bug, not just penetration. */
export const topologyFixture = (): Level => ({
  id: 'topology-fixture', world: 'table', w: 1000, h: 1000, spawn: { x: 130, y: 416 },
  goal: { x: 900, y: 700, w: 80, h: 80 }, deathY: 1100,
  rects: [{ x: 100, y: 440, w: 600, h: 22 }, { x: 0, y: 800, w: 1000, h: 100 }],
});

/** Mirror a free arm around every thin static platform while the other hand pulls inward.
 * A clear body corridor and clear requested whole-arm pose make >40px a real escape, not a wall test.
 * Initial states are the only teleports; all subsequent state follows normal PadInput and 120Hz physics.
 */
export async function scanTopology(level: Level, layout: number, factory: SimFactory = createSim, only?: Pick<TopologyCase, 'posture' | 'direction' | 'pattern'> & { rect?: number }): Promise<TopologyScan> {
  const result: TopologyScan = { cases: 0, steps: 0, failures: [], skipped: [] };
  const laid = forPlayers(level, layout);
  for (const [index, rect] of laid.rects.entries()) {
    if (only?.rect !== undefined && only.rect !== index) continue;
    if (rect.h > 26 || rect.w < 150) continue;
    for (const posture of ['ground', 'air'] as const) for (const direction of [1, -1]) for (const pattern of ['continuous', 'crawl'] as const) {
      if (only && (only.posture !== posture || only.direction !== direction || only.pattern !== pattern)) continue;
      const key: TopologyCase = { level: level.id, layout, rect: index, posture, direction, pattern };
      const skip = (reason: string): void => { result.skipped.push({ ...key, reason }); };
      if (rect.grab === false || (rect.until ?? Infinity) < 5 || (rect.crumble ?? Infinity) < 5) { skip('anchor is ungrabbable or disappears during the probe'); continue; }
      const sim = await factory(level, layout, scanRules(level));
      sim.setPlayers(1);
      try {
        const p = sim.players[0]!;
        const x = direction > 0 ? rect.x + 30 : rect.x + rect.w - 30;
        const y = posture === 'ground' ? rect.y - CFG.bodyR : rect.y + rect.h + 38;
        const free = { x: direction > 0 ? rect.x - 1 : rect.x + rect.w + 1, y: posture === 'ground' ? rect.y + rect.h + 23 : rect.y - 25 };
        const anchor = { x: x + direction * 45, y: posture === 'ground' ? rect.y : rect.y + rect.h };
        const freeIndex = direction > 0 ? 0 : 1;
        const matches = (r?: Rect): boolean => !!r && r.x === rect.x && r.y === rect.y && r.w === rect.w && r.h === rect.h;
        const deathLine = Math.min(laid.deathY, sim.tideY ?? Infinity);
        if (y + CFG.bodyR >= deathLine) { skip('hook setup is already at the death line'); continue; }
        if (posture === 'air' && pattern === 'crawl') {
          const left = Math.min(x, x + direction * 48), right = Math.max(x, x + direction * 48);
          const floating = (laid.zerog ?? []).some((z) => z.x <= left && z.x + z.w >= right && z.y <= y && z.y + z.h >= y);
          const landing = laid.rects.some((r) => r.y >= y + CFG.bodyR && r.y < deathLine && r.x <= left - CFG.bodyR && r.x + r.w >= right + CFG.bodyR && (r.until ?? Infinity) >= 5 && (r.crumble ?? Infinity) >= 5);
          if (!floating && !landing) { skip('airborne release cycle has no safe landing or zero-gravity escape'); continue; }
        }
        if (Array.from({ length: 7 }, (_, i) => x + direction * i * 8).some((at) => at > laid.goal.x && at < laid.goal.x + laid.goal.w && y > laid.goal.y && y < laid.goal.y + laid.goal.h)) {
          skip('escape corridor reaches the goal and normally ends the simulation'); continue;
        }
        const solid = (col: Parameters<Parameters<typeof sim.world.forEachCollider>[0]>[0]): boolean => (sim as unknown as { solid(c: typeof col): boolean }).solid(col);
        const info = (sim as unknown as { info: Map<number, { kind: string; rect?: Rect }> }).info;
        let ambiguousAnchor = false;
        sim.world.forEachCollider((col) => {
          if (!solid(col)) return;
          const at = col.projectPoint(anchor, true);
          if (!at || (!at.isInside && Math.hypot(at.point.x - anchor.x, at.point.y - anchor.y) > 0.01)) return;
          const tag = info.get(col.handle);
          if (tag?.kind !== 'terrain' || !matches(tag.rect) || !col.parent()?.isFixed()) ambiguousAnchor = true;
        });
        if (ambiguousAnchor) { skip('intended static anchor coincides with another collider'); continue; }
        let blocked = false;
        for (let offset = 0; offset <= 48; offset += 8) {
          const at = { x: x + direction * offset, y };
          sim.world.forEachCollider((col) => {
            if (!solid(col)) return;
            const projected = col.projectPoint(at, true);
            if (projected && (projected.isInside || Math.hypot(projected.point.x - at.x, projected.point.y - at.y) < CFG.bodyR - 1)) blocked = true;
          });
          if ((laid.hazards ?? []).some((h) => h.x < at.x + CFG.bodyR + 8 && h.x + h.w > at.x - CFG.bodyR - 8 && h.y < y + CFG.bodyR + 8 && h.y + h.h > y - CFG.bodyR - 8)) blocked = true;
        }
        if (blocked) { skip('initial body or 48px escape corridor intersects a solid or hazard'); continue; }
        let palmBlocked = false;
        sim.world.forEachCollider((col) => { if (solid(col) && col.projectPoint(free, true)?.isInside) palmBlocked = true; });
        if (palmBlocked) { skip('initial free palm is embedded, not a clean-palm topology probe'); continue; }
        const arm = p.arms[freeIndex]!;
        const shoulder = { x: x + arm.side * CFG.shoulderDX, y: y + CFG.shoulderDY };
        const pose = chainPose(shoulder, { x: shoulder.x + direction * CFG.reach, y: shoulder.y });
        const segmentShape = arm.segs[0]!.collider(0).shape;
        const palmShape = arm.segs[CFG.armSegs - 1]!.collider(1).shape;
        sim.world.forEachCollider((col) => {
          if (!solid(col)) return;
          if (pose.centers.some((c, i) => col.intersectsShape(segmentShape, c, pose.angles[i]! + Math.PI / 2)) || col.intersectsShape(palmShape, pose.end, 0)) blocked = true;
        });
        if (blocked) { skip('requested whole-arm pose has no clear escape'); continue; }
        let hazardous = false;
        // Validate the entire hook, not just its body, before starting the input trace.
        // A released airborne hand can bob downward during the 0.3s reach phase.
        for (const drop of posture === 'air' && pattern === 'crawl' ? [0, 40, 80, 120] : [0]) {
          if (y + drop + CFG.bodyR >= deathLine) hazardous = true;
          for (let offset = 0; offset <= 48; offset += 8) {
            const dx = direction * offset;
            const shiftedFree = { x: free.x + dx, y: free.y + drop };
            const shiftedAnchor = { x: anchor.x + dx, y: anchor.y + drop };
            sim.teleport(0, x + dx, y + drop, { hands: direction > 0 ? [shiftedFree, shiftedAnchor] : [shiftedAnchor, shiftedFree] });
            if ((sim as unknown as { hazardHit(player: typeof p): unknown }).hazardHit(p)) hazardous = true;
            const parts = [{ at: p.body, r: CFG.bodyR * 0.85 }, ...p.arms.flatMap((a) => [{ at: a.hand, r: CFG.handR }, ...a.pts.slice(1, -1).map((at) => ({ at, r: CFG.segR }))])];
            // This is a local unhooking test, not an obstacle-avoidance replay:
            // exclude any deadly mechanism crossing the setup/corridor during its four seconds.
            for (let time = 0; time <= 4 && !hazardous; time += 1 / 30) {
              for (const moving of laid.movers ?? []) if (moving.deadly && (moving.until === undefined || moving.until > time)) {
                const at = moverAt(moving, time);
                if (parts.some((part) => circleHitsRect(part.at, part.r, { ...moving, ...at }))) hazardous = true;
              }
              for (const spinning of laid.spinners ?? []) if (spinning.deadly && (spinning.until === undefined || spinning.until > time)) {
                for (let arm = 0; arm < spinning.arms; arm++) if (parts.some((part) => circleHitsBar(part.at, part.r, spinnerArm(spinning, arm, spinnerAngle(spinning, time))))) hazardous = true;
              }
              for (const swinging of laid.pendulums ?? []) if (swinging.deadly) {
                const at = pendulumAt(swinging, time);
                if (parts.some((part) => Math.hypot(part.at.x - at.x, part.at.y - at.y) < part.r + (swinging.r ?? 34))) hazardous = true;
              }
            }
          }
        }
        if (hazardous) { skip('initial hook or released-hand bob corridor touches a hazard or death line'); continue; }
        sim.teleport(0, x, y, { hands: direction > 0 ? [free, anchor] : [anchor, free] });
        const continuous = { ax: direction, ay: 0, gl: direction < 0, gr: direction > 0 };
        let moved = 0, maxPalmDepth = 0, acquiredAnchor = false;
        for (let frame = 0; frame < 490; frame++) {
          sim.setInput(0, frame < 10 || pattern === 'continuous' ? continuous : crawlInput(direction, frame - 10));
          const before = sim.time;
          sim.step(CFG.step);
          if (sim.time === before) break;
          result.steps++;
          const grip = p.arms[1 - freeIndex]!.grip as { kind: string; rect?: Rect; target: { isFixed(): boolean } } | null;
          acquiredAnchor ||= !!grip && grip.kind === 'terrain' && matches(grip.rect) && grip.target.isFixed();
          if (!p.dead && !p.deaths) moved = Math.max(moved, direction * (p.body.x - x));
          if (!p.dead) for (const hand of p.arms) maxPalmDepth = Math.max(maxPalmDepth, (sim as unknown as { embedDepth(pt: Pt): number }).embedDepth(hand.hand));
        }
        result.cases++;
        if (moved <= 40 || maxPalmDepth > 0.5 || !acquiredAnchor) result.failures.push({ ...key, moved: +moved.toFixed(3), maxPalmDepth: +maxPalmDepth.toFixed(3), acquiredAnchor, deaths: p.deaths });
      } finally { sim.destroy(); }
    }
  }
  return result;
}
