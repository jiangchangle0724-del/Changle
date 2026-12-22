// A camera player as a pose: their phone sends fifteen joints as seen from the front (camera/body.ts
// liveJoints: cm, across and up from the floor), and their 团子 on the stage moves as they do. What a
// flat picture can't say is guessed the way a body would do it: a short-looking arm reaches forward.
import { BASE, over, type Pose, type V3 } from "../coach/pose";
import { ANKLE_Y, FOREARM, HIP_Y, UPPER_ARM } from "../coach/sizes";

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function livePose(j: ArrayLike<number>): Pose {
  const at = (k: number): [number, number] => [j[2 * k]! / 100, j[2 * k + 1]! / 100];
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const o = over(BASE, {});
  const [shR, shL, elR, elL, wrR, wrL] = [1, 2, 3, 4, 5, 6].map(at) as [[number, number], [number, number], [number, number], [number, number], [number, number], [number, number]];
  const S = mid(shR, shL);
  const H = mid(at(7), at(8));
  // leaning: the back's tilt, and the shoulders' against it (+ to the screen's left)
  const back = clamp(Math.atan2(-(S[0] - H[0]), S[1] - H[1]), -0.7, 0.7);
  const line = clamp(Math.atan2(shR[1] - shL[1], Math.max(0.05, shR[0] - shL[0])), -0.6, 0.6);
  o.px = clamp(H[0], -0.7, 0.7);
  o.py = clamp(H[1] + 0.04 - HIP_Y, -0.42, 0.14);
  o.roll = back * 0.55;
  o.cRoll = back * 0.45 + (line - back) * 0.4;
  const t = o.roll + o.cRoll;
  const [c, s] = [Math.cos(t), Math.sin(t)];
  const seen = (p: [number, number]): [number, number] => [(p[0] - S[0]) * c + (p[1] - S[1]) * s, -(p[0] - S[0]) * s + (p[1] - S[1]) * c];
  const arm = (sh: [number, number], el: [number, number], wr: [number, number]): { h: V3; e: V3 } => {
    const [a, b, w] = [seen(sh), seen(el), seen(wr)];
    const la = Math.min(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / UPPER_ARM);
    const lb = Math.min(1, Math.hypot(w[0] - b[0], w[1] - b[1]) / FOREARM);
    const z = 0.05 + 0.42 * UPPER_ARM * Math.sqrt(1 - la * la) + 0.85 * FOREARM * Math.sqrt(1 - lb * lb);
    return { h: [w[0], w[1], z], e: [b[0] - (a[0] + w[0]) / 2, b[1] - (a[1] + w[1]) / 2 - 0.02, -0.10] };
  };
  const R = arm(shR, elR, wrR);
  const L = arm(shL, elL, wrL);
  o.hR = R.h;
  o.hL = L.h;
  o.eR = R.e;
  o.eL = L.e;
  o.pR = [-0.3, 0, 1];
  o.pL = [0.3, 0, 1];
  const foot = (k: number, side: 1 | -1) => {
    const a = at(k);
    const lift = Math.max(0, a[1] - ANKLE_Y - 0.02);
    return { x: clamp(a[0], -1, 1), z: lift > 0.05 ? 0.08 : 0, lift, yaw: side * 0.14, pitch: lift > 0.05 ? -0.35 : 0 };
  };
  o.fR = foot(11, 1);
  o.fL = foot(12, -1);
  const hd = at(0);
  o.hRoll = clamp(Math.atan2(-(hd[0] - S[0]), hd[1] - S[1]) - t, -0.5, 0.5);
  return o;
}

/** The bones a wrong part is (camera/body.ts PARTS, in its order): lit red for a moment. */
export const WRONG_BONES: readonly (readonly string[])[] = [["upR"], ["loR", "handR"], ["upL"], ["loL", "handL"], ["thR"], ["knR"], ["thL"], ["knL"], ["footR"], ["footL"], ["hips", "spine", "chest"]];
