/* 趁热打铁 · Strike While Hot: the rules (the same table on every phone, nothing lost, every way to play comes to an
   end), sixteen phones on every kind of network, in virtual time with the real code, a table of them (who stands
   where, whose phone hands the hands round, how it ended), and the pace of quick and slow phones.
   Run with `npx tsx tests/strike.test.ts`; with `npx tsx tests/strike.test.ts net 40` the figures of each network. */
import { newMind, think } from "../src/party/strike/bots";
import { HubSide, Rewind, Seat, type Shown } from "../src/party/strike/net";
import { Pace } from "../src/party/strike/pace";
import * as S from "../src/party/strike/sim";
import { spout } from "../src/party/strike/stage";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import { ONLINE_GAMES, type Action, type PenaltyEvent, type StrikeView } from "../src/shared/protocol";
import { SIDES } from "../src/shared/strike/rules";
import { GAME, isWire, openWire, sealWire, signWire, TALK, WIRE_VERSION } from "../src/shared/strike/wire";

let failures = 0;
function ok(cond: unknown, msg: string) {
  if (!cond) {
    failures++;
    console.log("  FAIL:", msg);
  }
}
const NAMES = ["duel", "mill", "lanterns", "Nian", "five stones"];

/* ---------------- the rules ---------------- */

/** Hands nobody thinks about, the same everywhere (the house's own use the phone's sines). */
function scripted(seed: number, n: number, mode: number, ticks: number) {
  const g = S.newGame({ seed, n, mode, lead: 0.4, level: seed % 3, sky: n > 1 && mode < 3 });
  const r = S.rng(seed + 9);
  const hands = new Array<number>(2 * n).fill(S.REST);
  for (let t = 0; t < ticks; t++) {
    for (let i = 0; i < 2 * n; i++) if (r() < 0.08) hands[i] = S.hand((r() - 0.5) * 1.6, r() < 0.7);
    S.tick(g, hands);
    g.events.length = 0;
  }
  return S.mark(S.save(g, new Float64Array(S.width(g))));
}

/** A whole match, the house at every spout. */
function match(seed: number, n: number, mode: number, a: number, b = a, most = 400) {
  const g = S.newGame({ seed, n, mode, sky: n > 1 && mode < 3 });
  const minds = g.men.map((_, i) => newMind(seed * 31 + i));
  const hands = new Array<number>(2 * n).fill(S.REST);
  let out = 0;
  let lost = 0;
  let stuck = 0;
  while (g.over < 0 && g.k < most * 60) {
    for (let i = 0; i < 2 * n; i++) hands[i] = think(g, i, minds[i], i < n ? a : b, S.TICK);
    S.tick(g, hands);
    g.events.length = 0;
    for (const o of g.beads) {
      if (o.on !== S.LANE) continue;
      out = Math.max(out, Number.isFinite(o.x + o.z + o.vx + o.vz) ? Math.abs(o.x) - S.W : 99);
      if (o.free > 32) stuck++;
    }
    for (const o of g.pucks) if (o.out < 0) out = Math.max(out, Number.isFinite(o.x + o.z + o.a) ? Math.abs(o.x) - S.W : 99);
    if (g.k % 60 === 0 && g.men.reduce((s, m) => s + m.load.length, 0) !== g.beads.filter((q) => q.on === S.LOAD).length) lost++;
  }
  return { g, seconds: g.k / 60, out, lost, stuck };
}

