/**
 * 打碟 · one 骰子团子 in 3D (Dec 21), the site's own mascot (src/home/Mascot.tsx) as a glossy little
 * toy: a rounded cube in its owner's colour, a pip on its forehead, eyes that blink, a mouth that
 * sings, stubby arms, white shoes and something of its own on its head. Made in code, nothing to
 * download; one tall is one unit, its feet at 0, facing +z.
 */
import type * as THREE_NS from "three";
import type { RoundedBoxGeometry as RoundedBox } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Pose, Prop } from "./moves";

type Three = typeof THREE_NS;
type Mat = THREE_NS.MeshStandardMaterial;

/** What every one of them shares: the shapes, and the materials that aren't their own colour. */
export type Kit = ReturnType<typeof makeKit>;

export function makeKit(THREE: Three, RoundedBoxGeometry: typeof RoundedBox) {
  const std = (color: number, roughness = 0.4, more: THREE_NS.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
  // the body: a cube gone round, a little wider at the foot, like dough set down
  const body = new RoundedBoxGeometry(1, 0.94, 0.86, 7, 0.33);
  const p = body.attributes.position as THREE_NS.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.07 * (0.5 - (p.getY(i) + 0.47) / 0.94);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  body.translate(0, 0.52, 0);
  const half = (r: number) => new THREE.CircleGeometry(r, 28, Math.PI, Math.PI);
  const pole = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 6, 14);
  const geo = {
    body,
    eye: new THREE.SphereGeometry(0.072, 20, 16),
    glint: new THREE.SphereGeometry(0.021, 10, 8),
    cheek: new THREE.CircleGeometry(0.078, 20),
    smile: new THREE.TorusGeometry(0.072, 0.0155, 10, 22, Math.PI),
    mouth: half(0.1),
    tongue: half(0.062),
    pip: new THREE.CircleGeometry(0.058, 22),
    arm: pole(0.08, 0.2),
    foot: new THREE.SphereGeometry(0.15, 20, 14),
    ball: new THREE.SphereGeometry(0.5, 20, 16),
    cone: new THREE.ConeGeometry(0.5, 1, 24),
    drum: new THREE.CylinderGeometry(0.5, 0.5, 1, 28),
    arc: new THREE.TorusGeometry(0.56, 0.042, 10, 32, Math.PI),
    ear: pole(0.082, 0.34),
    lens: new RoundedBoxGeometry(0.29, 0.19, 0.05, 4, 0.024),
    ring: new THREE.TorusGeometry(0.5, 0.1, 10, 28),
    leaf: new THREE.SphereGeometry(0.5, 14, 10),
    dome: new THREE.SphereGeometry(0.5, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    star: starOf(THREE),
    stick: pole(0.03, 0.4),
    droop: droopOf(THREE),
  };
  geo.arm.translate(0, 0.135, 0);
  geo.stick.translate(0, 0.27, 0);
  geo.smile.rotateZ(Math.PI);
  const mat = {
    ink: std(0x15112a, 0.12, { metalness: 0.1 }),
    white: std(0xf7f5ff, 0.42),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    cheek: new THREE.MeshBasicMaterial({ color: 0xff5f95, transparent: true, opacity: 0.42, depthWrite: false }),
    mouth: new THREE.MeshBasicMaterial({ color: 0x3b0f24, side: THREE.DoubleSide }),
    tongue: new THREE.MeshBasicMaterial({ color: 0xff6f91, side: THREE.DoubleSide }),
    pip: std(0xffffff, 0.35),
    gold: std(0xffc93d, 0.2, { metalness: 0.75 }),
    dark: std(0x231f3a, 0.32, { metalness: 0.2 }),
    pink: std(0xff5fa2, 0.35),
    red: std(0xe8304a, 0.62),
    fluff: std(0xffffff, 0.95),
    cyan: std(0x31b9ff, 0.35),
    lime: std(0x6fd13c, 0.45),
    lemon: std(0xf5df3b, 0.35, { emissive: 0xf5df3b, emissiveIntensity: 0.35 }),
    glass: std(0x0d0a1c, 0.04, { metalness: 0.6 }),
  };
  return {
    THREE,
    geo,
    mat,
    dispose() {
      Object.values(geo).forEach((g) => g.dispose());
      Object.values(mat).forEach((m) => m.dispose());
    },
  };
}

function starOf(THREE: Three) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.24 : 0.5;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 });
  g.center();
  return g;
}

