/*
 * 林波舞's step counter (src/party/limbo/steps.ts): is somebody walking, by the phone on their chest?
 * Run with `npx tsx tests/limbo-steps.test.ts`.
 *  1. On real people (fixtures/limbo-steps.json: a few seconds of the MHEALTH recordings, CC BY 4.0):
 *     walking it counts their steps, standing still and bending over it counts none; and the same with
 *     the walk slowed down to a shuffle, with readings that arrive in threes (a busy page), with the
 *     pull of the earth taken out by the phone, and with the phone upside down or its signs the other
 *     way round (an iPhone's are).
 *  2. A step is told at once: within a third of a second of the foot coming down.
 *  3. What went before `calm` isn't a step, and a lone knock isn't two.
 *  4. A recording made by …/play?c=steps (stepsRecord.ts) comes back out of its text the way it went in: the
 *     same steps are counted in it.
 */
import { readFileSync } from "node:fs";
import { STEP_RISE, stepCounter, type Push, type V3 } from "../src/party/limbo/steps";
import { pack, unpack } from "../src/party/limbo/stepsRecord";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

type Cut = { what: "walking" | "standing" | "bending"; who: number; steps: number; chest: number[] };
const { cuts } = JSON.parse(readFileSync(new URL("./fixtures/limbo-steps.json", import.meta.url), "utf8")) as { cuts: Cut[] };
const readings = (c: Cut): V3[] => Array.from({ length: c.chest.length / 3 }, (_, i) => [c.chest[i * 3] / 100, c.chest[i * 3 + 1] / 100, c.chest[i * 3 + 2] / 100]);
const mean = (x: V3[]): V3 => [0, 1, 2].map((c) => x.reduce((a, b) => a + b[c], 0) / x.length) as unknown as V3;
/** the same thing done `k` times as fast: a push goes with the square of the speed */
const at = (x: V3[], k: number): V3[] => {
  const m = mean(x);
  const out: V3[] = [];
  for (let i = 0; i < x.length - 1; i += k) {
    const j = Math.floor(i);
    out.push([0, 1, 2].map((c) => m[c] + (x[j][c] * (1 - i + j) + x[j + 1][c] * (i - j) - m[c]) * k * k) as unknown as V3);
  }
  return out;
};
type How = { /** readings arrive so many at once */ late?: number; /** the phone takes the pull out itself */ own?: boolean; /** and which way round it gives them */ sign?: number };
function count(x: V3[], { late = 1, own = false, sign = 1 }: How = {}) {
  const c = stepCounter();
  const m = mean(x);
  let n = 0;
  x.forEach((v, i) => {
    const all = v.map((q) => q * sign) as unknown as V3;
    const push = own ? (v.map((q, k) => (q - m[k]) * sign) as unknown as V3) : null;
    if (c.add({ t: Math.ceil(i / late) * late * 20, all, own: push })) n++;
  });
  return n;
}
const cutsOf = (what: Cut["what"]) => cuts.filter((c) => c.what === what);

// 1. real people
for (const c of cutsOf("walking")) {
  const x = readings(c);
  // (what is cut off at either end may be a step more or less)
  const near = (n: number) => Math.abs(n - c.steps) <= 2;
  const n = count(x);
  ok(near(n), `walking, person ${c.who}: ${n} steps, their ankle has ${c.steps}`);
  const slow = count(at(x, 0.6));
  ok(near(slow), `...as slow as a shuffle, the pushes a third as strong: ${slow}`);
  const busy = count(x, { late: 3 });
  ok(near(busy), `...three readings at a time, from a busy phone: ${busy}`);
  const fused = [count(x, { own: true }), count(x, { own: true, sign: -1 }), count(x, { sign: -1 })];
  ok(fused.every(near), `...with the pull taken out, and the signs the other way round, as an iPhone has them: ${fused.join(", ")}`);
}
for (const c of cutsOf("standing")) ok(count(readings(c)) === 0, `standing still, person ${c.who}: none`);
{
  const n = cutsOf("bending").map((c) => count(readings(c)));
  ok(n.every((k) => k <= 1), `bending over and up again, four times or so: ${n.join(" and ")} (that is how anyone gets to the bar)`);
}

// 2 and 3. steps made by hand: a dip and a rise of the push along the pull, 9.8 down the phone
{
  const HZ = 60;
  const feed = (c: ReturnType<typeof stepCounter>, push: (t: number) => number, from: number, to: number) => {
    const told: number[] = [];
    for (let i = Math.round(from * HZ); i < Math.round(to * HZ); i++) if (c.add({ t: (i / HZ) * 1000, all: [0, 9.8 + push(i / HZ), 0] })) told.push(i / HZ);
    return told;
  };
  /** a foot coming down at each of these (s): the body sinks into it, and is caught */
  const steps = (when: number[], size: number) => (t: number) => when.reduce((a, w) => a + (Math.abs(t - w) < 0.25 ? -size * Math.cos(((t - w) / 0.25) * Math.PI) * 0.5 - size * 0.5 : 0), 0);
  const when = [1, 1.7, 2.4, 3.1];
  const told = feed(stepCounter(), steps(when, 1.6), 0, 4);
  ok(told.length === 4, `four steps: ${told.length}`);
  ok(told.every((t, i) => t > when[i] && t - when[i] < 0.34), `each told as it lands (${told.map((t, i) => Math.round((t - when[i]) * 1000)).join(", ")} ms after)`);
  ok(feed(stepCounter(), steps(when, STEP_RISE * 0.4), 0, 4).length === 0, "a sway isn't one");
  ok(feed(stepCounter(), steps([1, 1.12], 1.6), 0, 2.5).length === 1, "nor is a second knock right after the first");
  const c = stepCounter();
  feed(c, steps([1], 1.6), 0, 1.02);
  c.calm();
  ok(feed(c, steps([1], 1.6), 1.02, 1.1).length === 0, "and what was under way when they got to the bar doesn't count");
}

// 4. a recording, there and back
for (const c of cutsOf("walking")) {
  const x = readings(c);
  const m = mean(x);
  const again = (pushes: Push[]) => {
    const k = stepCounter();
    return pushes.filter((p) => k.add(p)).length;
  };
  for (const how of ["own", "all"] as const) {
    const pushes: Push[] = x.map((v, i) => ({ t: 5000 + i * 20, all: v, own: how === "own" ? (v.map((q, j) => q - m[j]) as unknown as V3) : null }));
    const text = pack({ counted: 9, real: 10, pushes });
    const back = unpack(` ${text}\n`);
    ok(back?.counted === 9 && back.real === 10 && !!back.pushes[0].own === (how === "own"), `a recording (${how}) of person ${c.who} says how many were counted and how many taken: ${text.length} characters`);
    const n = again(back!.pushes);
    ok(Math.abs(n - c.steps) <= 2, `...and holds their ${c.steps} steps: ${n}`);
  }
}
ok(unpack("something else") === null, "anything else isn't one");

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