const netOnly = process.argv[2] === "net";
if (!netOnly) {
  console.log("Strike While Hot: the rules");
  // one table, to the last bit, for good: a phone with an older page and one with a newer must not disagree about what
  // happened. If a rule is changed on purpose, put in what this prints, and count WIRE_VERSION up (shared/strike/wire.ts).
  const KNOWN = [1675607171, 3842069508, 1168463162, 2278455789, 1899704607, 3548600661, 984491112, 979803257, 1309656837, 689691105];
  const marks = [0, 1, 2, 3, 4].flatMap((mode) => [1, 8].map((n) => scripted(7 + mode, n, mode, 1800)));
  ok(marks.join() === KNOWN.join(), `the same table as ever: ${marks.join(", ")}`);
  ok(
    scripted(7, 8, 0, 1800) === scripted(7, 8, 0, 1800) && scripted(7, 8, 0, 1800) !== scripted(8, 8, 0, 1800),
    "the same hands, the same table; other dice, another one",
  );
  for (const x of [-20, -3.2, -1.6, -0.4, 0, 0.7, 1.6, 3.1, 9, 200])
    ok(Math.abs(S.sin(x) - Math.sin(x)) < 1e-9 && Math.abs(S.cos(x) - Math.cos(x)) < 1e-9, `sin and cos of ${x}`);
  {
    // lanterns: one bead lights one and has nothing left; a cold one lights none; a minute isn't decided by its last five seconds
    const g = S.newGame({ seed: 6, n: 1, mode: S.LAMP });
    const minds = g.men.map((_, i) => newMind(50 + i));
    const lit = new Map<number, number>();
    let twice = 0;
    let cold = 0;
    let all = 0;
    let end = 0;
    while (g.over < 0 && g.k < 6000) {
      S.tick(
        g,
        g.men.map((_, i) => think(g, i, minds[i], 0.3, S.TICK)),
      );
      for (const e of g.events.splice(0)) {
        if (e.k === "shot") lit.delete(e.b!);
        if (e.k !== "lamp" || !e.took) continue;
        all++;
        if (g.left < 5) end++;
        if (e.T! <= 0.12) cold++;
        if (lit.has(e.b!)) twice++;
        lit.set(e.b!, 1);
      }
    }
    ok(all > 30 && !twice && !cold && end < all * 0.25, `one bead lights one lantern, a cold one none (${all} lit, ${end} of them in the last five seconds, ${twice} twice, ${cold} cold)`);
  }
  {
    // held down for good: it runs dry, waits a moment, scoops by itself and fires on; let go, and it scoops sooner
    const until = (what: string, held: (t: number, empty: number) => boolean) => {
      const g = S.newGame({ seed: 11, n: 1, mode: S.DUEL });
      let empty = -1;
      for (let t = 0; t < 1800; t++) {
        S.tick(g, [S.hand(0.35, held(t, empty)), S.hand(-0.2, t % 90 < 60)]);
        for (const e of g.events.splice(0)) if (e.k === what && e.m === 0 && empty >= 0) return g.t - empty;
        if (empty < 0 && t > 120 && !g.men[0].load.length && g.beads.some((b) => b.on === S.FIRE && b.to === 0)) empty = g.t; // (the table's own time: a goal slows it)
      }
      return 99;
    };
    const kept = until("loaded", () => true);
    const quick = until("loaded", (_, empty) => empty < 0);
    ok(kept < 1.2 && quick < kept - 0.1, `an empty spout loads itself, sooner if the finger lets go (${kept.toFixed(2)} s, ${quick.toFixed(2)} s)`);
    ok(until("shot", () => true) < 1.4, "and fires on");
  }
  {
    // the spout as it is drawn, and the bead that leaves it: the same way, and out of its mouth (gold's was drawn mirrored
    // until Steve saw it, 2026-12-31)
    let worst = 0;
    let off = 0;
    let shots = 0;
    for (const n of [1, 4, 8])
      for (const want of [-S.TURN, -0.6, -0.2, 0, 0.3, 0.75, S.TURN]) {
        const g = S.newGame({ seed: 3, n, mode: S.DUEL });
        const seen = new Set<number>();
        for (let t = 0; t < 400 && seen.size < g.men.length; t++) {
          S.tick(
            g,
            g.men.map(() => S.hand(want, t > 60)),
          ); // (once they have turned there)
          for (const e of g.events.splice(0)) {
            if (e.k !== "shot" || seen.has(e.m!)) continue;
            seen.add(e.m!);
            shots++;
            const M = spout(g.men[e.m!], g.size.k);
            const big = Math.hypot(M[8], M[10]);
            const way = [M[8] / big, M[10] / big];
            worst = Math.max(worst, Math.hypot(way[0] - e.dx!, way[1] - e.dz!));
            const from = [e.x! - M[12], e.z! - M[14]];
            off = Math.max(off, Math.abs(from[0] * way[1] - from[1] * way[0]), from[0] * way[0] + from[1] * way[1] < 0.3 ? 9 : 0);
          }
        }
      }
    ok(shots === 7 * 26 && worst < 0.02 && off < 0.05, `every spout points where its beads go (${shots} shots, ${worst.toFixed(3)}, ${off.toFixed(3)})`);
    // a finger put down on the other side: nothing leaves before the spout has turned to it, and that is soon
    const g = S.newGame({ seed: 4, n: 1, mode: S.DUEL });
    for (let t = 0; t < 300; t++) S.tick(g, [S.hand(-0.8, false), S.REST]);
    g.events.length = 0;
    let first = -1;
    let stray = 0;
    for (let t = 0; t < 40; t++) {
      S.tick(g, [S.hand(0.8, true), S.REST]);
      for (const e of g.events.splice(0))
        if (e.k === "shot" && e.m === 0) {
          if (first < 0) first = t;
          stray = Math.max(stray, Math.abs(Math.asin(e.dx!) - 0.8));
        }
    }
    ok(first >= 0 && first < 13 && stray < 0.23, `and none leaves before it has turned to the finger (${first} ticks, ${stray.toFixed(2)} off at most)`);
  }
  {
    const g = S.newGame({ seed: 5, n: 8, mode: S.DUEL, sky: true });
    const r = S.rng(3);
    const w = S.width(g);
    for (let t = 0; t < 900; t++)
      S.tick(
        g,
        g.men.map(() => S.hand((r() - 0.5) * 1.6, r() < 0.6)),
      );
    const row = S.save(g, new Float64Array(w));
    const other = S.newGame({ seed: 99, n: 8, mode: S.DUEL, sky: true });
    S.load(other, row);
    const hands = g.men.map(() => S.hand(0.2, true));
    for (let t = 0; t < 600; t++) {
      S.tick(g, hands);
      S.tick(other, hands);
    }
    ok(row.length === w && row.every((v) => Number.isFinite(v)), "the table is one row of numbers");
    ok(S.mark(S.save(g, new Float64Array(w))) === S.mark(S.save(other, new Float64Array(w))), "a table handed over goes on the same");
  }
  for (const mode of [0, 1, 2, 3, 4])
    for (const n of [1, 2, 4, 8]) {
      const all = [1, 2, 3].map((seed) => match(100 + seed, n, mode, 0.35));
      const t = all.map((m) => m.seconds);
      ok(
        all.every((m) => m.g.over >= 0),
        `${NAMES[mode]} ${n} a side comes to an end (${t.map((x) => x.toFixed(0)).join(", ")} s)`,
      );
      ok(
        all.every((m) => m.out < 0.9),
        `${NAMES[mode]} ${n} a side: nothing leaves the lane sideways (${Math.max(...all.map((m) => m.out)).toFixed(2)})`,
      );
      ok(
        all.every((m) => !m.lost && !m.stuck),
        `${NAMES[mode]} ${n} a side: no bead lost, none left lying`,
      );
      ok(Math.max(...t) < 330 && Math.min(...t) > 12, `${NAMES[mode]} ${n} a side: neither over at once nor endless (${t.map((x) => x.toFixed(0)).join(", ")} s)`);
    }
  // nobody has the better side, and the better hand wins
  let gold = 0;
  let better = 0;
  for (let i = 0; i < 40; i++) {
    if (match(500 + i, 1, S.DUEL, 0.5).g.over === 0) gold++;
    if (match(700 + i, 1, S.DUEL, i & 1 ? 0.8 : 0.3, i & 1 ? 0.3 : 0.8).g.over === (i & 1 ? 0 : 1)) better++;
  }
  ok(gold >= 11 && gold <= 29, `both ends are the same (gold wins ${gold} of 40)`);
  ok(better >= 28, `the better hand wins (${better} of 40)`);
}

