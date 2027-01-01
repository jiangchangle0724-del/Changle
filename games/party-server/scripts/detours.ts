// Writes src/client/coach/detours.ts: `npx tsx scripts/detours.ts [a move's id …]` (no ids: every move there is, ten minutes
// or so; with ids, those are done again and the others kept).
//
// Every move is put on the body in the clothes of every dance it's in, a sixteenth of a beat at a time. Where a wrist moves much
// further than its pose asked it to, it was thrown out of something it was going through. Then that hand, or the other,
// is taken a little out of its way around that moment (12 cm at most, 18 round a shoulder), and the smallest way round that
// keeps both wrists calm is kept. Hands that are together (a clap, a salute) stay together.
import { readFileSync, writeFileSync } from "node:fs";
import { DETOURS, type Detour } from "../src/client/coach/detours";
import { animatedMoves, moveAnim, poseOf } from "../src/client/coach/moves";
import { exaggerate } from "../src/client/coach/pose";
import { styleOf } from "../src/client/coach/style";
import { Body } from "../src/client/stage/body";
import { gripsOf } from "../src/client/stage/hands";
import { outfitOf } from "../src/client/stage/outfits";
import { unpackSuit } from "../src/client/stage/suit";
import { ROUTINES } from "../src/shared/catalog";
import { SONGS, songMoves } from "../src/shared/songs";

const STEP = 1 / 16;
/** a wrist may move this much further than it was asked to, in a sixteenth of a beat (m) */
const CALM = 0.05;
const only = process.argv.slice(2);
const all = DETOURS as Record<string, Detour[]>;

interface Worn { body: Body; big: number }
const suits = new Map<string, ReturnType<typeof unpackSuit>>();
const suit = (n: string) => suits.get(n) ?? suits.set(n, unpackSuit(new Uint8Array(readFileSync(`assets/coach/${n}.gz`)))).get(n)!;
const dressed = (id: string | null): Worn => {
  const o = outfitOf(id);
  const body = new Body(suit(o.suit));
  body.wear(o.fit ?? {});
  return { body, big: id ? styleOf(id).big : 1 };
};
const plain = dressed(null);
const wears = new Map<string, Worn[]>();
for (const s of [...SONGS, ...ROUTINES]) {
  const w = dressed(s.id);
  for (const id of new Set("dance" in s ? songMoves(s) : [s.warmup, ...s.sections.map((x) => x.move), s.cooldown])) wears.set(id, [...(wears.get(id) ?? [plain]), w]);
}
// (and the steps that are only on /party/moves)
for (const id of animatedMoves()) if (!wears.has(id)) wears.set(id, [plain]);

/** how much further than asked each wrist went, at its worst, from a to z */
function thrown(id: string, a: number, z: number, in_: readonly Worn[], stop = Infinity, of: 1 | -1 | 0 = 0): { most: number; at: number; hand: 1 | -1; sum: number; other: number } {
  let most = 0, at = 0, sum = 0, other = 0;
  let hand: 1 | -1 = 1;
  for (const { body: b, big } of in_) {
    let last: number[] | null = null;
    for (let p = a; p <= z + 1e-9; p += STEP) {
      const d = { kind: "move", id } as const;
      b.still();
      b.apply(exaggerate(poseOf(d, p, 0), big), 0, gripsOf(d, ((p % 8) + 8) % 8));
      const now = [b.arms.R, b.arms.L].flatMap((q) => [q.wx, q.wy, q.wz, q.tx, q.ty, q.tz]);
      if (last)
        for (const k of [0, 6]) {
          const far = (i: number) => Math.hypot(now[k + i]! - last![k + i]!, now[k + i + 1]! - last![k + i + 1]!, now[k + i + 2]! - last![k + i + 2]!);
          const more = far(0) - far(3);
          const h = k ? -1 : 1;
          if (of && h !== of) {
            other = Math.max(other, more);
            continue;
          }
          if (more > 0.03) sum += more - 0.03;
          if (more > most) [most, at, hand] = [more, p - STEP / 2, h];
        }
      last = now;
      if (most > stop) return { most, at, hand, sum, other };
    }
  }
  return { most, at, hand, sum, other };
}

/** are the hands together (a clap, a fist in a palm: each on its own side, not wrists that cross) somewhere in the middle of from…to? Then they stay together. */
function heldIn(id: string) {
  const close = Array.from({ length: 64 }, (_, i) => {
    const o = poseOf({ kind: "move", id }, i / 8, 0);
    const facing = (o.pR[0] * o.pL[0] + o.pR[1] * o.pL[1] + o.pR[2] * o.pL[2]) / (Math.hypot(...o.pR) * Math.hypot(...o.pL) || 1);
    return (facing < -0.4 || o.hR[0] - o.hL[0] > 0.03) && Math.hypot(o.hR[0] - o.hL[0], o.hR[1] - o.hL[1], o.hR[2] - o.hL[2]) < 0.1;
  });
  return (from: number, to: number) => {
    for (let p = Math.ceil(from * 8) / 8; p <= to; p += 1 / 8) if (Math.sin((Math.PI * (p - from)) / (to - from)) ** 2 > 0.12 && close[((Math.round(p * 8) % 64) + 64) % 64]) return true;
    return false;
  };
}

