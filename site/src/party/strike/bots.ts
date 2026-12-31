/**
 * 趁热打铁: whoever isn't there is played by the house. It sees only what a player sees, and all it gives back is what a
 * hand gives: where it aims and whether it fires (sim.ts, `hand`). One phone plays for all of them and sends their hands
 * on like everyone else's, so in here the sums needn't come out the same on every phone.
 */
import { FIRE, FIVE, ICE, L, LAMP, NIAN, POST, TURN, W, hand, rng, type Lamp, type Puck, type Table } from "./sim";

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const SPEED = 27;

/** What the house keeps in mind for one spout: its own dice, when it looks up next, which puck or lantern it is after. */
export type Mind = {
  rand: () => number;
  look: number;
  n: number;
  hold: number;
  wait: number;
  gape: number;
  want: number;
  fire: boolean;
  puck: Puck | null;
  lamp: Lamp | null;
  last: number;
  ux: number;
  uz: number;
  tx: number | null;
  tz: number | null;
};
export const newMind = (seed: number): Mind => ({
  rand: rng(seed * 7919 + 13),
  look: 0,
  n: 0,
  hold: 0,
  wait: 0,
  gape: 0,
  want: 0,
  fire: false,
  puck: null,
  lamp: null,
  last: -1,
  ux: 0,
  uz: 0,
  tx: null,
  tz: null,
});