/* ---------------- sixteen phones ---------------- */

/** One way, phone to phone: milliseconds, plus up to this much at random, how often a message is lost, a rare hiccup of this long. */
const KINDS: Record<string, [number, number, number, number]> = {
  "same Wi-Fi": [3, 12, 0.005, 60],
  "different homes": [18, 22, 0.01, 90],
  "phones on 5G": [35, 50, 0.02, 180],
  "a bad line": [90, 110, 0.05, 350],
};
/** Through the rooms server: nothing is lost, and it comes in order, but it takes longer. */
const SERVER: [number, number] = [55, 50];

type Night = {
  kind?: string;
  n?: number;
  mode?: number;
  seconds?: number;
  seed?: number;
  /** one phone on another kind of line; one that hears and says nothing for a while; those who can't be linked directly */
  odd?: { who: number; kind: string };
  away?: { who: number; from: number; to: number };
  through?: number[];
  /** the hub's phone goes for good at this moment, and the next one takes over so many ms later */
  gone?: { at: number; after: number };
  /** a phone that opens the page only now; one whose table is spoiled at this moment */
  late?: { who: number; at: number };
  spoil?: { who: number; at: number };
  /** a phone too slow to play again every frame, and one that manages fewer pictures (ms between two) */
  slow?: number;
  few?: { who: number; ms: number };
  sky?: boolean;
};
type Device = {
  i: number;
  r: Rewind;
  seat: Seat | null;
  hub: HubSide | null;
  mind: ReturnType<typeof newMind>;
  next: number;
  hand: number;
  fired: Map<string, number>;
  sure: string[];
  odd: boolean;
};

