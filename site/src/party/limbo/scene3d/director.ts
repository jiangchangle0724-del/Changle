import * as THREE from "three";

/**
 * The camera. The game says which shot it wants (the group photo, whose turn it is, the lean from
 * the side, the cheer from the front); this works out where the camera has to be for that shot to
 * fill the part of the screen no words or buttons cover, and glides there. Any shot can be called for
 * at any moment, halfway through the last one's glide included.
 */

const RAD = Math.PI / 180;
export const FOV = 28;
/** How far the camera goes round for a degree of the phone's tipping. */
const TIP = 0.62;

/** The part of the canvas nothing covers: its middle and its size, in canvas pixels. */
export type View = { x: number; y: number; w: number; h: number };

/**
 * Where a shot is taken from. `yaw`: 0 is straight in front of the bar, positive to its right. `at`: the
 * spot on the water it is about, [x, z]. The camera is always level, like a camera on a tripod whose
 * lens slides up and down: posts stay upright, and the horizon is exactly where the shot wants it.
 *
 * `sky` is the horizon's place in the free part of the screen (0 its top, 1 its foot), because the giant
 * word stands on it. `eye` is how high the camera is (metres), so everything lower than that is under
 * the horizon: a little over a head, and nobody stands in front of the word. `foot` is where that spot on
 * the water should be, down the free part of the screen, and `wide` how much must show either side of
 * it (metres): whichever asks for more distance decides.
 */
export type Shot = { yaw: number; at: [number, number]; sky: number; eye: number; foot: number; wide: number; /** how long the glide takes, more or less (seconds) */ ease?: number; /** how far it drifts from side to side while nothing happens (degrees) */ drift?: number };

type Spring = { v: number; to: number; s: number };

/** One step of a critically damped spring: gets there in about `time` seconds, never overshoots, and takes a new goal at any moment. */
function glide(p: Spring, time: number, dt: number) {
  const w = 2 / Math.max(0.02, time);
  const x = w * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const d = p.v - p.to;
  const k = (p.s + w * d) * dt;
  p.s = (p.s - w * k) * e;
  p.v = p.to + (d + k) * e;
}

export type Director = {
  camera: THREE.PerspectiveCamera;
  /** The canvas and the part of it to frame in. */
  size(w: number, h: number, view: View): void;
  call(shot: Shot, cut?: boolean): void;
  /** A finger dragging the picture round (degrees), and letting go of it (degrees a second). */
  drag(deg: number): void;
  release(speed: number): void;
  /** The phone tipped to one side in somebody's hand (degrees, its right side up is more): the camera leans round with it. */
  tip(deg: number): void;
  /** A jolt (0 to 1). */
  jolt(k: number): void;
  step(t: number, dt: number): void;
  /** For a picture taken from somewhere else: the camera held still now, and put back where it was (and how it was moving) by calling what this gives. */
  keep(): () => void;
  /** A spot on the water: `u` of the way from the middle of the free part of the screen to its side (-1 left, 1 right), `deep` metres behind what the shot is about. */
  spot(u: number, deep: number): { x: number; z: number };
  /** The horizon's height on the canvas, pixels from its top; and which way the camera looks (degrees). */
  horizon(): number;
  yaw(): number;
};

