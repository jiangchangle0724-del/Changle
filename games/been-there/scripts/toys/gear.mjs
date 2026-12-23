// What the travelers carry, out of the same blocks as the toys themselves (sdf.mjs): fat, round and
// glossy. In the toy's own measures (feet on y = 0, facing +z, its left +x, 1.94 to the top of the
// skull). A part: its colour slot, its shape, the box it's in, the cells it's meshed with, and what it
// goes with (`on`): the chest, or a hand, about the middle of the grip and always the right way up.
import * as S from "./sdf.mjs";

const { clamp, mix, step, uni, smax, smin, mir, inter, cut, off, cone, ell, box, ring, sphere, lock, turn } = S;
const { abs, sin, cos, atan2, sqrt, min, max, PI } = Math;
const P = (slot, f, b, h = 0.012, on = "chest") => ({ slot, f, b, h, on });
const at = (f, x, y, z) => (a, b, c) => f(a - x, b - y, c - z);
/** a tube along z (a lens), or along x (a roll) */
const tubeZ = (r, z0, z1, k = 0.012) => (x, y, z) => smax(sqrt(x * x + y * y) - r, smax(z0 - z, z - z1, k), k);
const tubeX = (r, w, k = 0.012) => (x, y, z) => smax(sqrt(y * y + z * z) - r, abs(x) - w, k);
const tubeY = (r, y0, y1, k = 0.012) => (x, y, z) => smax(sqrt(x * x + z * z) - r, smax(y0 - y, y - y1, k), k);

