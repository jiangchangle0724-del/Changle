/**
 * What keeps her from being a doll (Dec 24; Steve: "惊艳美丽，逼真，细节"): where her eyes go from one moment to the next,
 * and the air on her stage, which moves her hair and what she wears a little even while she stands. Only numbers by time:
 * no three.js here, tested without a page.
 */

/** to her left, up; radians */
export type Off = readonly [number, number];

/**
 * How far her eyes are off the one she looks at. A person's eyes rest, jump, rest again: mostly on the one before them,
 * a hair's breadth from here to there; now and then away for half a second, and back. (Eyes that never moved looked through you.)
 */
export function makeGlance(rnd: () => number = Math.random): (t: number, dt: number) => Off {
  let until = 0;
  let away = false;
  let x = 0, y = 0, tx = 0, ty = 0;
  return (t, dt) => {
    if (t >= until) {
      away = !away && rnd() < 0.17;
      const a = rnd() * Math.PI * 2;
      const r = away ? 0.11 + 0.1 * rnd() : 0.004 + 0.018 * rnd();
      tx = Math.cos(a) * r;
      ty = Math.sin(a) * r * (away ? 0.35 : 0.7);
      until = t + (away ? 0.35 + 0.45 * rnd() : 0.45 + 2 * rnd() * rnd());
    }
    // (the jump itself takes a twentieth of a second)
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 45);
    x += (tx - x) * k;
    y += (ty - y) * k;
    return [x, y];
  };
}

/** The air on her stage at `t` seconds (m/s: across, up, away from the room): a soft stream that comes and goes, a tenth to a third of a metre a second. */
export function breeze(t: number): [number, number, number] {
  const g = 0.5 + 0.5 * Math.sin(t * 0.83) * Math.sin(t * 0.31 + 1.3);
  const s = 0.1 + 0.3 * g * g;
  return [s * (0.72 + 0.28 * Math.sin(t * 0.47)), s * 0.16, -s * 0.6];
}
