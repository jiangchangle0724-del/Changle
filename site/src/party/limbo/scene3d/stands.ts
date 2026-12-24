import * as THREE from "three";
import { EASE_FIRST, LIMBO_ANGLES } from "../../../shared/engine/games/limbo";
import { BAR_R, POLE_X, barHeight } from "./figure";

/**
 * What the game is played with: two slim stands rising out of the water, a peg on each for every bar,
 * a line of light down each, and the bar itself, a tube of light in the game's colour with its candy
 * stripes and a glow round it. The bar is also a lamp: whoever goes under it is lit by it.
 */

/** Just taller than the first bar: a camera at 1.95 m has all of a stand under the horizon, out of the giant word's way. */
export const POLE_H = 1.85;
/** Every angle a bar can lie at: everybody's, and the two over the first one that somebody with a higher bar starts from. */
export const PEGS = [...EASE_FIRST, ...LIMBO_ANGLES];
export const BAR_LEN = 2.5;

/** A soft round blob on a canvas (halos, shadows). */
export function radial(size: number, stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export type Stands = {
  group: THREE.Group;
  bar: THREE.Group;
  paint(gel: THREE.Color): void;
  /** How brightly the bar shines: 1 as usual, more for a moment when someone clears it. */
  shine(k: number): void;
  dispose(): void;
};

export function makeStands(): Stands {
  const group = new THREE.Group();
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (trash.push(x), x);

  const steel = keep(new THREE.MeshStandardMaterial({ color: 0x4a4488, roughness: 0.34, metalness: 0.55 }));
  const dim = keep(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const post = keep(new THREE.CylinderGeometry(0.03, 0.036, POLE_H, 14));
  const cap = keep(new THREE.SphereGeometry(0.052, 16, 12));
  const foot = keep(new THREE.CylinderGeometry(0.19, 0.225, 0.035, 28));
  const strip = keep(new THREE.BoxGeometry(0.012, POLE_H - 0.12, 0.012));
  const ring = keep(new THREE.TorusGeometry(0.205, 0.009, 6, 36));
  ring.rotateX(Math.PI / 2);
  for (const x of [-POLE_X, POLE_X]) {
    const p = new THREE.Mesh(post, steel);
    p.position.set(x, POLE_H / 2, 0);
    const c = new THREE.Mesh(cap, steel);
    c.position.set(x, POLE_H + 0.02, 0);
    const f = new THREE.Mesh(foot, steel);
    f.position.set(x, 0.016, 0);
    // (the light runs down the side people see, away from the bar)
    const s = new THREE.Mesh(strip, dim);
    s.position.set(x + Math.sign(x) * 0.012, POLE_H / 2 + 0.03, 0.033);
    const r = new THREE.Mesh(ring, dim);
    r.position.set(x, 0.036, 0);
    group.add(p, c, f, s, r);
  }
  const peg = keep(new THREE.CylinderGeometry(0.0105, 0.0105, 0.1, 8));
  peg.rotateZ(Math.PI / 2);
  const pegs = new THREE.InstancedMesh(peg, steel, PEGS.length * 2);
  const m = new THREE.Matrix4();
  PEGS.forEach((a, i) => {
    const y = barHeight(a) - BAR_R - 0.004;
    pegs.setMatrixAt(i * 2, m.makeTranslation(-POLE_X + 0.055, y, 0));
    pegs.setMatrixAt(i * 2 + 1, m.makeTranslation(POLE_X - 0.055, y, 0));
  });
  pegs.instanceMatrix.needsUpdate = true;
  group.add(pegs);

  // ---- the bar
  const bar = new THREE.Group();
  const tube = keep(new THREE.CylinderGeometry(BAR_R, BAR_R, BAR_LEN, 16, 1));
  tube.rotateZ(Math.PI / 2);
  // the stripes: bands of the colour and bands nearly white, slanted as on a stick of candy
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#9a9a9a";
  for (const y of [-64, 0, 64]) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(64, y + 64);
    g.lineTo(64, y + 98);
    g.lineTo(0, y + 34);
    g.fill();
  }
  const stripe = keep(new THREE.CanvasTexture(c));
  stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping;
  // (once round the tube, thirteen along it)
  stripe.repeat.set(1, 13);
  stripe.colorSpace = THREE.SRGBColorSpace;
  const glow = keep(new THREE.MeshBasicMaterial({ map: stripe }));
  bar.add(new THREE.Mesh(tube, glow));
  const halo = keep(
    radial(128, [
      [0, "rgba(255,255,255,0.7)"],
      [0.14, "rgba(255,255,255,0.36)"],
      [0.4, "rgba(255,255,255,0.12)"],
      [1, "rgba(255,255,255,0)"],
    ]),
  );
  const air = keep(new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true }));
  const sheet = keep(new THREE.PlaneGeometry(BAR_LEN + 0.5, 0.62));
  const a = new THREE.Mesh(sheet, air);
  a.renderOrder = 4;
  bar.add(a);
  const end = keep(new THREE.SphereGeometry(0.044, 14, 10));
  for (const x of [-BAR_LEN / 2, BAR_LEN / 2]) {
    const e = new THREE.Mesh(end, steel);
    e.position.x = x;
    bar.add(e);
  }
  // (it falls off gently: someone's face goes by a hand under it)
  const lamp = new THREE.PointLight(0xffffff, 0.5, 2.4, 0.9);
  bar.add(lamp);
  group.add(bar);

  const color = new THREE.Color();
  let shine = 1;
  const light = () => {
    glow.color.copy(color).multiplyScalar(1.15 + 0.5 * (shine - 1));
    air.color.copy(color).multiplyScalar(0.85 * shine);
    dim.color.copy(color).multiplyScalar(0.7 + 0.25 * (shine - 1));
    lamp.color.copy(color);
    lamp.intensity = 0.2 + 0.1 * (shine - 1);
  };
  return {
    group,
    bar,
    paint(gel) {
      color.copy(gel);
      light();
    },
    shine(k) {
      if (k === shine) return;
      shine = k;
      light();
    },
    dispose() {
      pegs.dispose();
      for (const t of trash) t.dispose();
    },
  };
}
