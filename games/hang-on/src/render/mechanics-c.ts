/** C31 art: pepper fog and sneeze meters, gravity flip zones and the rescue claw (the thruster crafts are in crafts.ts). Clocks come from the simulation. */
import type { Graphics } from 'pixi.js';
import { CFG } from '../physics/config';
import { clawHead, flipGravity, flipWarning } from '../physics/mechanics-c';
import { OUTLINE } from './art';
import type { SimView } from './view';

const PEPPER = 0xd8452b;
const FLIP = 0x7d5cff;

/** Pepper fog clouds (under the players). */
export function drawPeppers(g: Graphics, sim: SimView, reduced: boolean): void {
  for (const r of sim.level.peppers ?? []) {
    g.roundRect(r.x, r.y, r.w, r.h, 26).fill({ color: PEPPER, alpha: 0.12 }).stroke({ color: PEPPER, width: 3, alpha: 0.35 });
    const n = Math.max(4, Math.round((r.w * r.h) / 9000));
    for (let k = 0; k < n; k++) {
      // Fixed pseudo-random spots that drift with the simulation clock.
      const u = (Math.sin(k * 12.9898) * 43758.5453) % 1;
      const v = (Math.sin(k * 78.233) * 12345.678) % 1;
      const drift = reduced ? 0 : Math.sin(sim.time * 0.8 + k) * 10;
      const x = r.x + Math.abs(u) * r.w;
      const y = r.y + Math.abs(v) * r.h + drift;
      g.circle(x, Math.min(r.y + r.h - 4, Math.max(r.y + 4, y)), 3 + (k % 3)).fill({ color: k % 2 ? 0x9b2a1a : PEPPER, alpha: 0.5 });
    }
  }
}

/** Sneeze meter over each head; during the wind-up the cheeks puff and a "ah…" bubble pops up. */
export function drawSneezeMeters(g: Graphics, sim: SimView, reduced: boolean): void {
  (sim.sneezes ?? []).forEach((s, i) => {
    const p = sim.players[i];
    if (!p || p.dead || p.done) return;
    const x = p.body.x;
    const y = p.body.y - CFG.bodyR - 30;
    if (s.meter > 0.02 || s.hold > 0) {
      g.roundRect(x - 26, y - 5, 52, 10, 5).fill({ color: 0xffffff, alpha: 0.85 }).stroke({ color: OUTLINE, width: 2 });
      g.roundRect(x - 24, y - 3, 48 * Math.min(1, s.meter), 6, 3).fill(s.hold > 0 ? 0xff3b2f : PEPPER);
    }
    if (s.hold > 0) {
      const puff = reduced ? 1 : 1 + 0.15 * Math.sin(sim.time * 40);
      for (const side of [-1, 1]) g.circle(x + side * 15, p.body.y + 6, 7 * puff).fill({ color: 0xff8f80, alpha: 0.85 });
      // Speech bubble with "ah…" dots.
      const bx = x + 30, by = y - 22;
      g.roundRect(bx - 4, by - 12, 46, 24, 12).fill(0xffffff).stroke({ color: OUTLINE, width: 2 });
      g.moveTo(bx + 2, by + 10).lineTo(bx - 8, by + 20).lineTo(bx + 12, by + 11).fill(0xffffff);
      g.circle(bx + 9, by, 3.5).fill(OUTLINE);
      for (let d = 0; d < 3; d++) g.circle(bx + 20 + d * 7, by + 3, 2).fill(OUTLINE);
    } else if (s.cd > 0) {
      g.circle(x, y, 5).fill({ color: 0x9aa3ad, alpha: 0.7 });
    }
  });
}

