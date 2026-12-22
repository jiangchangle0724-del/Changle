import * as THREE from "three";
import type { Festive } from "../season";
import { BAR_R } from "./figure";
import { CONE, HAT } from "./shapes";

/**
 * A season's hat is no part of the body that the bar's heights are measured on (shapes.ts `SHELL`): it
 * stands a good hand over the head, and under a shallow bar it would go right through it. So it gives.
 * It is pressed down as the bar goes over, and up it comes again on the other side.
 */

type Kind = NonNullable<Festive>;
type Bit = [x: number, y: number, z: number, r: number, /** a bobble: as thick up and down as round */ ball: boolean];

/** The line each hat goes along: spots on it (metres from the head's middle) and how thick it is there. */
const LINE: Record<Kind, Bit[]> = {
  xmas: (() => {
    const path = new THREE.CatmullRomCurve3(HAT.path.map((p) => new THREE.Vector3(...p)));
    const n = 14;
    const out = Array.from({ length: n + 1 }, (_, i): Bit => {
      const p = path.getPointAt(i / n);
      return [p.x, p.y, p.z, 0.176 * (1 - i / n) ** 0.72 + 0.02, i > n * 0.6];
    });
    return [...out, [...HAT.path[4], HAT.ball, true] as Bit];
  })(),
  nye: [...Array.from({ length: 9 }, (_, i): Bit => {
    const k = i / 8;
    const at = (a: number) => CONE.foot[a] + (CONE.tip[a] - CONE.foot[a]) * k;
    return [at(0), at(1), at(2), CONE.wide * (1 - k) + 0.006, false];
  }), [...CONE.tip, CONE.ball, true] as Bit],
};
/** A Santa hat's fur brim won't be pressed: whoever wears one goes under this much lower (metres; figure.ts `planPass`). */
export const DUCK: Record<Kind, number> = { xmas: 0.05, nye: 0 };
/** What it is pressed down onto: the height of its foot. */
const FOOT: Record<Kind, number> = { xmas: HAT.brim, nye: CONE.foot[1] };
/** Pressed as flat as it goes; how much daylight it leaves; and how far off the bar it begins to give (metres). */
const FLAT = 0.05;
const DAYLIGHT = 0.01;
const SOON = 0.2;

/** How far up a hat on this head may stand (1: all of it), when the underside of the bar over the spot `x` along it is `under(x)` high. The bar lies over z = 0. */
export function press(kind: Kind, head: THREE.Matrix4, under: (x: number) => number): number {
  const e = head.elements;
  const foot = FOOT[kind];
  const level = Math.hypot(e[1], e[9]);
  let most = 1;
  for (const [x, y, z, r, ball] of LINE[kind]) {
    // (where it is standing up, and where pressed flat: anywhere between, the bar may be over it)
    const z1 = e[2] * x + e[6] * y + e[10] * z + e[14];
    const z0 = z1 - e[6] * (y - foot);
    const off = (z0 > 0 === z1 > 0 ? Math.min(Math.abs(z0), Math.abs(z1)) : 0) - r - BAR_R - DAYLIGHT;
    const low = under(e[0] * x + e[4] * y + e[8] * z + e[12]);
    const base = e[1] * x + e[5] * foot + e[9] * z + e[13] + r * level;
    // (somebody standing this side of it, and it's lower than their head already: it isn't going over this)
    if (z0 < 0 && z1 < 0 && base > low + BAR_R * 2) continue;
    const room = low - DAYLIGHT + (off > 0 ? (off / SOON) ** 2 * 0.4 : 0);
    const up = e[5] * (y - foot) + (ball ? r * Math.abs(e[5]) : 0);
    if (up > 0 && base + up > room) most = Math.min(most, (room - base) / up);
  }
  return Math.max(FLAT, most);
}

/** Where a spot `y` up a hat is when it's pressed to `k` of its height. */
export const pressed = (kind: Kind, y: number, k: number) => FOOT[kind] + (y - FOOT[kind]) * k;

const squeeze = new THREE.Matrix4();
/** The hat's own place, written into `m`: on this head, pressed to `k` of its height. */
export function hatOn(m: THREE.Matrix4, head: THREE.Matrix4, kind: Kind, k: number) {
  return m.copy(head).multiply(squeeze.makeScale(1, k, 1).setPosition(0, FOOT[kind] * (1 - k), 0));
}
