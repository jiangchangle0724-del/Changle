import * as THREE from "three";
import { art } from "../../../lib/art";
import type { Festive } from "../season";

/**
 * 骰子团子, the site's own mascot (it does the limbo on the home page's card), out on the water in a swim
 * ring: it bobs about beside the stage, turns to whoever's turn it is, holds its breath when somebody is
 * deep, cheers them through, and gets the wave when they go in. Its pictures are the site's (docs/ART.md),
 * one for each mood; the ring is made here. When the picture changes it ducks under and comes up
 * somewhere it can be seen (world.ts says where), rather than sailing through people.
 */

const MOODS = ["idle", "blink", "left", "right", "wave", "wow", "cheer", "dizzy"] as const;
export type Mood = (typeof MOODS)[number];

/** How wide its body is (metres); and where that is in its pictures: 360 square, the body from 93 to 267 across, its head at 95, cut off at CUT under the water. */
const BODY = 0.5;
const PX = BODY / 174;
const CUT = 268;
/** Where the middle of a head would be for each season's hat to sit on top of this one (a Santa hat's brim is lower down than a cone's foot), a size up. */
const under = (y: number) => new THREE.Matrix4().makeTranslation(0, (CUT - 95) * PX - y, 0.03).scale(new THREE.Vector3(1.12, 1.12, 1.12));
const HAT_AT = { xmas: under(0.1), nye: under(0.172) };
/** The ring: its middle's radius and the tube's (its top edge just under the mouth), and how many stripes. */
const RING = 0.3;
const TUBE = 0.074;
const STRIPES = 8;

export type Float = {
  group: THREE.Group;
  /** How it feels just now. */
  mood(): Mood;
  /** Where the season's hat goes on it, written into `m` (a head's middle, a hat's size over a person's). */
  brow(m: THREE.Matrix4, kind: NonNullable<Festive>): THREE.Matrix4;
  /** The picture it shows now, for whoever paints it flat (none until it's here), and how to: its size, and how far its foot is under the water. */
  picture(): CanvasImageSource | null;
  readonly size: { w: number; h: number; cut: number; sink: number; ring: number; tube: number };
  /** The game's colour, on the ring. */
  paint(gel: THREE.Color): void;
  /** Come up at (x, z), unless that's about where it is. */
  go(x: number, z: number): void;
  /** What it feels, for `secs` (or until told otherwise). */
  feel(mood: Mood, now: number, secs?: number): void;
  /** A wave goes under it, or it jumps: `k` 1 a splash. */
  bob(k: number): void;
  /** Which way whoever it watches is on the screen (-1 left, 1 right, 0 nobody). */
  watch(side: number): void;
  step(now: number, dt: number, yaw: number, reduced: boolean): void;
  dispose(): void;
};

