/** C31 art: pepper fog and sneeze meters, thruster crafts, gravity flip zones and the rescue claw. Clocks come from the simulation. */
import type { Graphics } from 'pixi.js';
import { CFG } from '../physics/config';
import type { CraftDef, Pt } from '../physics/level';
import { clawHead, flipGravity, flipWarning, handleDir, handleLocal, rotate } from '../physics/mechanics-c';
import { OUTLINE } from './art';
import type { SimView } from './view';

const PEPPER = 0xd8452b;
const FLIP = 0x7d5cff;
const SAUCE = 0xe8412c;
const FLAME = 0xffa53a;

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

/** Crafts: a squeeze bottle or a shuttle pod; handles and visible thrust follow the body's rotation. */
export function drawCrafts(g: Graphics, sim: SimView, reduced: boolean): void {
  (sim.level.crafts ?? []).forEach((def, i) => {
    const state = sim.crafts?.[i];
    const prop = state ? sim.props[state.prop] : sim.props.find((p) => p.kind === 'craft');
    if (!prop) return;
    const at = (q: Pt): Pt => {
      const r = rotate(q, prop.angle);
      return { x: prop.x + r.x, y: prop.y + r.y };
    };
    const poly = (pts: Pt[]): number[] => pts.map(at).flatMap((q) => [q.x, q.y]);
    const w = def.w / 2, h = def.h / 2;
    if (def.look === 'bottle') drawBottle(g, poly, w, h);
    else drawShip(g, poly, at, w, h);
    def.handles.forEach((hd, j) => {
      const c = handleLocal(def, hd);
      const on = !!state?.thrust[j];
      g.poly(poly([{ x: c.x - hd.w / 2, y: c.y - hd.h / 2 }, { x: c.x + hd.w / 2, y: c.y - hd.h / 2 }, { x: c.x + hd.w / 2, y: c.y + hd.h / 2 }, { x: c.x - hd.w / 2, y: c.y + hd.h / 2 }]))
        .fill(on ? 0xffd166 : hd.pair ? 0x8fd3ff : 0xd5dbe3).stroke({ color: OUTLINE, width: 2.5 });
      if (on) drawThrust(g, def, hd, at, sim.time, reduced);
    });
  });
}

function drawBottle(g: Graphics, poly: (pts: Pt[]) => number[], w: number, h: number): void {
  const body = [{ x: -w, y: -h * 0.55 }, { x: w * 0.55, y: -h * 0.55 }, { x: w * 0.75, y: -h * 0.25 }, { x: w, y: -h * 0.15 }, { x: w, y: h * 0.15 }, { x: w * 0.75, y: h * 0.25 }, { x: w * 0.55, y: h * 0.55 }, { x: -w, y: h * 0.55 }];
  g.poly(poly(body)).fill(SAUCE).stroke({ color: OUTLINE, width: 3, join: 'round' });
  g.poly(poly([{ x: -w * 0.6, y: -h * 0.35 }, { x: w * 0.2, y: -h * 0.35 }, { x: w * 0.2, y: h * 0.35 }, { x: -w * 0.6, y: h * 0.35 }])).fill(0xfff4dc).stroke({ color: OUTLINE, width: 2 });
  g.poly(poly([{ x: -w * 0.45, y: -h * 0.12 }, { x: -w * 0.1, y: -h * 0.2 }, { x: w * 0.05, y: 0 }, { x: -w * 0.1, y: h * 0.2 }, { x: -w * 0.45, y: h * 0.12 }])).fill(0x3fa34d);
  g.poly(poly([{ x: -w, y: -h }, { x: -w * 0.8, y: -h }, { x: -w * 0.8, y: h }, { x: -w, y: h }])).fill(0x2a2a2a);
}

function drawShip(g: Graphics, poly: (pts: Pt[]) => number[], at: (q: Pt) => Pt, w: number, h: number): void {
  const hull = [{ x: -w, y: -h * 0.6 }, { x: w * 0.55, y: -h }, { x: w, y: -h * 0.3 }, { x: w, y: h * 0.3 }, { x: w * 0.55, y: h }, { x: -w, y: h * 0.6 }];
  g.poly(poly(hull)).fill(0xe9eef4).stroke({ color: OUTLINE, width: 3, join: 'round' });
  g.poly(poly([{ x: -w, y: -h * 0.12 }, { x: w, y: -h * 0.12 }, { x: w, y: h * 0.12 }, { x: -w, y: h * 0.12 }])).fill(0xe8413c);
  const win = at({ x: w * 0.45, y: -h * 0.35 });
  g.circle(win.x, win.y, Math.min(w, h) * 0.22).fill(0x6fc3ff).stroke({ color: OUTLINE, width: 2.5 });
}

/** Sauce stream (bottle) or flame cone (ship) out of the back of the handle, opposite its thrust. */
function drawThrust(g: Graphics, def: CraftDef, hd: CraftDef['handles'][number], at: (q: Pt) => Pt, time: number, reduced: boolean): void {
  const c = handleLocal(def, hd);
  const d = handleDir(hd);
  const flick = reduced ? 1 : 0.85 + 0.3 * Math.abs(Math.sin(time * 37 + c.x));
  const len = (def.look === 'bottle' ? 70 : 55) * flick;
  const side = { x: -d.y, y: d.x };
  const base = { x: c.x - d.x * (Math.abs(d.x) * hd.w / 2 + Math.abs(d.y) * hd.h / 2), y: c.y - d.y * (Math.abs(d.x) * hd.w / 2 + Math.abs(d.y) * hd.h / 2) };
  const tip = { x: base.x - d.x * len, y: base.y - d.y * len };
  const spread = def.look === 'bottle' ? 7 : 14;
  const pts = [{ x: base.x + side.x * spread, y: base.y + side.y * spread }, tip, { x: base.x - side.x * spread, y: base.y - side.y * spread }].map(at);
  g.poly(pts.flatMap((q) => [q.x, q.y])).fill({ color: def.look === 'bottle' ? SAUCE : FLAME, alpha: 0.9 });
  const core = [{ x: base.x + side.x * spread * 0.4, y: base.y + side.y * spread * 0.4 }, { x: base.x - d.x * len * 0.55, y: base.y - d.y * len * 0.55 }, { x: base.x - side.x * spread * 0.4, y: base.y - side.y * spread * 0.4 }].map(at);
  g.poly(core.flatMap((q) => [q.x, q.y])).fill({ color: def.look === 'bottle' ? 0xff8a6a : 0xfff1a8, alpha: 0.95 });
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