export const gear = {
  // a camera on a strap: a fat little body, a big lens
  camera: () => {
    const [cy, cz] = [0.6, 0.325];
    const strap = mir(lock([[0.125, cy + 0.05, cz - 0.02], [0.185, 0.76, 0.215], [0.17, 0.875, 0.04], [0.09, 0.9, -0.12], [0, 0.895, -0.17]], [0.024, 0.026, 0.028, 0.028, 0.028], [0.012, 0.012, 0.012, 0.012, 0.012], [0, 0.72, 0]));
    return [
      P("cream", uni(0.012, box(0, cy, cz, 0.15, 0.095, 0.052, 0.036), box(0, cy + 0.095, cz, 0.056, 0.03, 0.036, 0.02)), [-0.2, 0.46, 0.24, 0.2, 0.76, 0.42], 0.0105),
      P("dark", uni(0.004, at(tubeZ(0.078, 0.03, 0.105, 0.014), 0, cy - 0.006, cz), box(0, cy - 0.006, cz, 0.156, 0.05, 0.0545, 0.02)), [-0.2, 0.47, 0.26, 0.2, 0.7, 0.46], 0.0105),
      P("glass", at(tubeZ(0.052, 0.08, 0.111, 0.016), 0, cy - 0.006, cz), [-0.08, 0.5, 0.38, 0.08, 0.68, 0.46], 0.009),
      P("white", uni(0, ell(-0.018, cy + 0.016, cz + 0.112, 0.012, 0.016, 0.006), box(0, cy + 0.098, cz + 0.035, 0.03, 0.014, 0.006, 0.005)), [-0.06, 0.56, 0.33, 0.06, 0.73, 0.46], 0.006),
      P("trim", uni(0, at(tubeY(0.02, 0.09, 0.116, 0.006), 0.1, cy, cz), strap), [-0.26, 0.55, -0.24, 0.26, 0.96, 0.4], 0.0105),
    ];
  },
  // a pillow round the neck, open at the front, a snap on one end
  pillow: () => {
    const [y0, R, r] = [0.855, 0.315, 0.135];
    const tor = (x, y, z) => { const q = sqrt(x * x + ((z + 0.015) / 0.94) ** 2) - R, b = (y - y0 + 0.05 * step(-0.1, 0.4, z)) / 0.86; return (sqrt(q * q + b * b) - r) * 0.86; };
    const gap = (x, y, z) => (z < 0 ? 9 : (0.105 - abs(x)) * 0.9);
    const ends = mir(sphere(0.165, y0 - 0.045, 0.262, 0.112));
    const all = (x, y, z) => smin(smax(tor(x, y, z), gap(x, y, z), 0.05), ends(x, y, z), 0.05);
    return [
      P("soft", (x, y, z) => all(x, y, z) - 0.004 * abs(sin(atan2(x, z) * 9)), [-0.52, 0.62, -0.5, 0.52, 1.06, 0.46], 0.0135),
      P("trim", uni(0, mir(ell(0.165, y0 - 0.045, 0.374, 0.034, 0.034, 0.013))), [-0.24, 0.72, 0.33, 0.24, 0.9, 0.42], 0.008),
    ];
  },
  // a guide's flag, held up in the right hand: a pennant that ripples out to that side, a gold ball on top
  flag: () => {
    const [y0, y1] = [-0.24, 1.42];
    // (it leans out to its side, clear of a big head of hair)
    const lean = (f) => S.turn(S.flip(f), [0, 0, 0], "z", 17);
    const wave = (x) => 0.036 * sin(x * 10);
    const cloth = (x, y, z) => { const u = clamp((x - 0.02) / 0.62, 0, 1), h = mix(0.225, 0.04, u), c = 1.15 - 0.03 * u; return smax(smax(abs(y - c) - h, smax(0.012 - x, x - 0.65, 0.02), 0.03), (abs(z - wave(x)) - 0.017) * 0.9, 0.012); };
    const star = (x, y) => { x -= 0.21; y -= 1.145; const a = atan2(y, x) + PI / 2, m = abs(((a / (2 * PI / 5)) % 1 + 1) % 1 - 0.5) * 2; return sqrt(x * x + y * y) - mix(0.062, 0.128, m * m); };
    return [
      P("wood", lean(tubeY(0.021, y0, y1, 0.014)), [-0.5, y0 - 0.05, -0.05, 0.12, y1 + 0.05, 0.05], 0.0105, "handR"),
      P("main", lean(cloth), [-1.12, 0.6, -0.1, -0.1, 1.55, 0.1], 0.0125, "handR"),
      P("cream", lean((x, y, z) => smax(star(x, y) * 0.8, (abs(z - wave(x)) - 0.023) * 0.9, 0.006)), [-0.85, 0.8, -0.09, -0.15, 1.4, 0.09], 0.0095, "handR"),
      P("gold", lean(uni(0.01, sphere(0, y1 + 0.025, 0, 0.042), at(tubeY(0.03, -0.024, 0.0, 0.006), 0, y1, 0))), [-0.55, 1.2, -0.07, -0.25, 1.52, 0.07], 0.0105, "handR"),
    ];
  },
  // a pack nearly as big as the traveler, a rolled mat under it
  pack: () => {
    const [cy, cz, my] = [0.67, -0.44, 0.27];
    const straps = mir(lock([[0.17, 0.82, -0.24], [0.185, 0.915, -0.06], [0.19, 0.86, 0.15], [0.195, 0.69, 0.265], [0.22, 0.52, 0.2], [0.235, 0.46, -0.02], [0.2, 0.46, -0.22]], [0.032, 0.04, 0.04, 0.036, 0.03, 0.028, 0.028], [0.015, 0.016, 0.016, 0.015, 0.013, 0.013, 0.013], [0, 0.66, 0]));
    const flap = inter(box(0, cy + 0.2, cz + 0.004, 0.312, 0.14, 0.198, 0.1), (x, y) => cy + 0.09 + 0.025 * cos(x * 8) - y, 0.03);
    const roll = (x, y, z) => { const a = y - my, b = z - cz, q = sqrt(a * a + b * b); const s = abs(((q / 0.034 + atan2(a, b) / (2 * PI)) % 1 + 1) % 1 - 0.5); return smax(q - 0.118, abs(x) - 0.47 + (q < 0.108 ? 0.014 * step(0.3, 0.45, s) : 0), 0.024); };
    return [
      P("main", uni(0.03, box(0, cy, cz, 0.295, 0.29, 0.175, 0.1), mir(box(0.31, cy - 0.12, cz, 0.075, 0.13, 0.11, 0.055))), [-0.42, 0.34, -0.66, 0.42, 1.02, -0.22], 0.0155),
      P("trim", uni(0.012, flap, box(0, cy - 0.12, cz - 0.17, 0.18, 0.1, 0.06, 0.04), straps), [-0.36, 0.4, -0.72, 0.36, 1.06, 0.32], 0.0125),
      P("gold", uni(0, mir(box(0.115, cy + 0.06, cz - 0.205, 0.025, 0.036, 0.014, 0.009)), box(0, cy - 0.05, cz - 0.232, 0.028, 0.016, 0.01, 0.007)), [-0.18, 0.56, -0.72, 0.18, 0.82, -0.6], 0.009),
      P("mat", roll, [-0.52, my - 0.16, cz - 0.16, 0.52, my + 0.16, cz + 0.16], 0.0125),
      P("cream", uni(0, mir((x, y, z) => { const q = sqrt((y - my) ** 2 + (z - cz) ** 2) - 0.12; return smax(abs(q) - 0.012, abs(x - 0.24) - 0.028, 0.006); })), [-0.3, my - 0.16, cz - 0.16, 0.3, my + 0.16, cz + 0.16], 0.0105),
    ];
  },
  // a suitcase on wheels: ribbed shell, stickers, its handle up in the hand (the hand is 0.42 up)
  suitcase: () => {
    const [cy, hh] = [-0.205, 0.17];
    const shell = (x, y, z) => box(0, cy, 0, 0.165, hh, 0.092, 0.05)(x, y, z) - 0.0045 * step(-0.2, 0.7, cos(x * 62)) * step(0.0, 0.02, abs(z) - 0.03);
    return [
      P("main", shell, [-0.21, -0.42, -0.14, 0.21, 0.0, 0.14], 0.0105, "handR"),
      P("trim", uni(0, box(0, cy, 0, 0.169, hh + 0.004, 0.014, 0.012), mir(box(0.075, cy, 0.0, 0.017, hh + 0.007, 0.0965, 0.012))), [-0.2, -0.41, -0.13, 0.2, 0.0, 0.13], 0.0095, "handR"),
      P("steel", uni(0.006, mir(cone([0.052, -0.05, -0.035], [0.052, 0.0, -0.035], 0.0125, 0.0125)), cone([-0.052, 0.0, -0.035], [0.052, 0.0, -0.035], 0.019, 0.019)), [-0.09, -0.07, -0.07, 0.09, 0.03, 0.0], 0.0075, "handR"),
      P("dark", uni(0, ...[-1, 1].flatMap((s) => [-1, 1].map((c) => at(tubeX(0.032, 0.014, 0.008), s * 0.12, -0.388, c * 0.058)))), [-0.17, -0.43, -0.11, 0.17, -0.34, 0.11], 0.009, "handR"),
      P("cream", uni(0, at(tubeZ(0.046, 0.08, 0.1, 0.006), 0.0, cy + 0.06, 0)), [-0.07, -0.22, 0.06, 0.07, -0.07, 0.12], 0.008, "handR"),
      P("rose", uni(0, turn(box(0.0, cy - 0.07, 0.093, 0.05, 0.03, 0.007, 0.005), [0, cy - 0.07, 0.093], "z", -14)), [-0.08, -0.34, 0.07, 0.08, -0.2, 0.12], 0.008, "handR"),
    ];
  },
  // a globe on a gold foot, its lands standing off the sea
  globe: () => {
    const [cy, r] = [0.235, 0.135];
    const sea = sphere(0, cy, 0, r);
    // (a few round continents, where they look right rather than where they are)
    const lands = [[0.35, 0.55, 0.75, 0.075], [0.05, 0.3, 1, 0.055], [0.42, -0.35, 0.8, 0.055], [-0.6, 0.45, 0.65, 0.06], [-0.75, -0.2, 0.6, 0.066], [-0.45, -0.55, 0.7, 0.04], [0.9, 0.2, -0.3, 0.08], [0.6, 0.3, -0.8, 0.07], [-0.5, 0.5, -0.7, 0.085], [-0.2, -0.4, -0.9, 0.06], [0, 1, 0.1, 0.045]].map(([x, y, z, q]) => { const l = sqrt(x * x + y * y + z * z); return sphere((x / l) * r, cy + (y / l) * r, (z / l) * r, q); });
    const land = inter(off(sea, 0.0085), uni(0.03, ...lands), 0.006);
    const tilt = (f) => turn(f, [0, cy, 0], "z", -20);
    return [
      P("sea", sea, [-0.16, 0.08, -0.16, 0.16, 0.4, 0.16], 0.0115, "handR"),
      P("leaf", land, [-0.17, 0.07, -0.17, 0.17, 0.41, 0.17], 0.0085, "handR"),
      P("gold", uni(0.012, tilt(cut(turn(ring(0, cy, 0, r + 0.026, 0.0125), [0, cy, 0], "x", 90), (x) => x - 0.02, 0.01)), cone([0, 0.0, 0], [0, 0.075, 0], 0.016, 0.02), at(tubeY(0.07, -0.02, 0.012, 0.012), 0, 0, 0)), [-0.2, -0.05, -0.1, 0.2, 0.42, 0.1], 0.0085, "handR"),
    ];
  },
};