export function makeDirector(reduced: boolean): Director {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  const s = (v: number): Spring => ({ v, to: v, s: 0 });
  const p = { yaw: s(20), sky: s(0.27), eye: s(1.9), foot: s(0.95), x: s(0), z: s(0), wide: s(1.3) };
  const all = Object.values(p);
  let ease = 0.5;
  let drift = 0;
  let driftNow = 0;
  let first = true;
  let W = 1;
  let H = 1;
  let view: View = { x: 0.5, y: 0.5, w: 1, h: 1 };
  // (the free part of the screen changes when words come and go: the picture glides to it too)
  const vx = s(0);
  const vy = s(0);
  const vw = s(1);
  const vh = s(1);
  let turn = 0;
  let spin = 0;
  let held = false;
  let tipTo = 0;
  let tipNow = 0;
  let trauma = 0;
  let horizonY = 0;
  const look = new THREE.Vector3();
  const tanV = Math.tan((FOV * RAD) / 2);

  const place = (t: number) => {
    const yaw = (p.yaw.v + turn + tipNow + (reduced ? 0 : Math.sin(t * 0.32) * driftNow)) * RAD;
    const w = Math.max(40, vw.v);
    const h = Math.max(40, vh.v);
    const eye = Math.max(0.12, p.eye.v);
    // pixels to a metre, at the spot the shot is about
    const scale = Math.max(8, Math.min(w / (2 * p.wide.v), ((p.foot.v - p.sky.v) * h) / eye));
    const dist = H / (2 * tanV * scale);
    look.set(p.x.v, eye, p.z.v);
    camera.position.set(look.x + Math.sin(yaw) * dist, eye, look.z + Math.cos(yaw) * dist);
    if (trauma > 0) {
      const k = trauma * trauma * dist * 0.006;
      camera.position.x += Math.sin(t * 57) * k;
      camera.position.y += Math.sin(t * 71 + 1) * k;
      look.y = camera.position.y;
    }
    camera.lookAt(look);
    horizonY = vy.v + (p.sky.v - 0.5) * h;
    camera.setViewOffset(W, H, W / 2 - vx.v, H / 2 - horizonY, W, H);
  };

  return {
    camera,
    size(w, h, v) {
      const grown = w !== W || h !== H;
      W = w;
      H = h;
      view = v;
      camera.aspect = w / h;
      vx.to = view.x;
      vy.to = view.y;
      vw.to = view.w;
      vh.to = view.h;
      if (first || grown || reduced)
        for (const q of [vx, vy, vw, vh]) {
          q.v = q.to;
          q.s = 0;
        }
      camera.updateProjectionMatrix();
    },
    call(shot, cut) {
      p.yaw.to = shot.yaw;
      p.sky.to = shot.sky;
      p.eye.to = shot.eye;
      p.foot.to = shot.foot;
      [p.x.to, p.z.to] = shot.at;
      p.wide.to = shot.wide;
      ease = shot.ease ?? 0.55;
      drift = shot.drift ?? 0;
      if (cut || first || reduced) {
        for (const q of all) {
          q.v = q.to;
          q.s = 0;
        }
        first = false;
      }
    },
    drag(deg) {
      held = true;
      turn += deg;
      spin = 0;
    },
    release(speed) {
      held = false;
      spin = Math.max(-240, Math.min(240, speed));
    },
    tip(deg) {
      tipTo = reduced ? 0 : deg * TIP;
    },
    jolt(k) {
      if (!reduced) trauma = Math.max(trauma, k);
    },
    step(t, dt) {
      for (const q of all) glide(q, ease, dt);
      for (const q of [vx, vy, vw, vh]) glide(q, 0.4, dt);
      driftNow += (drift - driftNow) * Math.min(1, dt * 1.5);
      tipNow += (tipTo - tipNow) * (1 - Math.exp(-9 * dt));
      if (!held) {
        // let go: it runs on a little, then comes back to the shot
        turn += spin * dt;
        spin *= Math.exp(-3.2 * dt);
        if (Math.abs(spin) < 6) turn *= Math.exp(-0.9 * dt);
      }
      trauma = Math.max(0, trauma - dt * 1.5);
      place(t);
    },
    keep() {
      const springs = [...all, vx, vy, vw, vh];
      const was = springs.map((q) => ({ ...q }));
      const rest = { W, H, view, ease, drift, driftNow, turn, spin, held, tipNow, trauma };
      driftNow = turn = spin = tipNow = trauma = 0;
      return () => {
        springs.forEach((q, i) => Object.assign(q, was[i]));
        ({ W, H, view, ease, drift, driftNow, turn, spin, held, tipNow, trauma } = rest);
        camera.aspect = W / H;
        camera.updateProjectionMatrix();
      };
    },
    spot(u, deep) {
      // (from where the camera is going, not where it is)
      const yaw = p.yaw.to * RAD;
      const eye = Math.max(0.12, p.eye.to);
      const scale = Math.max(8, Math.min(vw.to / (2 * p.wide.to), ((p.foot.to - p.sky.to) * vh.to) / eye));
      const dist = H / (2 * tanV * scale);
      const across = (u * (vw.to / 2) * (dist + deep)) / (scale * dist);
      return { x: p.x.to + Math.cos(yaw) * across - Math.sin(yaw) * deep, z: p.z.to - Math.sin(yaw) * across - Math.cos(yaw) * deep };
    },
    horizon: () => horizonY,
    yaw: () => p.yaw.v + turn + tipNow,
  };
}