function evening({ kind = "same Wi-Fi", n = 8, mode = 0, seconds = 40, seed = 1, odd, away, through = [], gone, late, spoil, slow, few, sky = false }: Night = {}) {
  const N = 2 * n;
  const rand = S.rng(seed * 77 + 5);
  const wire: { at: number; to: number; from: number; bytes: ArrayBuffer; direct: boolean }[] = [];
  let t = 0;
  let hubIs = 0;
  let dead = -1;
  const now = () => t;
  const make = () => new Rewind(S.newGame({ seed, n, mode, lead: 0.5, sky }));
  const out = (who: number) => who === dead || (!!away && who === away.who && t > away.from && t < away.to) || (!!late && who === late.who && t < late.at);
  const server = new Map<string, number>();
  let messages = 0;
  const post = (to: number, from: number, bytes: ArrayBuffer, direct: boolean) => {
    if (out(from)) return;
    if (direct) {
      const [a, b, loss, hic] = KINDS[odd && (odd.who === from || odd.who === to) ? odd.kind : kind];
      if (rand() < loss) return;
      wire.push({ at: t + a + rand() * rand() * b + (rand() < 0.002 ? hic : 0), to, from, bytes, direct });
    } else {
      const key = `${from}>${to}`;
      const at = Math.max(server.get(key) ?? 0, t + SERVER[0] + rand() * SERVER[1]);
      server.set(key, at);
      wire.push({ at, to, from, bytes, direct });
    }
  };
  const straight = (i: number) => !through.includes(i);
  const crown = (d: Device, at: number) => {
    d.seat = null;
    d.hub = new HubSide({
      r: d.r,
      now,
      at,
      send: (line, b) => post(line, d.i, b, true),
      relay: (lines, b) => {
        messages++;
        for (const line of lines) post(line, d.i, b, false);
      },
    });
    d.hub.seat(devices.filter((x) => x !== d && x.i !== dead).map((x) => ({ line: x.i, hands: [x.i] })));
  };
  const follow = (d: Device, r: Rewind, at?: number) => {
    d.r = r;
    d.hub = null;
    d.seat = new Seat({
      r,
      mine: [d.i],
      line: d.i,
      now,
      at,
      send: (b) => {
        if (!straight(d.i)) messages++;
        post(hubIs, d.i, b, straight(d.i));
      },
    });
    if (!straight(d.i)) d.seat.every = 4;
  };
  const devices: Device[] = Array.from({ length: N }, (_, i) => ({
    i,
    r: make(),
    seat: null,
    hub: null,
    mind: newMind(i + 3),
    next: rand() * 16,
    hand: S.REST,
    fired: new Map(),
    sure: [],
    odd: false,
  }));
  crown(devices[0], 0);
  for (const d of devices.slice(1)) follow(d, d.r, 0);

  const seen: number[] = [];
  const jumps: number[] = [];
  const again: number[] = [];
  const cpu: number[] = [];
  const first = new Map<string, number>();
  let own = 0;
  let ownLate = 0;
  let undone = 0;
  let stood = 0;
  let worst = 0;
  let moved = false;
  let spoilt = false;
  for (t = 0; t < seconds * 1000; t += 0.5) {
    if (gone && t >= gone.at && dead < 0) dead = 0;
    if (gone && !moved && t >= gone.at + gone.after) {
      // the server has named another: it goes on from what it knows, and everyone gets the table from it
      moved = true;
      hubIs = 1;
      const d = devices[1];
      crown(d, d.seat!.clock());
      for (const x of devices.slice(2)) follow(x, x.r, x.seat!.clock());
      d.hub!.whole();
    }
    for (let j = wire.length - 1; j >= 0; j--)
      if (wire[j].at <= t) {
        const w = wire[j];
        wire[j] = wire[wire.length - 1];
        wire.pop();
        const d = devices[w.to];
        if (out(w.to)) continue;
        if (d.hub) d.hub.hear(w.from, w.bytes, w.direct);
        else if (w.from === hubIs) d.seat!.hear(w.bytes);
      }
    for (const d of devices) {
      if (t < d.next) continue;
      d.next += few?.who === d.i ? few.ms * (0.5 + rand()) : 1000 / 60;
      if (out(d.i)) continue;
      const { r } = d;
      if (spoil?.who === d.i && t >= spoil.at && !spoilt) {
        const row = r.row().slice();
        row[31 + 15 * r.g.beads.length] += 0.5; // (the first puck, half a step to the side)
        r.at(r.final, row);
        spoilt = true;
      }
      if (r.g.over < 0) d.hand = think(r.g, d.i, d.mind, 0.45, S.TICK);
      const k0 = r.g.k;
      const s0 = r.g.score[0] + r.g.score[1];
      if (slow === d.i) {
        d.odd = !d.odd;
        (d.seat ?? d.hub)!.again = d.odd;
      }
      const a = performance.now();
      const shown: Shown = d.hub
        ? d.hub.frame((i) => (i === d.i ? d.hand : r.g.over < 0 ? think(r.g, i, devices[i].mind, 0.45, S.TICK) : S.REST))
        : d.seat!.frame([d.hand]);
      cpu.push(performance.now() - a);
      for (const e of shown.now)
        if (e.k === "shot") {
          const key = `${e.m}|${e.t}`;
          if (e.m === d.i) {
            own++;
            if (e.late! > 0) ownLate++;
            first.set(key, t);
          } else d.fired.set(key, t);
        }
      for (const e of shown.sure) d.sure.push(`${e.t}:${e.k}:${e.s ?? e.p}`);
      if (r.g.score[0] + r.g.score[1] < s0) undone++;
      if (r.g.k === k0) stood++;
      if (t > 3000) {
        jumps.push(r.jump);
        again.push(r.again);
      }
      worst = Math.max(worst, r.again);
    }
  }
  for (const d of devices) for (const [key, at] of d.fired) if (first.has(key)) seen.push(at - first.get(key)!);
  const left = devices.filter((d) => d.i !== dead);
  const k = Math.min(...left.map((d) => d.r.final));
  const marks = left.map((d) => d.r.mark(k));
  const q = (a: number[], f: number) => {
    const b = a.slice().sort((x, y) => x - y);
    return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * f))] : 0;
  };
  // (whoever came late or was away has missed some: what each heard must be among what the hub's phone heard, in order)
  const said = left.map((d) => d.sure.filter((x) => +x.split(":")[0] <= k));
  const main = said[hubIs === 0 ? 0 : left.findIndex((d) => d.i === hubIs)];
  return {
    kind,
    n,
    mode,
    seconds,
    final: k,
    behind: Math.max(...left.map((d) => d.r.g.k)) - k,
    together: marks.every((m) => m >= 0 && m === marks[0]),
    same: said.every((x) => x.every((e) => main.includes(e))),
    all: said.filter((x) => x.length === main.length).length,
    goals: main.length,
    own,
    ownLate,
    mid: q(seen, 0.5),
    late95: q(seen, 0.95),
    late99: q(seen, 0.99),
    jumpy: jumps.filter((j) => j > 0.1).length / Math.max(1, jumps.length),
    again50: q(again, 0.5),
    again95: q(again, 0.95),
    worst,
    cpu50: q(cpu, 0.5),
    cpu99: q(cpu, 0.99),
    undone,
    stood: stood / Math.max(1, cpu.length),
    healed: left.reduce((s, d) => s + (d.seat?.healed ?? 0), 0),
    server: messages / seconds,
    up: (devices[hubIs].hub?.bytes ?? 0) / seconds / 1024,
  };
}
const show = (r: ReturnType<typeof evening>, name = r.kind) =>
  console.log(
    `${name}, ${r.n} a side, ${NAMES[r.mode]}: one table ${r.together} (${r.behind} ticks open), the same news ${r.same} (${r.goals}) | own shots ${r.own}, late ${r.ownLate} | others' shots after ${r.mid.toFixed(0)} ms (95% ${r.late95.toFixed(0)}, 99% ${r.late99.toFixed(0)}) | pucks put right ${(r.jumpy * 100).toFixed(2)}% of frames | again ${r.again50} ticks (95% ${r.again95}, most ${r.worst}), ${r.cpu50.toFixed(2)} ms (99% ${r.cpu99.toFixed(2)}) | taken back ${r.undone}, stood ${(r.stood * 100).toFixed(2)}%, healed ${r.healed} | hub ${r.up.toFixed(0)} KB/s, server ${r.server.toFixed(0)} messages/s`,
  );

