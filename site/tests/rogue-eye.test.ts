/**
 * 流氓十三张's camera card says where somebody moved (games/rogueEye.ts): made-up pictures, a room with
 * things in it and people before it, seen by a phone in a hand.
 * Run: npx tsx tests/rogue-eye.test.ts
 */
import assert from "node:assert/strict";
import { EYE, makeEye, type Spot } from "../src/games/rogueEye";

/** a random number that is the same every run */
function dice(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0), s / 4294967296);
}
type Way = (t: number) => [number, number];
type Scene = {
  seed: number;
  seconds?: number;
  /** how far each person has gone, in parts of the picture, at `t` seconds */
  people?: Way[];
  /** how far the hand has slid, how far it has turned (radians) */
  hand?: (t: number) => [number, number, number];
  light?: (t: number) => number;
  noise?: number;
  /** what the phone looks at instead before `t` seconds */
  floor?: number;
};
const still: Way = () => [0, 0];
/** where the people stand (their middles) */
const AT: [number, number][] = [
  [0.2, 0.55],
  [0.5, 0.5],
  [0.8, 0.6],
];

/** What the phone has to say after `seconds` of one of these, at twelve looks a second. */
function watch(s: Scene): Spot[] | null {
  const rnd = dice(s.seed);
  const waves = Array.from({ length: 14 }, () => [rnd() * 40 - 20, rnd() * 40 - 20, rnd() * 6.3, 10 + rnd() * 14]);
  const room = (x: number, y: number) => {
    let v = 95;
    for (const [a, b, c, d] of waves) v += d * Math.sin(a * x + b * y + c) * 0.5;
    return v + (x > 0.62 && x < 0.9 && y > 0.08 && y < 0.3 ? 60 : 0) + (y > 0.82 ? -30 : 0);
  };
  const other = (x: number, y: number) => 80 + 50 * Math.sin(31 * x + 3) * Math.sin(27 * y);
  const coat = AT.map(() => [30 + rnd() * 60, 25 + rnd() * 25, rnd() * 6]);
  const eye = makeEye();
  const T = Math.round((s.seconds ?? 2.4) * 12);
  for (let k = 0; k < T; k++) {
    const t = k / 12;
    const [hx, hy, turn] = s.hand?.(t) ?? [0, 0, 0];
    const lit = s.light?.(t) ?? 1;
    const go = AT.map((_, i) => (s.people?.[i] ?? still)(t));
    const grey = new Float32Array(EYE * EYE);
    for (let j = 0; j < EYE; j++)
      for (let i = 0; i < EYE; i++) {
        const u = (i + 0.5) / EYE - 0.5 - hx;
        const w = (j + 0.5) / EYE - 0.5 - hy;
        const x = u * Math.cos(turn) + w * Math.sin(turn) + 0.5;
        const y = w * Math.cos(turn) - u * Math.sin(turn) + 0.5;
        let v = s.floor && t < s.floor ? other(x + t, y) : room(x, y);
        if (!(s.floor && t < s.floor))
          AT.forEach(([ax, ay], n) => {
            const px = x - ax - go[n][0];
            const py = y - ay - go[n][1];
            // a head and a body
            const d = Math.min(Math.hypot(px / 0.055, (py + 0.17) / 0.07), Math.hypot(px / 0.09, (py - 0.06) / 0.17));
            const soft = Math.max(0, Math.min(1, (1.08 - d) / 0.16));
            if (soft) v = v * (1 - soft) + soft * (coat[n][0] + coat[n][1] * Math.sin(px * 60 + coat[n][2]) * Math.cos(py * 45));
          });
        grey[j * EYE + i] = Math.max(0, Math.min(255, v * lit + (rnd() + rnd() + rnd() - 1.5) * 2 * (s.noise ?? 2)));
      }
    eye.see(grey);
  }
  return eye.verdict();
}
const near = (s: Spot | undefined, who: number, what: string, slid: [number, number] = [0, 0]) => {
  assert.ok(s, `${what}: something is marked`);
  assert.ok(Math.abs(s.x - AT[who][0] - slid[0]) < 0.14 && Math.abs(s.y - AT[who][1] - slid[1]) < 0.24, `${what}: it is person ${who} (${s.x.toFixed(2)}, ${s.y.toFixed(2)})`);
};
/** a hand that is never quite still */
const shaky = (t: number): [number, number, number] => [0.02 * Math.sin(5 * t) + 0.008 * Math.sin(13 * t + 1), 0.015 * Math.sin(4 * t + 2), 0.012 * Math.sin(3 * t + 0.5)];

for (const seed of [1, 2, 5]) {
  // one of them steps aside, fast, slowly, or keeps shaking with laughter: marked, whoever it is, and nobody else
  const who = seed % 3;
  const only = (way: Way) => AT.map((_, i) => (i === who ? way : still));
  near(watch({ seed, people: only((t) => [t > 1.2 ? 0.07 : 0, 0]), hand: shaky })?.[0], who, `a jump (${seed})`);
  near(watch({ seed, people: only((t) => [0, 0.03 * t]), hand: shaky, noise: 5 })?.[0], who, `a slow slide (${seed})`);
  near(watch({ seed, people: only((t) => [0.03 * Math.sin(14 * t), 0]), hand: shaky })?.[0], who, `laughing (${seed})`);
  assert.equal(watch({ seed, people: only((t) => [t > 1.2 ? 0.07 : 0, 0]), hand: shaky })?.length, 1, `one ring for one of them (${seed})`);
  // nobody moved: not the hand's shake, nor the camera finding its exposure, nor a grainy picture
  assert.deepEqual(watch({ seed, hand: shaky, light: (t) => 1 + 0.25 * Math.exp(-3 * t), noise: 6 }), [], `nobody (${seed})`);
}
// the ring is where they are in the photo, not where they were when the watching began
near(watch({ seed: 7, people: [still, (t) => [t > 1 ? 0.06 : 0, 0], still], hand: (t) => [0.05 * t, -0.03 * t, 0] })?.[0], 1, "the phone has drifted", [0.11 + 0.04, -0.066]);
// two of them: both, the one who moved most first
const both = watch({ seed: 8, people: [(t) => [t > 1 ? 0.09 : 0, 0], still, (t) => [t > 1.4 ? -0.08 : 0, 0]] });
assert.equal(both?.length, 2, "two rings for two of them");
// it was still being pointed at the table: the watching begins when it is
near(watch({ seed: 9, floor: 0.7, people: [still, still, (t) => [t > 1.6 ? -0.07 : 0, 0]], hand: shaky })?.[0], 2, "pointed late");
// the camera came too late to say, or the phone was waved about all the time
assert.equal(watch({ seed: 10, seconds: 0.4 }), null, "too short to say");
assert.equal(watch({ seed: 11, hand: (t) => [0.4 * Math.sin(9 * t), 0.3 * Math.cos(8 * t), 0] }), null, "waved about");

console.log("all passed");
