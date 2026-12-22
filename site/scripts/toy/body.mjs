// The toy itself: feet on y = 0, facing +z, about 1.94 high to the top of the skull; the head is over half of it.
import * as S from "./sdf.mjs";

const { clamp } = S;
/** the middle of the skull */
const C = [0, 1.42, 0];
const hq = S.squ(0, 1.42, 0, 0.6, 0.52, 0.52, 2.8);
/** the skull: a soft dice (the dumpling's cousin), a little fuller at the cheeks */
const skull = (x, y, z) => { const s = clamp((1.42 - y) / 0.52, -1, 1); return hq(x / (1 + 0.045 * s), y, z); };
const ears = S.mir(S.cut(S.ell(0.612, 1.325, -0.03, 0.062, 0.1, 0.075), S.ell(0.672, 1.325, 0.0, 0.03, 0.055, 0.04), 0.02));
const nose = S.ell(0, 1.262, 0.519, 0.03, 0.022, 0.026);
const head = S.uni(0.035, skull, ears, nose);
const hands = S.mir(S.uni(0.03, S.ell(0.505, 0.42, 0.045, 0.082, 0.09, 0.085), S.ell(0.455, 0.45, 0.115, 0.034, 0.042, 0.036)));
const sq = (f, s = 0.88) => (x, y, z) => f(x, y, z / s) * 0.94;
const torso = sq(S.uni(0.08, S.cone([0, 0.47, 0], [0, 0.8, 0], 0.248, 0.2), S.mir(S.sphere(0.13, 0.79, 0, 0.1))));
/** the sleeves (o: how much thicker than the arm; to: how far down, 1 the wrist) */
const sleeve = (o = 0, to = 1) => { const E = [0.345, 0.635, 0.005], H = [0.452, 0.49, 0.03], S0 = [0.17, 0.795, 0], k = clamp((to - 0.5) * 2, 0, 1), e = to < 0.5 ? S0.map((v, i) => v + (E[i] - v) * to * 2) : E;
  return S.mir(to <= 0.5 ? S.cone(S0, e, 0.1 + o, 0.099 + o) : S.uni(0.05, S.cone(S0, E, 0.1 + o, 0.098 + o), S.cone(E, E.map((v, i) => v + (H[i] - v) * k), 0.098 + o, 0.098 + o - 0.008 * k))); };
const arms = S.mir(S.uni(0.05, S.cone([0.17, 0.795, 0], [0.345, 0.635, 0.005], 0.078, 0.074), S.cone([0.345, 0.635, 0.005], [0.49, 0.445, 0.04], 0.074, 0.066)));
/** the legs' cloth: from the hips down to y = `to` */
const legs = (o = 0, to = 0.17, r1 = 0.118) => S.uni(0.03, sq(S.ell(0, 0.4, 0, 0.235 + o, 0.13, 0.235 + o)), S.mir(S.cone([0.122, 0.36, 0], [0.122 + 0.013 * (0.36 - to) / 0.19, to, 0], 0.128 + o, r1 + o)));
const bare = S.mir(S.cone([0.122, 0.38, 0], [0.137, 0.1, 0], 0.092, 0.08));
/** a point `o` off the skull, at an angle round it (0 the face, 90 its left ear) and a height */
const on = (deg, y, o = 0.05) => { const a = deg * Math.PI / 180, s = Math.sin(a), c = Math.cos(a); let r = 0.7; for (let i = 0; i < 30; i++) r -= (skull(s * r, y, c * r) - o) * 0.8; return [s * r, y, c * r]; };
export { C, skull, head, hands, torso, sleeve, arms, legs, bare, sq, on };