/** A soft pointed hat, its tip bent over to one side. */
function droopOf(THREE: Three) {
  const path = new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.03, 0.27, 0), new THREE.Vector3(0.14, 0.46, 0), new THREE.Vector3(0.46, 0.25, 0));
  const RINGS = 22;
  const ROUND = 20;
  const g = new THREE.TubeGeometry(path, RINGS, 1, ROUND, false);
  const p = g.attributes.position as THREE_NS.BufferAttribute;
  for (let i = 0; i <= RINGS; i++) {
    const c = path.getPointAt(i / RINGS);
    const r = 0.33 * (1 - i / RINGS) ** 0.85 + 0.045;
    for (let j = 0; j <= ROUND; j++) {
      const n = i * (ROUND + 1) + j;
      p.setXYZ(n, c.x + (p.getX(n) - c.x) * r, c.y + (p.getY(n) - c.y) * r, c.z + (p.getZ(n) - c.z) * r);
    }
  }
  g.computeVertexNormals();
  return g;
}

export type Dumpling = {
  root: THREE_NS.Group;
  /** its own two materials, let go with it */
  skin: Mat;
  setColor(hex: string, away: boolean): void;
  wear(p: Prop): void;
  /** `t`: seconds, for its breath and blinks; `slow`: a light in its hand; `dt`: seconds since the last frame */
  pose(p: Pose, t: number, dt: number, away: boolean, slow: boolean): void;
  dispose(): void;
};

