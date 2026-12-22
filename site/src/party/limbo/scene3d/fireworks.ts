import * as THREE from "three";
import { FOV } from "./director";
import { radial } from "./stands";

/**
 * Fireworks, in the sky behind everybody and upside down in the water: for a record, for a champion on
 * the big screen, and for everyone round New Year. A rocket goes up from the horizon, and where it stops
 * the shell opens: a ball of stars, a ring, or a golden willow that hangs there and comes down slowly.
 *
 * All of it is one little soft streak of light drawn many times over in one call, facing the camera and
 * stretched along the way it flies. They want a dark sky behind them (hours.ts `SHOW`).
 */

const MOST = 300;
/** How far off they are: the visible world's height at that distance is what every size here counts in. */
const FAR = 17;
const TALL = 2 * FAR * Math.tan((FOV * Math.PI) / 360);
/** How long a rocket takes to get there. */
const RISE_S = 0.72;
const COLORS = ["#ff5fa2", "#ffb82e", "#31b9ff", "#4be38f", "#b072ff", "#ff6b5e", "#b6e83a", "#ffffff"];
const GOLD = "#ffc968";

/** A poster's: where in the sky (across, and down it to the horizon), how long open (seconds), in what colour, and which kind (`open`). */
const POSED: [u: number, v: number, age: number, color: string, kind: number][] = [
  [0.35, 0.26, 0.4, "#ff5fa2", 0.5],
  [0.87, 0.42, 0.46, "#31b9ff", 0.5],
  [0.64, 0.16, 0.62, GOLD, 0.9],
];

type Star = { p: THREE.Vector3; v: THREE.Vector3; born: number; life: number; size: number; color: THREE.Color; drag: number; fall: number; flash?: boolean; flicker: number };
type Rocket = { at: number; from: THREE.Vector3; to: THREE.Vector3; color: string };

export type Fireworks = {
  mesh: THREE.InstancedMesh;
  /** How bright each of them is now (0 to 1). */
  bright: Float32Array;
  /** This many shells, one after another, the first few close together. */
  light(n: number): void;
  /** One frame. `horizon`: where it is on the canvas, down from the top (0 to 1); `opened` hears each shell, and its colour. */
  step(now: number, dt: number, camera: THREE.PerspectiveCamera, horizon: number, opened: (color: string) => void): void;
  /** Nothing more goes up; what is in the air burns out. */
  stop(): void;
  /** For a poster: until `false`, three of them stand open in the sky, just so. */
  pose(on: boolean): void;
  /** Stars in the sky, and rockets on their way up. */
  count(): number;
  dispose(): void;
};

