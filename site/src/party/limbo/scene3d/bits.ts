import * as THREE from "three";

/**
 * Everything that flies: drops when somebody hits the water, sparks off the bar as it's cleared,
 * paper when there's something to celebrate, and the lanterns that go up for the champion. Three
 * little shapes, each drawn many times over in one call; each bit has its own way of moving.
 */

export type BitKind = "drop" | "spark" | "paper" | "lantern";
const MOST = 190;
type Bit = { kind: BitKind; p: THREE.Vector3; v: THREE.Vector3; born: number; life: number; size: number; spin: number; seed: number; color: THREE.Color };

export type Bits = {
  group: THREE.Group;
  burst(kind: BitKind, at: { x: number; y: number; z: number }, colors: string[], n: number, o?: { up?: number; out?: number; spread?: number; size?: number; life?: number; /** lanterns: how high up some of them are already */ tall?: number }): void;
  step(t: number, dt: number): void;
  clear(): void;
  count(): number;
  dispose(): void;
};

export function makeBits(): Bits {
  const group = new THREE.Group();
  // paper: a flat card; drops and sparks: a little ball; a sky lantern: a paper bag of light, brightest where the flame is
  const card = new THREE.PlaneGeometry(1, 1);
  const ball = new THREE.IcosahedronGeometry(0.5, 1);
  const bag = new THREE.LatheGeometry(
    [
      [0.33, -0.55],
      [0.42, -0.2],
      [0.46, 0.2],
      [0.4, 0.46],
      [0.2, 0.6],
      [0, 0.63],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    12,
  );
  const at = bag.getAttribute("position");
  const shade = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const k = Math.max(0, Math.min(1, (at.getY(i) + 0.55) / 1.15));
    shade.set([1.25 - 0.2 * k, 1.12 - 0.62 * k, 0.72 - 0.52 * k], i * 3);
  }
  bag.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, forceSinglePass: true, transparent: true });
  const lit = new THREE.MeshBasicMaterial();
  const paper = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true });
  const make = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const i = new THREE.InstancedMesh(g, m, MOST);
    i.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    i.setColorAt(0, new THREE.Color(1, 1, 1));
    i.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    i.count = 0;
    // (its bounds would be worked out once, from no bits, and never again)
    i.frustumCulled = false;
    group.add(i);
    return i;
  };
  const cards = make(card, flat);
  const balls = make(ball, lit);
  const lamps = make(bag, paper);
  const live: Bit[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  let now = 0;
  return {
    group,
    burst(kind, at, colors, n, o = {}) {
      const { up = 1.5, out = 0.8, spread = 0.3, size = 1, life = 1, tall = 0 } = o;
      for (let i = 0; i < n && live.length < MOST; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random());
        live.push({
          kind,
          p: new THREE.Vector3(at.x + (Math.random() - 0.5) * spread, at.y + (kind === "lantern" ? Math.random() * tall : (Math.random() - 0.5) * spread * 0.4), at.z + (Math.random() - 0.5) * spread),
          v: new THREE.Vector3(Math.cos(a) * r * out, up * (0.45 + Math.random() * 0.75), Math.sin(a) * r * out),
          born: now + (kind === "lantern" ? Math.random() * 1.6 : 0),
          life: life * (0.7 + Math.random() * 0.6),
          size: size * (0.7 + Math.random() * 0.6),
          spin: (Math.random() - 0.5) * 9,
          seed: Math.random() * 100,
          color: new THREE.Color(colors[Math.floor(Math.random() * colors.length)]),
        });
      }
    },
    step(t, dt) {
      now = t;
      let nc = 0;
      let nb = 0;
      let nl = 0;
      for (let i = live.length - 1; i >= 0; i--) {
        const b = live[i];
        const age = t - b.born;
        if (age > b.life) {
          live.splice(i, 1);
          continue;
        }
        if (age < 0) continue;
        const u = age / b.life;
        if (b.kind === "drop" || b.kind === "spark") {
          b.v.y -= (b.kind === "drop" ? 7.5 : 3) * dt;
          b.v.multiplyScalar(1 - (b.kind === "drop" ? 0.4 : 1.6) * dt);
          b.p.addScaledVector(b.v, dt);
          if (b.p.y < 0.004) {
            live.splice(i, 1);
            continue;
          }
          const k = (b.kind === "drop" ? 0.034 : 0.026) * b.size * (1 - u * u);
          // (stretched along the way it flies)
          const fast = Math.min(1.8, b.v.length() * 0.35);
          q.setFromUnitVectors(s.set(0, 1, 0), b.v.lengthSq() > 1e-6 ? c0.copy(b.v).normalize() : s);
          m.compose(b.p, q, s.set(k, k * (1 + fast), k));
          balls.setMatrixAt(nb, m);
          balls.setColorAt(nb++, b.color);
        } else if (b.kind === "paper") {
          // paper: falls slowly, slides from side to side, turns over; on the water it lies flat and fades
          b.v.y += (-0.85 - b.v.y) * Math.min(1, dt * (b.v.y > 0 ? 1.9 : 2.6));
          b.v.x *= 1 - 1.7 * dt;
          b.v.z *= 1 - 1.7 * dt;
          b.p.addScaledVector(b.v, dt);
          const wet = b.p.y < 0.012;
          if (wet) b.p.y = 0.012;
          else {
            b.p.x += Math.sin(t * 3.1 + b.seed) * 0.32 * dt;
            b.p.z += Math.cos(t * 2.7 + b.seed * 1.7) * 0.32 * dt;
          }
          const k = 0.062 * b.size * (u > 0.85 ? (1 - u) / 0.15 : 1);
          if (wet) e.set(-Math.PI / 2, 0, b.seed);
          else e.set(age * b.spin + b.seed, age * b.spin * 0.7, b.seed);
          m.compose(b.p, q.setFromEuler(e), s.set(k, k * 1.5, k));
          cards.setMatrixAt(nc, m);
          cards.setColorAt(nc++, b.color);
        } else {
          // a lantern: up and away, swaying, going out at the end
          b.p.y += b.v.y * dt;
          b.p.x += (b.v.x * 0.1 + Math.sin(t * 0.6 + b.seed) * 0.07) * dt;
          b.p.z += b.v.z * 0.1 * dt;
          const k = 0.24 * b.size * Math.min(1, age / 0.8) * (u > 0.82 ? (1 - u) / 0.18 : 1);
          e.set(Math.sin(t * 0.9 + b.seed) * 0.1, 0, Math.cos(t * 0.7 + b.seed) * 0.12);
          m.compose(b.p, q.setFromEuler(e), s.set(k, k, k));
          lamps.setMatrixAt(nl, m);
          lamps.setColorAt(nl++, c.copy(b.color).multiplyScalar(0.86 + 0.14 * Math.sin(t * 7 + b.seed * 9) * Math.sin(t * 3.3 + b.seed)));
        }
      }
      lamps.count = nl;
      lamps.visible = nl > 0;
      cards.count = nc;
      balls.count = nb;
      cards.visible = nc > 0;
      balls.visible = nb > 0;
      for (const i of [cards, balls, lamps])
        if (i.count) {
          i.instanceMatrix.needsUpdate = true;
          i.instanceColor!.needsUpdate = true;
        }
    },
    clear() {
      live.length = 0;
    },
    count: () => live.length,
    dispose() {
      card.dispose();
      ball.dispose();
      bag.dispose();
      flat.dispose();
      lit.dispose();
      paper.dispose();
      cards.dispose();
      balls.dispose();
      lamps.dispose();
    },
  };
}
const c0 = new THREE.Vector3();