export function makeDumpling(kit: Kit, seed: number): Dumpling {
  const { THREE, geo, mat } = kit;
  const skin = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, metalness: 0 });
  const root = new THREE.Group();
  // (what squashes and leans is inside: the root only stands where it's put)
  const all = new THREE.Group();
  root.add(all);
  const mesh = (g: THREE_NS.BufferGeometry, m: THREE_NS.Material, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  };
  const trunk = new THREE.Group();
  all.add(trunk);
  trunk.add(mesh(geo.body, skin));

  // the face, on the flat of the front
  const face = new THREE.Group();
  face.position.set(0, 0, 0.437);
  trunk.add(face);
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Group();
    e.position.set(0.185 * s, 0.575, -0.012);
    const glints = new THREE.Group();
    glints.add(mesh(geo.glint, mat.glint, -0.022, 0.036, 0.034), mesh(geo.glint, mat.glint, 0.02, -0.03, 0.034, 0.5));
    e.add(mesh(geo.eye, mat.ink, 0, 0, 0, 1, 1.24, 0.5), glints);
    face.add(e);
    return { e, glints };
  });
  for (const s of [-1, 1]) {
    const c = mesh(geo.cheek, mat.cheek, 0.315 * s, 0.45, -0.028, 1.12, 0.78, 1);
    c.rotation.y = 0.42 * s;
    face.add(c);
  }
  const smile = mesh(geo.smile, mat.ink, 0, 0.475, 0.004);
  const mouth = new THREE.Group();
  mouth.position.set(0, 0.485, 0.008);
  mouth.add(mesh(geo.mouth, mat.mouth), mesh(geo.tongue, mat.tongue, 0, -0.032, 0.004));
  face.add(smile, mouth);
  trunk.add(mesh(geo.pip, mat.pip, 0, 0.78, 0.424));

  // the arms, from the shoulder; the feet stay on the floor when it leans
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group();
    a.position.set(0.49 * s, 0.44, 0.06);
    a.add(mesh(geo.arm, skin));
    trunk.add(a);
    return a;
  });
  const feet = [-1, 1].map((s) => {
    const f = mesh(geo.foot, mat.white, 0.215 * s, 0.062, 0.1, 1, 0.62, 1.28);
    all.add(f);
    return f;
  });

  // a light in the hand for a slow song
  const light = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const stick = mesh(geo.stick, light, 0, 0.2, 0);
  stick.visible = false;
  arms[1].add(stick);

  // on its head: what it wears, and what of it trails behind when it moves
  const top = new THREE.Group();
  top.position.y = 0.97;
  trunk.add(top);
  let trail: { o: THREE_NS.Object3D; rx: number; rz: number; at: number; v: number; give: number }[] = [];
  let worn: Prop | null = null;
  const wear = (p: Prop) => {
    if (p === worn) return;
    worn = p;
    top.clear();
    trail = [];
    const swing = (o: THREE_NS.Object3D, give = 1) => trail.push({ o, rx: o.rotation.x, rz: o.rotation.z, at: 0, v: 0, give });
    const put = (...o: THREE_NS.Object3D[]) => top.add(...o);
    if (p === "crown") {
      const c = new THREE.Group();
      c.position.set(0, 0.04, 0);
      c.rotation.x = -0.08;
      c.add(mesh(geo.drum, mat.gold, 0, 0.05, 0, 0.56, 0.13, 0.56));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const x = Math.sin(a) * 0.24;
        const z = Math.cos(a) * 0.24;
        c.add(mesh(geo.cone, mat.gold, x, 0.19, z, 0.15, 0.2, 0.15), mesh(geo.ball, i % 2 ? mat.cyan : mat.pink, x, 0.3, z, 0.075));
      }
      put(c);
    } else if (p === "phones") {
      const h = new THREE.Group();
      h.position.y = -0.42;
      const band = mesh(geo.arc, mat.dark, 0, 0.02, 0, 1, 1, 1.5);
      h.add(band);
      for (const s of [-1, 1]) {
        const cup = mesh(geo.drum, mat.dark, 0.565 * s, 0, 0, 0.36, 0.13, 0.36);
        cup.rotation.z = Math.PI / 2;
        const glow = mesh(geo.ring, mat.pink, 0.635 * s, 0, 0, 0.21);
        glow.rotation.y = Math.PI / 2;
        h.add(cup, glow);
      }
      put(h);
    } else if (p === "shades") {
      const g = new THREE.Group();
      g.position.set(0, -0.395, 0.455);
      for (const s of [-1, 1]) {
        const l = mesh(geo.lens, mat.glass, 0.18 * s, 0, 0, 1.12, 1.08, 1);
        l.rotation.y = 0.12 * s;
        g.add(l);
      }
      g.add(mesh(geo.drum, mat.glass, 0, 0.045, 0, 0.12, 0.035, 0.035));
      put(g);
    } else if (p === "hat") {
      const h = new THREE.Group();
      h.position.set(0.1, 0, 0);
      h.rotation.z = -0.16;
      h.add(mesh(geo.cone, mat.cyan, 0, 0.24, 0, 0.46, 0.52, 0.46), mesh(geo.ring, mat.lemon, 0, 0.12, 0, 0.35, 0.35, 0.35), mesh(geo.ring, mat.pink, 0, 0.27, 0, 0.2, 0.2, 0.2), mesh(geo.ball, mat.lemon, 0, 0.52, 0, 0.15));
      h.children.slice(1, 3).forEach((r) => (r.rotation.x = Math.PI / 2));
      put(h);
    } else if (p === "bow") {
      const b = new THREE.Group();
      b.position.set(0.24, 0, 0.16);
      b.rotation.set(-0.15, 0.1, -0.22);
      for (const s of [-1, 1]) {
        const w = mesh(geo.cone, mat.pink, 0.13 * s, 0, 0, 0.27, 0.26, 0.16);
        w.rotation.z = (Math.PI / 2) * s;
        b.add(w);
      }
      b.add(mesh(geo.ball, mat.white, 0, 0, 0.02, 0.12));
      put(b);
      swing(b, 0.6);
    } else if (p === "cat") {
      for (const s of [-1, 1]) {
        const e = new THREE.Group();
        e.position.set(0.3 * s, -0.05, 0.02);
        e.rotation.z = -0.24 * s;
        e.add(mesh(geo.cone, skin, 0, 0.13, 0, 0.32, 0.32, 0.2), mesh(geo.cone, mat.pink, 0, 0.11, 0.045, 0.19, 0.21, 0.14));
        put(e);
        swing(e, 0.35);
      }
    } else if (p === "bunny") {
      for (const s of [-1, 1]) {
        const e = new THREE.Group();
        e.position.set(0.18 * s, -0.06, 0);
        e.rotation.z = -0.13 * s;
        e.add(mesh(geo.ear, skin, 0, 0.27, 0), mesh(geo.ear, mat.pink, 0, 0.27, 0.05, 0.52, 0.78, 0.5));
        put(e);
        swing(e, 1.3 + s * 0.25);
      }
    } else if (p === "cap") {
      // a woolly one, its edge turned up
      const c = new THREE.Group();
      c.position.set(0, -0.13, 0);
      const fold = mesh(geo.ring, mat.white, 0, 0.045, 0, 0.9, 0.82, 1.15);
      fold.rotation.x = Math.PI / 2;
      c.add(mesh(geo.dome, mat.cyan, 0, 0.02, 0, 0.98, 0.76, 0.9), fold, mesh(geo.ball, mat.fluff, 0, 0.43, 0, 0.22));
      put(c);
    } else if (p === "sprout") {
      const g = new THREE.Group();
      g.add(mesh(geo.drum, mat.lime, 0, 0.09, 0, 0.045, 0.2, 0.045));
      for (const s of [-1, 1]) {
        const l = mesh(geo.leaf, mat.lime, 0.125 * s, 0.22, 0, 0.28, 0.09, 0.16);
        l.rotation.z = 0.42 * s;
        g.add(l);
      }
      put(g);
      swing(g, 1.1);
    } else if (p === "star") {
      const g = new THREE.Group();
      g.add(mesh(geo.drum, mat.dark, 0, 0.13, 0, 0.028, 0.28, 0.028), mesh(geo.star, mat.lemon, 0, 0.36, 0, 0.27));
      put(g);
      swing(g, 1.5);
    } else {
      // 圣诞帽: the tip falls to one side
      const h = new THREE.Group();
      h.position.set(-0.02, -0.03, 0);
      h.rotation.z = 0.06;
      const rim = mesh(geo.ring, mat.fluff, 0, 0.035, 0, 0.64, 0.64, 1.05);
      rim.rotation.x = Math.PI / 2;
      h.add(mesh(geo.droop, mat.red), rim, mesh(geo.ball, mat.fluff, 0.49, 0.23, 0, 0.17));
      put(h);
      swing(h, 0.5);
    }
  };

  const hands = [0.08, 0.08];
  let openNow = 0;
  let lastY = 0;
  let lastV = 0;
  const grey = new THREE.Color(0x4b4759);
  const white = new THREE.Color(0xffffff);
  return {
    root,
    skin,
    setColor(hex, away) {
      skin.color.set(hex);
      if (away) skin.color.lerp(grey, 0.78);
      skin.emissive.copy(skin.color).multiplyScalar(away ? 0.02 : 0.13);
      light.color.set(hex).lerp(white, 0.55);
    },
    wear,
    pose(q, t, dt, away, slow) {
      const breath = Math.sin(t * 2.1 + seed * 9) * 0.012;
      const s = (away ? 0.15 : 0) + q.squash + breath;
      all.position.set(q.x, q.y, 0);
      all.rotation.y = q.turn;
      all.scale.set(1 + s * 0.55, 1 - s, 1 + s * 0.45);
      trunk.rotation.set(q.nod, 0, -q.lean);
      // feet: together with the jump, toes down in the air
      feet.forEach((f, i) => (f.rotation.x = Math.min(0.6, q.y * 1.3) + (i ? 1 : -1) * q.lean * 0.4));
      // the arms swing to where they're wanted rather than snapping there
      const k = Math.min(1, dt * 16);
      hands[0] += ((away ? 0 : q.left) - hands[0]) * k;
      hands[1] += ((away ? 0 : q.right) - hands[1]) * k;
      arms.forEach((a, i) => {
        const up = hands[i];
        const sgn = i ? 1 : -1;
        a.rotation.z = -sgn * (2.6 - up * 1.98);
        a.rotation.x = 0.25 * (1 - up);
        a.position.y = 0.44 + 0.1 * up;
      });
      stick.visible = slow && !away;
      // blinks: a short one every few seconds, twice in a row now and then
      const c = (t * 0.31 + seed * 7) % 1;
      const shut = away || (c > 0.955 && c < 0.985) || (seed > 0.5 && c > 0.02 && c < 0.045);
      for (const { e, glints } of eyes) {
        e.scale.y = shut ? 0.14 : 1 + q.open * 0.08;
        glints.visible = !shut;
      }
      openNow += ((away ? 0 : q.open) - openNow) * Math.min(1, dt * 20);
      const o = openNow > 0.12 ? openNow : 0;
      smile.visible = !o;
      mouth.visible = !!o;
      if (o) mouth.scale.set(0.72 + 0.34 * o, 0.35 + 0.95 * o, 1);
      // ears, tips and leaves follow late, and swing past
      if (dt > 0 && trail.length) {
        const vy = (q.y - lastY) / dt;
        const ay = Math.max(-60, Math.min(60, (vy - lastV) / dt));
        lastY = q.y;
        lastV = vy;
        for (const w of trail) {
          const step = Math.min(dt, 0.04);
          w.v += (-w.at * 130 - w.v * 9 + (ay * 0.55 + q.lean * 26) * w.give) * step;
          w.at = Math.max(-0.7, Math.min(0.7, w.at + w.v * step));
          w.o.rotation.x = w.rx + w.at * 0.8;
          w.o.rotation.z = w.rz + w.at * 0.45;
        }
      }
    },
    dispose() {
      skin.dispose();
      light.dispose();
    },
  };
}