/** `few`: a phone that draws the stage flat gets smaller shells. */
export function makeFireworks(few: boolean): Fireworks {
  const card = new THREE.PlaneGeometry(1, 1);
  const soft = radial(64, [
    [0, "rgba(255,255,255,1)"],
    [0.22, "rgba(255,255,255,0.72)"],
    [0.5, "rgba(255,255,255,0.2)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const mat = new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  // (each with a brightness of its own: one burning down lets the page's sky through again, where a darker colour would leave a black speck on it)
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aBright;\nvarying float vBright;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBright = aBright;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vBright;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= vBright;");
  };
  mat.customProgramCacheKey = () => "limbo-fireworks";
  const mesh = new THREE.InstancedMesh(card, mat, MOST);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = -6;
  mesh.count = 0;
  mesh.visible = false;
  const bright = new Float32Array(MOST);
  const lit = new THREE.InstancedBufferAttribute(bright, 1);
  lit.setUsage(THREE.DynamicDrawUsage);
  card.setAttribute("aBright", lit);
  /** (a soft streak shows about half its width) */
  const fat = few ? 1 : 1.9;

  const stars: Star[] = [];
  const rockets: Rocket[] = [];
  let left = 0;
  let next = 0;
  let sent = 0;
  let clock = 0;
  let posed = false;
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const back = new THREE.Vector3();
  const along = new THREE.Vector3();
  const across = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const at = new THREE.Vector3();
  const m = new THREE.Matrix4();

  /** The spot FAR from the camera that shows at (u, v) of the canvas. */
  const spot = (camera: THREE.PerspectiveCamera, u: number, v: number) => {
    dir.set(u * 2 - 1, 1 - v * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    return new THREE.Vector3().copy(camera.position).addScaledVector(dir, FAR / Math.max(0.2, -dir.dot(back)));
  };

  /** One opens: `kind` under 0.2 a ring, over 0.72 a willow, a ball of stars otherwise. */
  const open = (p: THREE.Vector3, color: string, now: number, kind = Math.random()) => {
    const willow = kind > 0.72;
    const ring = kind < 0.2;
    const n = Math.round((willow ? 52 : ring ? 38 : 66) * (few ? 0.55 : 1));
    const reach = TALL * (willow ? 0.13 : 0.125 + Math.random() * 0.055);
    const other = COLORS[Math.floor(Math.random() * COLORS.length)];
    const drag = willow ? 1.7 : 2.6;
    const lean = Math.random() * Math.PI;
    for (let i = 0; i < n && stars.length < MOST - 12; i++) {
      const v = new THREE.Vector3();
      if (ring) {
        // (a hoop seen from a little to one side)
        const a = (i / n) * Math.PI * 2;
        const [x, y] = [Math.cos(a), Math.sin(a) * 0.42];
        v.addScaledVector(right, x * Math.cos(lean) - y * Math.sin(lean)).addScaledVector(up, x * Math.sin(lean) + y * Math.cos(lean));
      } else {
        // (evenly over a ball, a few of them inside it)
        const y = 1 - (2 * (i + 0.5)) / n;
        const r = Math.sqrt(1 - y * y);
        const a = i * 2.39996 + lean;
        v.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(i % 5 === 0 ? 0.55 : 0.92 + Math.random() * 0.16);
      }
      stars.push({
        p: p.clone(),
        v: v.multiplyScalar(reach * drag),
        born: now,
        life: (willow ? 2.3 : 1.35) * (0.8 + Math.random() * 0.4),
        size: TALL * (willow ? 0.009 : 0.0118),
        color: new THREE.Color(willow ? GOLD : i % 5 === 0 ? other : color),
        drag,
        fall: willow ? 0.5 : 0.34,
        flicker: Math.random() * 40,
      });
    }
    stars.push({ p: p.clone(), v: new THREE.Vector3(), born: now, life: 0.26, size: TALL * 0.17, color: new THREE.Color(willow ? GOLD : color).lerp(new THREE.Color(1, 1, 1), 0.5), drag: 0, fall: 0, flash: true, flicker: 0 });
  };

  return {
    mesh,
    bright,
    light(n) {
      left = n;
      sent = 0;
      next = clock + 0.25;
    },
    step(now, dt, camera, horizon, opened) {
      clock = now;
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      back.setFromMatrixColumn(camera.matrixWorld, 2);
      // (what is really in the air waits while the poster is taken)
      const kept = posed ? stars.splice(0) : null;
      if (kept) {
        for (const [u, v, age, color, kind] of POSED) {
          const from = stars.length;
          open(spot(camera, u, v * horizon), color, now - age, kind);
          for (let i = from; i < stars.length; i++) {
            const s = stars[i];
            const slow = Math.exp(-s.drag * age);
            if (s.drag) s.p.addScaledVector(s.v, (1 - slow) / s.drag);
            s.v.multiplyScalar(slow);
            s.p.y -= (s.fall * age * age) / 2;
          }
        }
        dt = 0;
      } else if (left > 0 && now >= next) {
        left--;
        sent++;
        // (the first three close together, then as they come)
        next = now + (sent < 3 ? 0.3 : 0.55 + Math.random() * 0.8);
        // left, right and the middle in turn, up in the open sky
        // (closer in on a phone, where one fills half the screen)
        const side = camera.aspect < 1 ? 0.21 : 0.27;
        const u = 0.5 + side * [0, -1, 1][sent % 3] + (Math.random() - 0.5) * 0.16;
        const v = horizon * (0.2 + Math.random() * 0.42);
        rockets.push({ at: now, from: spot(camera, u + (Math.random() - 0.5) * 0.06, horizon), to: spot(camera, u, v), color: COLORS[Math.floor(Math.random() * (COLORS.length - 1))] });
      }
      let n = 0;
      /** One streak: where it is, which way and how far it goes in a frame's eye, how wide, how bright. */
      const put = (p: THREE.Vector3, v: THREE.Vector3, trail: number, size: number, color: THREE.Color, k: number) => {
        if (n >= MOST || k <= 0.01) return;
        const x = v.dot(right);
        const y = v.dot(up);
        const fast = Math.hypot(x, y);
        if (fast > 1e-4) {
          along.copy(right).multiplyScalar(x / fast).addScaledVector(up, y / fast);
          across.copy(right).multiplyScalar(y / fast).addScaledVector(up, -x / fast);
        } else {
          along.copy(up);
          across.copy(right);
        }
        const long = size + fast * trail;
        // (its head is where it is: the streak is the way it came)
        at.copy(p).addScaledVector(along, (size - long) / 2);
        m.makeBasis(across.multiplyScalar(size), along.multiplyScalar(long), back).setPosition(at);
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, color);
        bright[n++] = Math.min(1, k);
      };
      for (let i = posed ? -1 : rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        const u = (now - r.at) / RISE_S;
        if (u >= 1) {
          rockets.splice(i, 1);
          open(r.to, r.color, now);
          opened(r.color);
          continue;
        }
        const e = 1 - (1 - u) ** 2;
        dir.copy(r.to).sub(r.from);
        put(along.copy(r.from).addScaledVector(dir, e).clone(), dir.multiplyScalar((2 * (1 - u)) / RISE_S), 0.11, TALL * 0.0085 * fat, c0.set(GOLD), 0.85);
      }
      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        const u = (now - s.born) / s.life;
        if (u >= 1) {
          stars.splice(i, 1);
          continue;
        }
        if (s.flash) {
          put(s.p, s.v, 0, s.size * (0.7 + u * 0.5), s.color, 0.62 * (1 - u) ** 2);
          continue;
        }
        s.v.multiplyScalar(Math.exp(-s.drag * dt));
        s.v.y -= s.fall * dt;
        s.p.addScaledVector(s.v, dt);
        // bright, then burning down; the last of it glitters
        const glitter = u > 0.55 ? 0.55 + 0.45 * Math.sin(now * 38 + s.flicker) : 1;
        put(s.p, s.v, 0.15, s.size * fat * (1 - u * 0.45), s.color, Math.min(1, 1.35 * (1 - u) ** 1.1) * glitter);
      }
      if (kept) {
        stars.length = 0;
        stars.push(...kept);
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
        lit.needsUpdate = true;
      }
    },
    stop() {
      left = 0;
      rockets.length = 0;
    },
    pose(on) {
      posed = on;
    },
    count: () => stars.length + rockets.length,
    dispose() {
      card.dispose();
      soft.dispose();
      mat.dispose();
      mesh.dispose();
    },
  };
}
const c0 = new THREE.Color();
