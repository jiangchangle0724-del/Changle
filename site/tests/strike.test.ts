/* 趁热打铁 · Strike While Hot: the rules (the same table on every phone, nothing lost, every way to play comes to an
   end), and sixteen phones on every kind of network, in virtual time with the real code.
   Run with `npx tsx tests/strike.test.ts`; with `npx tsx tests/strike.test.ts net 40` the figures of each network. */
import { newMind, think } from "../src/party/strike/bots";
import { HubSide, Rewind, Seat, type Shown } from "../src/party/strike/net";
import * as S from "../src/party/strike/sim";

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
  const KNOWN = [3874624365, 3582662348, 2448662001, 2466269740, 3560529799, 1722086829, 4266349934, 1290126998, 1616244518, 1459988981];
  const marks = [0, 1, 2, 3, 4].flatMap((mode) => [1, 8].map((n) => scripted(7 + mode, n, mode, 1800)));
  ok(marks.join() === KNOWN.join(), `the same table as ever: ${marks.join(", ")}`);
  ok(
    scripted(7, 8, 0, 1800) === scripted(7, 8, 0, 1800) && scripted(7, 8, 0, 1800) !== scripted(8, 8, 0, 1800),
    "the same hands, the same table; other dice, another one",
  );
  for (const x of [-20, -3.2, -1.6, -0.4, 0, 0.7, 1.6, 3.1, 9, 200])
    ok(Math.abs(S.sin(x) - Math.sin(x)) < 1e-9 && Math.abs(S.cos(x) - Math.cos(x)) < 1e-9, `sin and cos of ${x}`);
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
  /** a phone too slow to play again every frame */
  slow?: number;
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

function evening({ kind = "same Wi-Fi", n = 8, mode = 0, seconds = 40, seed = 1, odd, away, through = [], gone, late, spoil, slow, sky = false }: Night = {}) {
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
      d.next += 1000 / 60;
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
      if (slow === d.i && d.seat) {
        d.odd = !d.odd;
        d.seat.again = d.odd;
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
  for (const mode of [1, 2, 3, 4]) good(evening({ kind: "phones on 5G", mode, n, sky: mode < 3, seconds: 10, seed: 7 }), NAMES[mode]);
}

if (failures) {
  console.log(`${failures} failed`);
  process.exit(1);
}
console.log("ok");