/** One look at the table and one move of the hand. `skill` is 0 (apprentice) to 1 (grandmaster): how fast it turns, how steady it is, how often it looks up. */
export function think(g: Table, i: number, mind: Mind, skill: number, dt: number): number {
  const S = g.men[i];
  const side = S.s;
  const me = side ? -1 : 1;
  const r = mind.rand;
  mind.look -= dt;
  mind.n = (mind.n || side * 9 + i * 2.7) + dt;
  mind.hold -= dt;
  let tx = 0;
  let tz = 0;
  let go = true;
  const mz = me * (L + 0.75);
  if (g.mode === LAMP) {
    if (mind.look <= 0 || !mind.lamp) {
      // (one bead lights one lantern: the better it is, the sooner it turns to the next, and to one its bead is hot enough for)
      mind.look = 0.55 - 0.42 * skill + r() * (0.35 - 0.25 * skill);
      const was = mind.lamp;
      const T = S.load.length ? g.beads[S.load[S.load.length - 1]].T : 1;
      let best = -1e9;
      for (const l of g.lamps) {
        const far = Math.abs(l.z - mz);
        const seen = !g.lamps.some(
          (o) =>
            o !== l &&
            Math.abs(o.z - mz) < far &&
            Math.abs((o.x - S.x) * (l.z - mz) - (o.z - mz) * (l.x - S.x)) / Math.hypot(l.x - S.x, l.z - mz) < POST + g.size.R * 0.4 &&
            (o.x - S.x) * (l.x - S.x) + (o.z - mz) * (l.z - mz) > 0,
        );
        if (!seen) continue;
        const v =
          (l.own === side ? -2.5 : l.own < 0 ? 0.6 : 1) -
          far * 0.05 -
          Math.abs(l.x - S.x) * (g.n > 1 ? 0.2 : 0.03) -
          (l.own === side ? 0 : l.h * 0.3 + (l.h * 0.85 > T ? 1.6 * skill : 0)) -
          (l === was ? 1.4 * skill : 0) +
          r() * (1.6 - 1.2 * skill);
        if (v > best) {
          best = v;
          mind.lamp = l;
        }
      }
    }
    tx = mind.lamp?.x ?? 0;
    tz = mind.lamp?.z ?? 0;
  } else if (g.mode === FIVE) {
    // push it towards its ring, and brake it when it comes too fast: think of the push that is missing, then hit the stone from behind that
    if (mind.look <= 0) {
      mind.look = 0.22 - 0.12 * skill + r() * 0.15;
      let best = 0.35;
      mind.puck = null;
      for (const p of g.pucks) {
        if (p.lock || p.out >= 0 || p.air > 0) continue;
        const q = g.sockets[p.id];
        const lead = 0.32;
        const px = p.x + p.vx * lead;
        const pz = p.z + p.vz * lead;
        const ux = (q.x - px) * 1.15 - p.vx * 0.95;
        const uz = (q.z - pz) * 1.15 - p.vz * 0.95;
        const u = Math.hypot(ux, uz) || 1;
        const mine = (-uz * me) / u;
        const near = (p.z * me) / L;
        const flat = mine < 0.5 && Math.abs(ux) > 0.55;
        const dx = flat ? (ux / Math.abs(ux)) * 0.88 : ux / u;
        const dz = flat ? -me * 0.48 : uz / u; // (a stone that must go sideways is hit on its outer cheek from both ends at once)
        const v =
          (flat ? 0.55 : mine) * Math.min(2.2, u) +
          (near > 0.72 ? 1 : 0) -
          Math.abs(p.x - S.x) * (g.n > 1 ? 0.1 : 0) +
          (mind.last === p.id ? 0.35 : 0) +
          r() * (0.7 - 0.5 * skill);
        if ((mine > 0.2 || flat) && u > 0.5 && v > best) {
          best = v;
          mind.puck = p;
          mind.ux = dx;
          mind.uz = dz;
        }
      }
      if (mind.puck) mind.last = mind.puck.id;
    }
    const p = mind.puck;
    if (!p) {
      go = false;
      tx = mind.tx ?? S.x;
      tz = mind.tz ?? 0;
    } else {
      tx = p.x + p.vx * 0.3 - mind.ux * p.r * 0.86;
      tz = p.z + p.vz * 0.3 - mind.uz * p.r * 0.86;
      mind.tx = tx;
      mind.tz = tz;
    }
  } else if (g.mode === NIAN) {
    const b = g.pucks[0];
    const at = g.to === side;
    let c: Puck | null = null;
    let near = -9;
    for (const p of g.pucks)
      if (p.kind === ICE && p.out < 0 && p.z * me > near && (p.z * me > 1 || p.vz * me > 0.5)) {
        near = p.z * me;
        c = p;
      }
    if (mind.look <= 0) {
      mind.look = 0.5 - 0.3 * skill + r() * 0.25;
      mind.puck = c && (near > 4 || r() < 0.3 + 0.4 * skill) ? c : b;
    }
    let p = mind.puck ?? b;
    if (p.out >= 0) p = b;
    const lead = Math.hypot(p.x - S.x, p.z - mz) / SPEED;
    tx = p.x + p.vx * lead;
    tz = p.z + p.vz * lead;
    if (p === b) tx += ((i % 3) - 1) * 0.5;
    if (p === b && !at && b.z * me < -5.4) go = skill < 0.25; // any more and it lands on the others
  } else {
    if (mind.look <= 0 || !mind.puck || mind.puck.out >= 0) {
      mind.look = 0.8 - 0.57 * skill + r() * 0.3;
      let best = -1e9;
      mind.puck = null;
      for (const p of g.pucks) {
        if (p.out >= 0) continue;
        const near = (p.z * me) / L;
        const coming = (p.vz * me) / 4;
        const v =
          (near > 0.15 ? 1.4 * near + coming + 0.4 : 0.55 - 0.45 * near - coming * 0.4) +
          (mind.last === p.id ? 0.25 : 0) -
          (g.n > 1 ? Math.abs(p.x - S.x) * 0.13 : 0) +
          r() * (0.7 - 0.5 * skill);
        if (v > best) {
          best = v;
          mind.puck = p;
        }
      }
      if (mind.puck) mind.last = mind.puck.id;
    }
    const p = mind.puck;
    if (!p) return hand(mind.want, false);
    const lead = (Math.hypot(p.x - S.x, p.z - mz) / SPEED) * (0.5 + 0.5 * skill);
    tx = p.x + p.vx * lead;
    tz = p.z + p.vz * lead;
    tx += clamp((p.x - S.x * 0.5) / W, -1, 1) * 0.42 * skill * (p.r > 1.2 ? 2 : 1); // hit the outer edge, so it comes back to the middle and into the mouth
  }
  const wob =
    (0.2 - 0.36 * skill + 0.18 * skill * skill) *
    (Math.sin(mind.n * 2.1 + side) + 0.6 * Math.sin(mind.n * 5.3 + 2 * side)) *
    (g.mode === FIVE ? 0.5 : 1);
  const want = clamp(Math.atan2(tx - S.x, Math.max(0.6, Math.abs(tz - mz))) + wob, -TURN, TURN);
  const turn = (1.3 + 4.2 * skill) * dt * (g.mode === FIVE ? 1.6 : 1);
  mind.want += clamp(want - mind.want, -turn, turn);
  let n = 0;
  let T = 0;
  let near = -1;
  for (const b of g.beads)
    if (b.on === FIRE && b.to === i) {
      n++;
      T += b.T;
    }
  for (const q of g.pucks)
    if (q.out < 0 && (g.mode !== NIAN || q.kind === ICE || g.to === side)) near = Math.max(near, (q.z * me) / L + (q.vz * me) / 9);
  mind.wait = S.load.length ? 0 : mind.wait + dt; // how long it has stood there empty
  if (S.load.length === 0 && mind.hold <= 0) {
    if (n && (T / n > 0.3 + 0.5 * skill || near > 0.62 || mind.wait > 0.5 + 0.7 * skill || (skill < 0.4 && r() < 0.05)))
      mind.hold = 0.12 + (1 - skill) * 0.4 * r();
  }
  mind.gape -= dt;
  if (mind.gape < -1.2 - 6 * skill) mind.gape = (0.75 - skill) * r();
  // idle hands dip for more: a bot that isn't firing still tops itself up
  mind.fire = go && mind.hold <= 0 && mind.gape <= 0 && (S.load.length ? Math.abs(want - mind.want) < 0.2 : true);
  return hand(mind.want, mind.fire);
}
