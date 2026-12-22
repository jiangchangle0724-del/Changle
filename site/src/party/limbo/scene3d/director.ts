import * as THREE from "three";

/**
 * The camera. The game says which shot it wants (the group photo, whose turn it is, the lean from
 * the side, the cheer from the front); this works out where the camera has to be for that shot to
 * fill the part of the screen no words or buttons cover, and glides there. Any shot can be called for
 * at any moment, halfway through the last one's glide included.
 */

const RAD = Math.PI / 180;
export const FOV = 28;

/** The part of the canvas nothing covers: its middle and its size, in canvas pixels. */
export type View = { x: number; y: number; w: number; h: number };

/**
 * Where a shot looks from (yaw: 0 is straight in front of the bar, positive to its right) and at
 * (x, y, z), and how much it must show either side of there (metres). How far from above goes by
 * `sky`: the horizon's place in the free part of the screen, 0 its top and 1 its foot, because the
 * giant word stands on it and has to fit over it (a horizon a quarter of the way down is a camera at
 * about the height of a head: whoever stands up reaches a little way into the word).
 */
export type Shot = { yaw: number; sky: number; at: [number, number, number]; wide: number; tall: number; /** how long the glide takes, more or less (seconds) */ ease?: number; /** how far it drifts from side to side while nothing happens (degrees) */ drift?: number };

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
  /** A jolt (0 to 1). */
  jolt(k: number): void;
  step(t: number, dt: number): void;
  /** The horizon's height on the canvas, pixels from its top; and which way the camera looks (degrees). */
  horizon(): number;
  yaw(): number;
};

export function makeDirector(reduced: boolean): Director {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  const s = (v: number): Spring => ({ v, to: v, s: 0 });
  const p = { yaw: s(20), sky: s(0.27), x: s(0), y: s(1), z: s(0), wide: s(1.3), tall: s(1.2) };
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
  let trauma = 0;
  let horizonY = 0;
  const look = new THREE.Vector3();
  const tanV = Math.tan((FOV * RAD) / 2);

  const place = (t: number) => {
    const yaw = (p.yaw.v + turn + (reduced ? 0 : Math.sin(t * 0.32) * driftNow)) * RAD;
    const w = Math.max(40, vw.v);
    const h = Math.max(40, vh.v);
    const down = Math.atan(((0.5 - p.sky.v) * h * 2 * tanV) / H);
    const dist = Math.max((p.wide.v * H) / (tanV * w), (p.tall.v * H) / (tanV * h));
    look.set(p.x.v, p.y.v, p.z.v);
    camera.position.set(look.x + Math.sin(yaw) * Math.cos(down) * dist, Math.max(0.12, look.y + Math.sin(down) * dist), look.z + Math.cos(yaw) * Math.cos(down) * dist);
    if (trauma > 0) {
      const k = trauma * trauma * dist * 0.006;
      camera.position.x += Math.sin(t * 57) * k;
      camera.position.y += Math.sin(t * 71 + 1) * k;
    }
    camera.lookAt(look);
    camera.setViewOffset(W, H, W / 2 - vx.v, H / 2 - vy.v, W, H);
    // straight ahead and level is as far up the picture as the camera looks down
    const tilt = Math.asin(Math.max(-1, Math.min(1, (camera.position.y - look.y) / dist)));
    horizonY = vy.v - ((Math.tan(tilt) / tanV) * H) / 2;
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
      [p.x.to, p.y.to, p.z.to] = shot.at;
      p.wide.to = shot.wide;
      p.tall.to = shot.tall;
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
    jolt(k) {
      if (!reduced) trauma = Math.max(trauma, k);
    },
    step(t, dt) {
      for (const q of all) glide(q, ease, dt);
      for (const q of [vx, vy, vw, vh]) glide(q, 0.4, dt);
      driftNow += (drift - driftNow) * Math.min(1, dt * 1.5);
      if (!held) {
        // let go: it runs on a little, then comes back to the shot
        turn += spin * dt;
        spin *= Math.exp(-3.2 * dt);
        if (Math.abs(spin) < 6) turn *= Math.exp(-0.9 * dt);
      }
      trauma = Math.max(0, trauma - dt * 1.5);
      place(t);
    },
    horizon: () => horizonY,
    yaw: () => p.yaw.v + turn,
  };
}