if (netOnly) {
  const seconds = Number(process.argv[3]) || 40;
  for (const kind of Object.keys(KINDS)) show(evening({ kind, seconds }));
  show(evening({ odd: { who: 7, kind: "a bad line" }, seconds }), "same Wi-Fi, one phone on a bad line");
  show(evening({ away: { who: 5, from: 8000, to: 14000 }, seconds }), "same Wi-Fi, one phone gone for 6 s");
  show(evening({ through: [3, 9], seconds }), "same Wi-Fi, two through the server");
  show(evening({ through: Array.from({ length: 15 }, (_, i) => i + 1), seconds }), "everybody through the server");
  show(evening({ gone: { at: 9000, after: 700 }, seconds }), "same Wi-Fi, the hub goes");
  show(evening({ kind: "phones on 5G", slow: 4, seconds }), "phones on 5G, one that plays again every other frame");
  for (const mode of [0, 1, 2, 3, 4]) for (const n of [2, 8]) show(evening({ kind: "phones on 5G", seconds: 30, mode, n, sky: mode < 3, seed: 7 }));
} else {
  console.log("Strike While Hot: sixteen phones");
  const good = (r: ReturnType<typeof evening>, name: string) => {
    ok(r.together, `${name}: every phone has the same table`);
    ok(r.same, `${name}: every phone hears the same news`);
    ok(r.behind < 90, `${name}: nobody waits (${r.behind} ticks open)`);
  };
  // (as many as fit the time: eight a side where that is the point, three elsewhere)
  const wifi = evening({ seconds: 9, seed: 7 });
  good(wifi, "the same Wi-Fi");
  // (a bead that comes home to one's own fire a moment sooner than supposed can make one)
  ok(wifi.ownLate < wifi.own * 0.02, `one's own shots leave at once (late ${wifi.ownLate} of ${wifi.own})`);
  ok(wifi.late95 < 60, `the others' shots within 60 ms (95%: ${wifi.late95.toFixed(0)})`);
  const g5 = evening({ kind: "phones on 5G", mode: S.NIAN, seconds: 13, seed: 3 });
  good(g5, "phones on 5G");
  ok(g5.late95 < 170, `the others' shots within 170 ms on 5G (95%: ${g5.late95.toFixed(0)})`);
  ok(g5.goals > 0 && g5.all === 16, `news to all sixteen (${g5.goals} to ${g5.all})`);
  ok(g5.up < 260, `the hub's phone sends little (${g5.up.toFixed(0)} KB/s)`);
  good(evening({ gone: { at: 5000, after: 700 }, seconds: 10 }), "the hub goes, another takes over");
  const n = 3;
  good(evening({ n, kind: "a bad line", seconds: 15, seed: 4 }), "a bad line");
  good(evening({ n, odd: { who: 5, kind: "a bad line" }, seconds: 10 }), "one phone on a bad line");
  const back = evening({ n, away: { who: 5, from: 4000, to: 10000 }, seconds: 15 });
  good(back, "one phone gone for 6 s");
  ok(back.healed >= 1, "it was sent the whole table");
  const two = evening({ n, through: [3, 4], seconds: 10 });
  good(two, "two through the server");
  ok(two.server < 50, `which costs the server little (${two.server.toFixed(0)} messages/s)`);
  good(evening({ n, through: [1, 2, 3, 4, 5], seconds: 10 }), "everybody through the server");
  good(evening({ n, late: { who: 4, at: 5000 }, seconds: 10 }), "someone comes in the middle");
  const ill = evening({ n, spoil: { who: 4, at: 4000 }, seconds: 10 });
  good(ill, "a phone whose table went wrong");
  ok(ill.healed >= 1, "it found out by itself");
  good(evening({ n, slow: 4, seconds: 10 }), "a phone that plays again every other frame");
  // (what the hub has said once it never takes back: a hand that comes after it was filled in is too late)
  for (const seed of [1, 2, 3]) {
    const weak = evening({ n, kind: "a bad line", slow: 0, few: { who: 0, ms: 45 }, seconds: 10, seed });
    good(weak, "a hub that can hardly keep up, on a bad line");
    ok(weak.healed === 0, `and nobody's table goes wrong for it (put right ${weak.healed} times)`);
  }
  for (const mode of [1, 2, 3, 4]) good(evening({ kind: "phones on 5G", mode, n, sky: mode < 3, seconds: 10, seed: 7 }), NAMES[mode]);
}

