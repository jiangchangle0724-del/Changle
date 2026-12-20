// The angles tip only the body above the base. Speeds are fractions of a run, angles
// in radians, dt in seconds. Braking takes the weight from the toes to the heels.
const rad = Math.PI / 180;
const unit = (x: number) => Math.max(0, Math.min(1, x));
function smooth(x: number) {
  const p = unit(x);
  return p * p * (3 - 2 * p);
}

export function pitch(speed: number, braking: number) {
  const b = smooth(braking);
  return rad * (7 * unit(speed) * (1 - b) - 4 * b);
}

/** Positive about local Z leans left, toward the centre on a forward walk. */
export const bank = (speed: number, dir: number) => rad * 4 * unit(speed) * dir;

/** One pole, so even a long frame can't overshoot. Less than 1% remains at 300 ms. */
export const settle = (angle: number, target: number, dt: number) => target + (angle - target) * Math.exp(-dt / 0.06);

/** Fraction of standing height lost since landing (ms). Ease up past rest just once. */
export function dip(ms: number) {
  if (ms <= 0 || ms >= 390) return 0;
  if (ms <= 90) return 0.05 * smooth(ms / 90);
  if (ms <= 310) return 0.05 - 0.054 * smooth((ms - 90) / 220);
  return -0.004 * (1 - smooth((ms - 310) / 80));
}

/** The rim spreads as the traveler takes the weight, then eases back to its own size. */
export function swell(ms: number) {
  if (ms <= 0 || ms >= 300) return 1;
  return 1 + 0.12 * smooth(ms <= 90 ? ms / 90 : (300 - ms) / 210);
}

/** Contact with the paper, from the height above the board in board units. */
export function patch(lift: number) {
  const air = smooth(lift / 120);
  return { size: 1 - 0.55 * air, strength: 1 - 0.92 * air };
}