const SPANS = [[0.5, 0.12], [0.36, 0.24], [0.3, 0.3], [0.24, 0.36], [0.12, 0.5], [0.5, 0.5]] as const;
let before = 0, after = 0, left = 0;
const t0 = Date.now();
for (const [id, in_] of wears) {
  if (only.length && !only.includes(id)) continue;
  const len = moveAnim(id)?.len ?? 8;
  const end = Math.max(8, len);
  delete all[id];
  const held = heldIn(id);
  const list: Detour[] = [];
  const first = thrown(id, 0, end, in_);
  before = Math.max(before, first.most);
  const given: { at: number; hand: 1 | -1 }[] = [];
  for (let go = 0; go < 12; go++) {
    // (the worst that isn't given up on)
    let worst = { most: 0, at: 0, hand: 1 as 1 | -1, sum: 0, other: 0 };
    for (let a = 0; a < Math.min(end, len); a += 0.5) {
      for (const h of [1, -1] as const) {
        const t = thrown(id, a, a + 0.5, in_, Infinity, h);
        if (t.most > worst.most && !given.some((g) => g.hand === h && Math.abs(g.at - t.at) < 0.3)) worst = { ...t, hand: h };
      }
    }
    if (worst.most <= CALM) break;
    const at = worst.at;
    // (this hand; the other may not get worse for it)
    const was = thrown(id, at - 0.9, at + 0.9, in_, Infinity, worst.hand);
    let best: { cost: number; d: Detour; most: number } | null = null;
    const look = (from: number, to: number, hand: 1 | -1, x: number, y: number, z: number) => {
      const far = Math.hypot(x, y, z);
      if (!far || far > most || held(from, to)) return;
      const d: Detour = [+from.toFixed(2), +to.toFixed(2), hand, x, y, z];
      all[id] = [...list, d];
      // (a count is where the pose is meant to be: as little as can be there)
      let onCount = 0;
      for (let c = Math.ceil(from); c <= to; c++) onCount += Math.sin((Math.PI * (c - from)) / (to - from)) ** 2;
      const price = (0.0012 + 0.0016 * onCount) * far;
      const stop = best ? best.cost - price : Infinity;
      if (stop <= 0) return;
      const t = thrown(id, at - 0.9, at + 0.9, in_, stop, worst.hand);
      const cost = Math.max(t.most, 0.02) + 0.12 * Math.min(t.sum, 1) + price + 2 * Math.max(0, t.other - Math.max(was.other, CALM * 0.8));
      if (!best || cost < best.cost) best = { cost, d, most: t.most };
    };
    let most = 12.1;
    const around = (r: number) => {
      const R = [-r, 0, r];
      for (const [b, a] of SPANS) for (const hand of [1, -1] as const) for (const x of R) for (const y of R) for (const z of R) look(at - b, at + a, hand, x, y, z);
    };
    around(8);
    // (round a shoulder it takes more)
    if (!best || (best as { most: number }).most > was.most * 0.75) {
      most = 18;
      around(13);
    }
    for (const r of [4, 2]) {
      const c = best as { d: Detour } | null;
      if (!c) break;
      const [f, t, h, x0, y0, z0] = c.d;
      for (const x of [-r, 0, r]) for (const y of [-r, 0, r]) for (const z of [-r, 0, r]) look(f, t, h, x0 + x, y0 + y, z0 + z);
    }
    const won = best as { cost: number; d: Detour; most: number } | null;
    if (won && won.most < was.most * 0.75) list.push(won.d);
    else given.push({ at, hand: worst.hand });
    if (list.length) all[id] = [...list];
    else delete all[id];
  }
  if (list.length) all[id] = [...list].sort((a, b) => a[0] - b[0]);
  else delete all[id];
  const last = thrown(id, 0, end, in_);
  after = Math.max(after, last.most);
  if (last.most > CALM) left++;
  if (list.length || last.most > CALM) console.log(`${id}: ${(first.most * 100).toFixed(0)} cm → ${(last.most * 100).toFixed(0)}${last.most > CALM ? ` at ${last.at.toFixed(2)}${last.hand > 0 ? "R" : "L"}` : ""}, ${list.length} way${list.length === 1 ? "" : "s"} round  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
const file = "src/client/coach/detours.ts";
const src = readFileSync(file, "utf8");
const open = "export const DETOURS: Readonly<Record<string, readonly Detour[]>> = {\n";
const a = src.indexOf(open) + open.length, z = src.indexOf("};\n", a);
const rows = Object.keys(all).sort().map((id) => `  "${id}": [${all[id]!.map((d) => `[${d.join(", ")}]`).join(", ")}],\n`).join("");
writeFileSync(file, src.slice(0, a) + rows + src.slice(z));
console.log(`the worst ${(before * 100).toFixed(0)} cm → ${(after * 100).toFixed(0)}; ${left} moves still over ${CALM * 100} cm; ${Object.keys(all).length} moves with a way round`);