/* ---------------- at a table: who stands where, whose phone is the hub, how it ended (shared/engine/games/strike.ts) ---------------- */
if (!process.argv[2] || process.argv[2] === "table") {
  const dice = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const table = (people: number, front = true) => {
    let clock = 1_000_000;
    const eng = new RoomEngine(freshRoom("ABCD", clock), { now: () => clock, rand: dice(5) });
    const penalties: { pids: string[]; say: string }[] = [];
    const flush = () => {
      for (const e of eng.flush().events) if (e.k === "penalty") penalties.push({ pids: (e as PenaltyEvent).who, say: (e as PenaltyEvent).note?.en ?? "" });
    };
    const said = [eng.hello("p0", "P0", true)];
    if (front) eng.act("p0", { a: "spin", scope: "lobby", index: ONLINE_GAMES.indexOf("strike"), delta: 0, duration: 0.2 });
    for (let i = 1; i < people; i++) said.push(eng.hello(`p${i}`, `P${i}`, false));
    const act = (pid: string, a: Action) => (eng.act(pid, a), flush());
    const g = (pid: string, x: string, more: object = {}) => act(pid, { a: "g", g: { x, ...more } } as Action);
    const wait = (ms: number) => {
      const to = clock + ms;
      while (clock < to) {
        clock = Math.min(to, clock + 100);
        eng.due();
      }
      flush();
    };
    const view = (pid = "p0") => eng.view(pid).game as StrikeView;
    act("p0", { a: "start", game: "strike" });
    return { eng, act, g, wait, view, penalties, said, online: (pid: string, on: boolean) => (eng.setOnline(pid, on), flush()) };
  };
  const deeds = (n: number) => Array.from({ length: 2 * n }, (_, i) => [30 + i, 10, 8, i === 0 ? 3 : 0, 1, 0]);

  {
    const t = table(1);
    ok(t.view().phase === "ready" && t.view().n === 1 && t.view().hub === "p0" && t.view().term === 1, "one person: the host's phone is the hub");
    t.g("p0", "go");
    ok(t.view().match?.men.filter(Boolean).join() === "p0" && t.view().match?.men.length === 2, "the house stands at the other end");
  }
  {
    const t = table(16);
    const v = t.view();
    ok(v.n === 8 && SIDES.every((s) => Object.values(v.sides).filter((x) => x === s).length === 8), "eight and eight");
    ok(new Set(v.lines).size === 16, "a line for each");
    t.g("p0", "go");
    ok(t.view().match!.men.every(Boolean) && new Set(t.view().match!.men).size === 16, "somebody at every spout");
    ok(t.view("p3").match!.seed === t.view().match!.seed && t.view("p3").line === 3, "the same table for all, each with their own line");
  }
  {
    // a full table: sixteen at the spouts, and four who look on, in turn
    const t = table(20);
    const everyone = Array.from({ length: 20 }, (_, i) => `p${i}`);
    const out = () => everyone.filter((p) => !t.view().sides[p]);
    const even = () => t.view().n === 8 && SIDES.every((s) => Object.values(t.view().sides).filter((x) => x === s).length === 8);
    ok(even() && out().join() === "p16,p17,p18,p19", `twenty people: eight and eight, the last to come look on first (${out()})`);
    t.g("p0", "mix");
    ok(even() && out().join() === "p16,p17,p18,p19", "mixed again: the same ones look on");
    t.g("p16", "side", { side: "gold" });
    ok(even() && out().includes("p16"), "nobody squeezes in");
    const looked: string[] = [];
    for (let k = 0; k < 5; k++) {
      if (k === 0) t.g("p0", "go");
      looked.push(...out());
      const men = t.view().match!.men;
      ok(men.every(Boolean) && new Set(men).size === 16 && out().every((p) => !men.includes(p)), `match ${k + 1}: somebody at every spout (looking on: ${out()})`);
      t.wait(9 * 60_000 + 20_000);
      if (t.view().phase === "end") t.g("p0", "again");
      else t.g("p0", "go");
    }
    ok(new Set(looked).size === 20 && looked.length === 20, "nobody looks on twice before everybody has once");
    const next = out()[0];
    const gone = t.view().match!.men.find((p) => p && p !== "p0")!;
    const at = t.view().match!.men.indexOf(gone);
    t.act(gone, { a: "leave" } as Action);
    ok(t.view().match!.men[at] === next && !!t.view().sides[next], "somebody leaves in the middle: one who was looking on has their spout");
    t.g("p0", "stop");
    ok(t.view().phase === "ready" && even() && everyone.filter((p) => p !== gone && !t.view().sides[p]).length === 3, "nineteen now: three look on");
  }
  {
    const t = table(3);
    t.g("p1", "mode", { mode: "nian" });
    t.g("p1", "set", { many: 5 });
    ok(t.view().mode === "duel" && t.view().n === 2, "only the host says how it is played");
    t.g("p0", "set", { many: 5, who: 2, sky: true });
    ok(t.view().n === 5 && t.view().who === 2 && t.view().sky, "the host does");
    t.g("p0", "set", { many: 1 });
    const mine = t.view().sides.p1;
    const other = mine === "gold" ? "jade" : "gold";
    t.g("p1", "side", { side: other });
    ok(t.view().sides.p1 === other, "somebody goes over to the other end");
  }
  {
    // the hub: the host's phone; another when it goes; and no going back and forth
    const t = table(5);
    t.g("p0", "go");
    t.g("p0", "hide", { on: true });
    const next = t.view().hub;
    ok(next !== "p0" && t.view().term === 2, "the host's page out of sight: another phone at once");
    t.g("p0", "hide", { on: false });
    ok(t.view().hub === next && t.view().term === 2, "the host is back: it stays with that one");
    t.wait(6000);
    t.online(next, false);
    const third = t.view().hub;
    ok(third !== next && t.view().term === 3, "that one drops off: a third");
    const others = ["p0", "p1", "p2", "p3", "p4"].filter((p) => p !== third && p !== next);
    t.g(others[0], "lost", { term: 3 });
    t.g(others[1], "lost", { term: 3 });
    ok(t.view().term === 3, "a new one is given a while to be found");
    t.wait(6000);
    t.g(others[0], "lost", { term: 2 });
    t.g(others[0], "lost", { term: 3 });
    ok(t.view().term === 3, "one who can't hear it is no reason to change");
    t.g(others[1], "lost", { term: 3 });
    ok(t.view().term === 4 && t.view().hub !== third, "half of them are");
  }
  {
    // everybody's page out of sight, then somebody's in it again
    const t = table(2);
    t.g("p0", "go");
    t.g("p0", "hide", { on: true });
    t.g("p1", "hide", { on: true });
    t.g("p1", "hide", { on: false });
    ok(t.view().hub === "p1", "whoever looks at it is the hub");
  }
  {
    // how it ended: the hub says it, once, about this match, in numbers that can be
    const t = table(4);
    t.g("p0", "go");
    const round = t.view().match!.round;
    const o = { round, over: 1, score: [3, 5], rounds: 0, secs: 70, men: deeds(2) };
    t.g("p1", "over", o);
    t.g("p0", "over", { ...o, round: round + 1 });
    t.g("p0", "over", { ...o, men: deeds(3) });
    t.g("p0", "over", { ...o, over: 2 });
    t.g("p0", "over", { ...o, score: [3, "many"] });
    ok(t.view().phase === "play", "only the hub's word counts, and only if it can be");
    t.g("p0", "over", o);
    const v = t.view();
    ok(v.phase === "end" && v.result?.over === 1 && v.wins.jade === 1 && v.wins.gold === 0, "jade takes it");
    t.wait(5000);
    const gold = v.match!.men.slice(0, 2) as string[];
    ok(t.penalties.length === 1 && [...t.penalties[0].pids].sort().join() === [...gold].sort().join() && /Gold/.test(t.penalties[0].say), "and gold has a sip");
    ok(v.result!.best[0].k === "goals" && v.result!.best[0].i === 0 && v.result!.best[0].v === 3, "the most goals are praised first");
    t.g("p0", "again");
    ok(t.view().phase === "play" && t.view().match!.round === round + 1 && t.view().match!.seed !== v.match!.seed, "again: a new table");
    t.wait(10 * 60_000);
    ok(t.view().phase === "ready", "one that never ends is put away");
  }
  {
    // all against the Nian: won together, or everybody drinks
    const t = table(3);
    t.g("p0", "mode", { mode: "nian" });
    t.g("p0", "go");
    const v = t.view();
    const o = { round: v.match!.round, score: [0, 0], rounds: 0, secs: 100, men: deeds(v.n) };
    t.g("p0", "over", { ...o, over: 0 });
    ok(t.view().phase === "play", "no end of it can win there");
    t.g("p0", "over", { ...o, over: 3 });
    t.wait(5000);
    ok(t.penalties[0]?.pids.length === 3 && t.view().wins.both === 0, "eaten: all three");
    t.g("p0", "again");
    t.g(t.view().hub, "over", { ...o, round: v.match!.round + 1, over: 2 });
    t.wait(5000);
    ok(t.penalties.length === 1 && t.view().wins.both === 1, "slain: nobody");
  }
  {
    // somebody comes in the middle, and somebody goes
    const t = table(3);
    t.g("p0", "go");
    const empty = t.view().match!.men.indexOf(null);
    ok(empty >= 0, "three people: the house plays one spout");
    ok(t.eng.hello("p9", "Late", false) === null && t.view("p9").match!.men[empty] === "p9", "whoever comes takes it, in the middle of the match");
    t.act("p1", { a: "leave" });
    t.wait(40_000);
    ok(!t.view().match || !t.view().match!.men.includes("p1"), "whoever goes leaves theirs to the house");
  }
  {
    // the big screen has a line too, and nobody learns its id
    const t = table(2);
    t.eng.screenHello("tv-secret", false);
    t.eng.screenAct("tv-secret", { x: "line" });
    ok(t.view("tv-secret").line === 2 && t.view().lines.length === 3 && t.view().lines[2] === "", "a screen has a line, not a name");
  }
}

