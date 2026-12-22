/*
 * 尤克牌's bench: where the numbers in src/shared/euchreBrain.ts come from, and how to try others.
 *
 *   npx tsx scripts/euchre_lab.ts stats [games]     how the computer players bid and score among themselves
 *   npx tsx scripts/euchre_lab.ts cards [deals]     rules of thumb (quickCard) against dealing the unseen cards out (thinkCard)
 *   npx tsx scripts/euchre_lab.ts fit [deals]       the sums behind naming trump, fitted anew (about ten minutes):
 *                                                   prints ROUND1, ROUND2, ALL_FIVE and SURE1, SURE2 to paste in
 *
 * Every comparison plays the same deals twice with the sides swapped, so luck cancels out.
 */
import { applyMove, collectTrick, newGame, nextHand, rankOf, sameColor, suitOf, SUITS, team, worstCard, type EMove, type EState } from "../src/shared/euchre";
import { botMove, features, mindOf, quickCard, thinkCard, withUpcard } from "../src/shared/euchreBrain";
import type { ECard, ESuit } from "../src/shared/protocol";

const seeded = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(1)}%`;

/* ------------------------------------------------------------------ stats */

function stats(games: number) {
  const n = { hands: 0, one: 0, two: 0, stuck: 0, made: 0, five: 0, alone: 0, aloneFive: 0 };
  for (let g = 0; g < games; g++) {
    const rand = seeded(g + 1);
    const st = newGame(rand, g % 4, 10);
    while (st.phase !== "end") {
      if (st.phase === "trick") {
        collectTrick(st);
        const r = st.result;
        if (!r) continue;
        const b = st.bids[st.bids.length - 1];
        n.hands++;
        if (b.act === "order") n.one++;
        else n.two++;
        if (b.act === "call" && b.seat === st.dealer) n.stuck++;
        if (!r.euchre) n.made++;
        if (r.march) n.five++;
        if (r.alone) n.alone++;
        if (r.alone && r.march) n.aloneFive++;
      } else if (st.phase === "hand") nextHand(st, rand);
      else if (!applyMove(st, st.turn, botMove(st, st.turn))) throw new Error("an illegal move");
    }
  }
  const h = n.hands;
  console.log(`${games} games to ten, ${(h / games).toFixed(1)} hands each. Named in round one ${pct(n.one, h)}, in round two ${pct(n.two, h)} (the dealer had to: ${pct(n.stuck, h)}). Made ${pct(n.made, h)}, euchred ${pct(h - n.made, h)}, all five ${pct(n.five, h)}; alone ${pct(n.alone, h)}, and it came off ${pct(n.aloneFive, n.alone)} of the time.`);
}

/* ------------------------------------------------------------------ cards */

function cards(deals: number) {
  const hand = (seed: number, thinkers: 0 | 1) => {
    const st = newGame(seeded(seed), seed % 4, 99);
    const rand = seeded(seed * 7 + 1);
    while (st.phase !== "hand" && st.phase !== "end") {
      if (st.phase === "trick") collectTrick(st);
      else if (st.phase === "play") applyMove(st, st.turn, { t: "play", card: team(st.turn) === thinkers ? thinkCard(mindOf(st, st.turn), 24, rand) : quickCard(mindOf(st, st.turn)) });
      else applyMove(st, st.turn, botMove(st, st.turn));
    }
    return st.result!.team === thinkers ? st.result!.points : -st.result!.points;
  };
  let sum = 0;
  let sq = 0;
  for (let i = 1; i <= deals; i++) {
    const d = (hand(i, 0) + hand(i, 1)) / 2;
    sum += d;
    sq += d * d;
  }
  const mean = sum / deals;
  console.log(`dealing it out 24 times against rules of thumb: ${mean.toFixed(3)} points a hand (± ${(1.96 * Math.sqrt((sq / deals - mean * mean) / deals)).toFixed(3)}), ${deals} deals both ways`);
}

/* ------------------------------------------------------------------ fit */

type Model = { one: number[]; two: number[]; five: number[]; sure1: number[]; sure2: number[]; alone: number };
const dot = (w: number[], f: number[]) => f.reduce((a, x, i) => a + x * w[i], 0);
const squash = (x: number) => 1 / (1 + Math.exp(-x));
const copy = (st: EState): EState => JSON.parse(JSON.stringify(st)) as EState;

function inOne(hand: ECard[], up: ECard, at: number) {
  const trump = suitOf(up);
  const kind = rankOf(up) === "J" ? 0 : rankOf(up) === "A" || rankOf(up) === "K" ? 1 : 2;
  const side = [0, 0, 0, 0, 0, 0];
  if (at) side[(at === 2 ? 0 : 3) + kind] = 1;
  return [...features(at === 0 ? withUpcard(hand, up, trump) : hand, trump, at === 1), ...side, ...[0, 1, 2, 3].map((k) => (k === at ? 1 : 0))];
}
function inTwo(hand: ECard[], up: ECard, suit: ESuit, at: number) {
  const seat = new Array<number>(8).fill(0);
  seat[at * 2 + (suit === sameColor(suitOf(up)) ? 1 : 0)] = 1;
  return [...features(hand, suit, at === 1), ...seat];
}

function bid(st: EState, m: Model): EMove {
  const seat = st.turn;
  const at = (seat - st.dealer + 4) % 4;
  const up = st.upcard!;
  const alone = (f: number[]) => squash(dot(m.five, [...f.slice(0, 13), 1])) >= m.alone;
  if (st.phase === "bid1") {
    const f = inOne(st.hands[seat], up, at);
    return squash(dot(m.one, f)) < m.sure1[at] ? { t: "pass" } : { t: "order", alone: alone(f) };
  }
  const best = SUITS.filter((s) => s !== suitOf(up))
    .map((suit) => ({ suit, f: inTwo(st.hands[seat], up, suit, at) }))
    .sort((a, b) => dot(m.two, b.f) - dot(m.two, a.f))[0];
  return at && squash(dot(m.two, best.f)) < m.sure2[at] ? { t: "pass" } : { t: "call", suit: best.suit, alone: alone(best.f) };
}

/** Plays a hand out, each side bidding by its own model; points for the first. */
function playOut(st: EState, sides: [Model, Model]) {
  while (st.phase !== "hand" && st.phase !== "end") {
    if (st.phase === "trick") collectTrick(st);
    else if (st.phase === "play") applyMove(st, st.turn, { t: "play", card: quickCard(mindOf(st, st.turn)) });
    else if (st.phase === "discard") applyMove(st, st.turn, { t: "discard", card: worstCard(st.hands[st.turn], st.trump!) });
    else applyMove(st, st.turn, bid(st, sides[team(st.turn)]));
  }
  return st.result!.team === 0 ? st.result!.points : -st.result!.points;
}

/** How likely each row of `X` is to come out as `y` says: weights for its columns (Newton's method, a little shrinkage). */
function logistic(X: number[][], y: number[]) {
  const n = X[0].length;
  let w = new Array<number>(n).fill(0);
  for (let turn = 0; turn < 12; turn++) {
    const A = Array.from({ length: n }, () => new Float64Array(n + 1));
    X.forEach((x, k) => {
      const p = squash(dot(w, x));
      for (let i = 0; i < n; i++) {
        if (!x[i]) continue;
        for (let j = 0; j < n; j++) A[i][j] += p * (1 - p) * x[i] * x[j];
        A[i][n] += (y[k] - p) * x[i];
      }
    });
    for (let i = 0; i < n; i++) {
      A[i][i] += 2;
      A[i][n] -= 2 * w[i];
    }
    for (let i = 0; i < n; i++) for (let r = 0; r < n; r++) if (r !== i) {
      const k = A[r][i] / A[i][i];
      for (let c = i; c <= n; c++) A[r][c] -= k * A[i][c];
    }
    const step = A.map((row, i) => row[n] / row[i]);
    w = w.map((x, i) => x + step[i]);
    if (Math.max(...step.map(Math.abs)) < 1e-4) break;
  }
  return w;
}

/** Every bidding position met on the way, with what naming trump there led to. */
function gather(m: Model, deals: number, seed: number) {
  const one: [number[], number][] = [];
  const two: [number[], number][] = [];
  const five: [number[], number][] = [];
  for (let d = 0; d < deals; d++) {
    const st = newGame(seeded(seed + d), d % 4, 999);
    for (let guard = 0; guard < 12 && (st.phase === "bid1" || st.phase === "bid2"); guard++) {
      const seat = st.turn;
      const at = (seat - st.dealer + 4) % 4;
      const up = st.upcard!;
      const tryIt = (f: number[], into: [number[], number][], mv: EMove) => {
        const a = copy(st);
        applyMove(a, seat, mv);
        playOut(a, [m, m]);
        into.push([f, a.result!.euchre ? 0 : 1]);
        if (a.result!.euchre) return;
        const b = copy(st);
        applyMove(b, seat, { ...mv, alone: true } as EMove);
        playOut(b, [m, m]);
        five.push([[...f.slice(0, 13), 1], b.result!.march ? 1 : 0]);
      };
      if (st.phase === "bid1") tryIt(inOne(st.hands[seat], up, at), one, { t: "order" });
      else for (const suit of SUITS) if (suit !== suitOf(up)) tryIt(inTwo(st.hands[seat], up, suit, at), two, { t: "call", suit });
      applyMove(st, seat, bid(st, m));
    }
  }
  return { one, two, five };
}

function fit(deals: number) {
  const list = (a: number[]) => `[${a.map((x) => Math.round(x * 100) / 100).join(", ")}]`;
  // (a first guess to bid by: a bower is worth one and a half, an ace one, and so on)
  let m: Model = { one: [1.6, 1.3, 1, 0.8, 0.7, 0.5, 0.45, 0.45, 0.15, 0.2, 0, 0, 0, 0.4, 0.3, 0.2, -0.5, -0.3, -0.2, -3, -3, -3, -3], two: [1.6, 1.3, 1, 0.8, 0.7, 0.5, 0.45, 0.45, 0.15, 0.2, 0, 0, 0, -3, -3, -3, -3, -3, -3, -3, -3], five: [...new Array<number>(13).fill(0), -9], sure1: [0.7, 0.72, 0.7, 0.72], sure2: [0, 0.66, 0.66, 0.66], alone: 0.4 };
  const against = (a: Model, b: Model, seed: number) => {
    let sum = 0;
    for (let i = 0; i < deals / 2; i++) sum += playOut(newGame(seeded(seed + i), i % 4, 999), [a, b]) - playOut(newGame(seeded(seed + i), i % 4, 999), [b, a]);
    return sum / deals;
  };
  for (let round = 1; round <= 3; round++) {
    const seen = gather(m, deals, round * 1e6);
    const by = (rows: [number[], number][]) => logistic(rows.map((r) => r[0]), rows.map((r) => r[1]));
    m = { ...m, one: by(seen.one), two: by(seen.two), five: by(seen.five) };
    // how sure to be, one seat at a time: whatever wins more against the way it bids now
    for (const [key, at] of [["sure1", 0], ["sure1", 1], ["sure1", 2], ["sure1", 3], ["sure2", 1], ["sure2", 2], ["sure2", 3]] as const) {
      let best = { m, gain: 0.0008 };
      for (const d of [-0.12, -0.06, -0.03, 0.03, 0.06, 0.12]) {
        const next = { ...m, [key]: m[key].map((x, i) => (i === at ? x + d : x)) };
        const gain = against(next, m, 5e7 + round * 1e6);
        if (gain > best.gain) best = { m: next, gain };
      }
      m = best.m;
    }
    console.log(`round ${round}: ${seen.one.length + seen.two.length} positions; SURE1 ${list(m.sure1)}, SURE2 ${list(m.sure2)}`);
  }
  console.log(`const ROUND1 = ${list(m.one)};\nconst ROUND2 = ${list(m.two)};\nconst ALL_FIVE = ${list(m.five)};\nconst SURE1 = ${list(m.sure1)};\nconst SURE2 = ${list(m.sure2)};`);
}

const [what, n] = [process.argv[2] ?? "stats", Number(process.argv[3] ?? 0)];
if (what === "stats") stats(n || 2000);
else if (what === "cards") cards(n || 1500);
else if (what === "fit") fit(n || 40000);
else console.log("stats [games] | cards [deals] | fit [deals]");