export function makeFloat(ready: () => void): Float {
  const group = new THREE.Group();
  group.visible = false;
  const inner = new THREE.Group();
  group.add(inner);

  const w = 360 * PX;
  const h = CUT * PX;
  const plane = new THREE.PlaneGeometry(w, h);
  plane.translate(0, h / 2, 0);
  const uv = plane.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - CUT / 360 + uv.getY(i) * (CUT / 360));
  // (its edge is multiplied through already, so no dark line round it where the picture ends)
  const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const toy = new THREE.Mesh(plane, mat);
  const SINK = 0.024;
  toy.position.y = -SINK;
  toy.renderOrder = 2;
  inner.add(toy);

  const torus = new THREE.TorusGeometry(RING, TUBE, 10, STRIPES * 5);
  torus.rotateX(Math.PI / 2);
  const p = torus.getAttribute("position");
  const colors = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  torus.setAttribute("color", colors);
  const ringMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36 });
  const ring = new THREE.Mesh(torus, ringMat);
  ring.scale.y = 0.92;
  inner.add(ring);

  // its moods: the calm one first, the rest when that's here
  const pics = new Map<Mood, THREE.Texture>();
  let gone = false;
  const loader = new THREE.TextureLoader();
  const load = (m: Mood) =>
    loader.loadAsync(art("mascot", m)).then((tex) => {
      if (gone) return tex.dispose();
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.premultiplyAlpha = true;
      tex.anisotropy = 2;
      pics.set(m, tex);
    });
  void load("idle")
    .then(() => {
      if (gone) return;
      show("idle");
      group.visible = true;
      ready();
      return Promise.all(MOODS.slice(1).map((m) => load(m).catch(() => undefined)));
    })
    // (no picture, no mascot: nobody misses what they haven't met)
    .catch(() => undefined);

  let shown: Mood = "idle";
  const show = (m: Mood) => {
    const tex = pics.get(m) ?? pics.get("idle");
    if (!tex || mat.map === tex) return;
    const first = !mat.map;
    mat.map = tex;
    shown = m;
    if (first) mat.needsUpdate = true;
  };

  let mood: Mood | null = null;
  let until = 0;
  let side = 0;
  let blink = 2;
  let hello = 3.5;
  // up and down: a spring on the water, and where it is between ducked (0) and up (1)
  let y = 0;
  let vy = 0;
  let up = 0;
  let to: { x: number; z: number } | null = null;
  let placed = false;
  let roll = 0;
  let rollV = 0;

  return {
    group,
    mood: () => shown,
    brow(m, kind) {
      inner.updateWorldMatrix(true, false);
      // (on the top of the picture's head, a little forward so none of the picture is in front of it)
      return m.copy(inner.matrixWorld).multiply(HAT_AT[kind]);
    },
    picture: () => (pics.get(shown)?.image as CanvasImageSource | undefined) ?? null,
    size: { w, h, cut: CUT / 360, sink: SINK, ring: RING, tube: TUBE },
    paint(gel) {
      const white = new THREE.Color(0xf6f3ff);
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i)) / (Math.PI * 2) + 1;
        const c = Math.floor(a * STRIPES + 0.001) % 2 ? gel : white;
        colors.setXYZ(i, c.r, c.g, c.b);
      }
      colors.needsUpdate = true;
    },
    go(x, z) {
      if (placed && !to && Math.hypot(x - group.position.x, z - group.position.z) < 0.35) return;
      to = { x, z };
    },
    feel(m, now, secs = Infinity) {
      mood = m;
      until = now + secs;
    },
    bob(k) {
      vy += 1.5 * k;
      rollV += (rollV < 0 ? -1 : 1) * 2.4 * k;
    },
    watch(s) {
      side = s;
    },
    step(now, dt, yaw, reduced) {
      if (to) {
        // down, and up again over there
        up = reduced || !placed ? 0 : Math.max(0, up - dt * 5);
        if (up <= 0) {
          group.position.set(to.x, 0, to.z);
          to = null;
          placed = true;
          if (!reduced) vy = 1.1;
        }
      } else if (placed) up = reduced ? 1 : Math.min(1, up + dt * 3.4);
      if (reduced) y = vy = roll = rollV = 0;
      else {
        vy += (-y * 46 - vy * 2.6) * dt;
        y += vy * dt;
        rollV += (-roll * 30 - rollV * 1.9) * dt;
        roll += rollV * dt;
      }
      const swell = reduced ? 0 : Math.sin(now * 1.55) * 0.014 + Math.sin(now * 2.6 + 1) * 0.007;
      const ease = 1 - (1 - up) ** 3;
      inner.position.y = Math.max(-0.7, y + swell) - (1 - ease) * 0.72;
      inner.rotation.z = roll + (reduced ? 0 : Math.sin(now * 1.1) * 0.05);
      group.rotation.y = yaw;
      // what its face says
      if (mood && now > until) mood = null;
      let m: Mood = mood ?? (side < 0 ? "left" : side > 0 ? "right" : "idle");
      if (!mood && !reduced) {
        if (now > blink) {
          m = "blink";
          if (now > blink + 0.14) blink = now + 2 + ((now * 7.3) % 1) * 3;
        } else if (!side && now > hello) {
          m = "wave";
          if (now > hello + 1.5) hello = now + 5 + ((now * 3.1) % 1) * 4;
        }
      }
      show(m);
    },
    dispose() {
      gone = true;
      plane.dispose();
      torus.dispose();
      mat.dispose();
      ringMat.dispose();
      pics.forEach((t) => t.dispose());
    },
  };
}