/* ---------------- the messages between them (shared/strike/wire.ts) ---------------- */
if (!process.argv[2] || process.argv[2] === "wire") {
  const body = new Uint8Array([1, 2, 3, 250]);
  const w = openWire(signWire(sealWire(GAME, 259, [0, 5, 31], body), 7));
  ok(w?.kind === GAME && w.version === WIRE_VERSION && w.term === 3 && w.from === 7 && w.to.join() === "0,5,31" && [...new Uint8Array(w.body)].join() === "1,2,3,250", "a message comes out as it went in, with who sent it");
  ok(openWire(sealWire(TALK, 1, [1], body, 9))?.version === 9, "and with the version it was written in");
  ok(isWire(sealWire(TALK, 1, [1], body)) && !isWire(new Uint8Array([0x53, 1, 2, 3, 4, 5, 6, 7, 8]).buffer), "ours are told from the DJ's songs");
  ok(openWire(sealWire(3, 1, [1], body)) === null && openWire(new ArrayBuffer(0)) === null && openWire(new Uint8Array([0x54, 1]).buffer) === null, "anything else is none");
  ok(openWire(sealWire(GAME, 1, [1], new Uint8Array(16_384))) !== null && openWire(sealWire(GAME, 1, [1], new Uint8Array(16_385))) === null && openWire(sealWire(TALK, 1, [1], new Uint8Array(6_001))) === null, "nor one that is too long");
}