/** Flip zones: tinted area with arrows showing which way is down; they blink during the 1 s warning. */
export function drawFlipZones(g: Graphics, sim: SimView, reduced: boolean): void {
  (sim.level.flipZones ?? []).forEach((z, i) => {
    const st = sim.flipState?.[i] ?? { from: 1, start: Infinity };
    const grav = flipGravity(st, sim.time);
    const warn = flipWarning(st, sim.time);
    const blink = warn && !reduced ? 0.5 + 0.5 * Math.sin(sim.time * 18) : warn ? 1 : 0;
    const up = grav < 0;
    g.rect(z.x, z.y, z.w, z.h).fill({ color: up ? FLIP : 0x5c8dff, alpha: 0.07 + 0.08 * blink + (up ? 0.05 : 0) })
      .stroke({ color: warn ? 0xffd166 : FLIP, width: warn ? 5 : 3, alpha: 0.7 });
    // Arrows: point the current gravity direction; during the warning they point where it is about to go.
    const dir = warn ? -Math.sign(st.from) : Math.sign(grav) || 1;
    const step = 140;
    for (let x = z.x + step / 2; x < z.x + z.w; x += step) {
      for (let y = z.y + step / 2; y < z.y + z.h; y += step) {
        const a = (warn ? 0.35 + 0.5 * blink : 0.28) * (Math.abs(grav) > 0.05 || warn ? 1 : 0.4);
        const s = 16;
        g.poly([x - s, y - dir * s * 0.5, x + s, y - dir * s * 0.5, x, y + dir * s]).fill({ color: warn ? 0xffd166 : FLIP, alpha: a });
      }
    }
  });
  for (const r of sim.level.flips ?? []) {
    g.roundRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 6).stroke({ color: FLIP, width: 3, alpha: 0.8 });
    g.poly([r.x + r.w / 2 - 7, r.y + r.h / 2 + 4, r.x + r.w / 2 + 7, r.y + r.h / 2 + 4, r.x + r.w / 2, r.y + r.h / 2 - 7]).fill(0xffffff);
  }
}

/** Rescue claw: rail, cart, rigid rod and the jaws (open or shut). */
export function drawClaw(g: Graphics, sim: SimView): void {
  const def = sim.level.claw;
  const c = sim.claw;
  if (!def || !c) return;
  const x1 = Math.min(def.rail.x1, def.rail.x2), x2 = Math.max(def.rail.x1, def.rail.x2), y = def.rail.y;
  g.rect(x1 - 10, y - 8, x2 - x1 + 20, 10).fill(0x59606c).stroke({ color: OUTLINE, width: 2.5 });
  for (const x of [x1 - 10, x2 + 4]) g.rect(x, y - 20, 6, 24).fill(0x3c414a);
  const head = clawHead(def, c.x, c.len);
  g.roundRect(c.x - 26, y - 4, 52, 22, 6).fill(c.operator >= 0 ? 0xffd166 : 0xc0c6cf).stroke({ color: OUTLINE, width: 2.5 });
  g.moveTo(c.x, y + 18).lineTo(head.x, head.y).stroke({ color: 0x4a4f58, width: 6, cap: 'round' });
  g.moveTo(c.x, y + 18).lineTo(head.x, head.y).stroke({ color: 0xbfc6d0, width: 2, cap: 'round' });
  g.roundRect(head.x - 16, head.y - 8, 32, 14, 5).fill(0x8a919c).stroke({ color: OUTLINE, width: 2.5 });
  const open = c.closed ? 0.25 : 1;
  for (const side of [-1, 1]) {
    const sx = head.x + side * 12;
    const ex = head.x + side * (10 + 18 * open);
    const ey = head.y + 34;
    const tx = head.x + side * (c.closed ? 6 : 12);
    g.moveTo(sx, head.y + 4).lineTo(ex, head.y + 18).lineTo(tx, ey).stroke({ color: OUTLINE, width: 6, cap: 'round', join: 'round' });
    g.moveTo(sx, head.y + 4).lineTo(ex, head.y + 18).lineTo(tx, ey).stroke({ color: 0xd6dbe2, width: 3, cap: 'round', join: 'round' });
  }
}