/* ---------------- the pace (party/strike/pace.ts): made-up phones ---------------- */
if (!process.argv[2] || process.argv[2] === "pace") {
  type Phone = {
    /** ms a picture needs at all its points, and whatever its points */
    points: number;
    fixed: number;
    /** how often the glass can show one, a second */
    hz?: number;
    /** ms of it that the page itself is busy with (as long as the picture takes, if not said) */
    took?: number;
    /** something else keeps it busy for so many seconds at first */
    busy?: number;
    /** and it stands still for 120 ms every so many seconds: a sound unpacked, a message come in */
    hiccup?: number;
  };
  const phone = ({ points, fixed, hz = 60, took, busy = 0, hiccup = 0 }: Phone) => {
    const gap = 1000 / hz;
    let now = 0;
    let last = 0;
    let free = 0;
    const p = new Pace(() => {});
    /** pictures a second, and how unevenly they come (ms) */
    return Object.assign(p, {
      run(secs: number, rest = false) {
        const at: number[] = [];
        for (const end = now + secs * 1000; now < end; ) {
          now = Math.max(now + gap, Math.ceil(free / gap - 1e-6) * gap);
          const ms = now - last;
          if (!p.due(ms, rest)) continue;
          last = now;
          const stuck = hiccup && Math.floor(now / (hiccup * 1000)) !== Math.floor((now - ms) / (hiccup * 1000)) ? 120 : 0;
          const cost = points * p.quality ** 2 + fixed + (now < busy * 1000 ? 25 : 0) + stuck;
          free = now + cost;
          at.push(now);
          p.drew(ms, took ?? cost, rest);
        }
        const gaps = at.slice(1).map((x, i) => x - at[i]);
        const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
        return { fps: at.length / secs, uneven: Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length) };
      },
    });
  };
  const near = (x: number, to: number) => Math.abs(x - to) < 2;
  const quick = phone({ points: 6, fixed: 3 });
  ok(near(quick.run(10).fps, 60) && quick.quality === 1, "a quick phone draws sixty, with all its points");
  ok(near(quick.run(5, true).fps, 30) && near(quick.run(5).fps, 60) && quick.quality === 1, "thirty where nobody looks, and sixty again when they play");
  ok(near(phone({ points: 4, fixed: 2, hz: 120 }).run(10).fps, 120), "a glass that can show more gets more");
  const mid = phone({ points: 20, fixed: 5, took: 5 });
  mid.run(6);
  const often = mid.run(40).fps;
  ok(often > 58 && mid.quality > 0.65, `a middling one draws sixty with fewer points (${mid.quality.toFixed(2)}, ${often.toFixed(1)})`);
  const jumpy = phone({ points: 6, fixed: 3, hiccup: 1.7 });
  jumpy.run(60);
  ok(jumpy.quality === 1 && !jumpy.half, `one that stands still for a moment now and then keeps all its points (${jumpy.quality.toFixed(2)})`);
  const slowly = phone({ points: 6, fixed: 3, busy: 4 });
  slowly.run(4);
  const least = slowly.quality;
  slowly.run(40);
  ok(least < 1 && slowly.quality === 1 && !slowly.half && near(slowly.run(5).fps, 60), `and one that was slow while it loaded has them back (${least.toFixed(2)} to ${slowly.quality})`);
  const weak = phone({ points: 40, fixed: 6 });
  weak.run(10);
  ok(near(weak.run(5).fps, 60) && weak.quality >= 0.42, `a weak one with fewer still (${weak.quality.toFixed(2)})`);
  const poor = phone({ points: 80, fixed: 12 });
  poor.run(12);
  const even = poor.run(6);
  ok(near(even.fps, 30) && even.uneven < 1, `one that can't: thirty, evenly (${even.fps.toFixed(0)}, ${even.uneven.toFixed(1)} ms)`);
  const saver = phone({ points: 4, fixed: 3, hz: 30 });
  saver.run(16);
  ok(near(saver.run(5).fps, 30) && saver.quality === 1, "low-power mode: thirty, and it has its points back");
  const late = phone({ points: 6, fixed: 3, busy: 9 });
  late.run(9);
  ok(late.half, "one that was busy when it began draws thirty meanwhile");
  late.run(13);
  ok(near(late.run(5).fps, 60) && !late.half, "and sixty soon after");
  const full = phone({ points: 2, fixed: 12, took: 15.5 });
  full.run(12);
  const calm = full.run(8);
  ok(full.half && calm.fps < 33, `one that does nothing but draw leaves time for the finger (${calm.fps.toFixed(0)})`);
}

if (failures) {
  console.log(`${failures} failed`);
  process.exit(1);
}
console.log("ok");
