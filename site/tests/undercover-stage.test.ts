/**
 * 谁是卧底's stage (src/party/undercover/): where everyone stands, and the machinery that moves them.
 * Run with `npx tsx tests/undercover-stage.test.ts`.
 *  1. The table's sums: a point of the table and the point of the screen over it are each other's way back.
 *  2. Round the table, on every phone and with 4 to 20 people: everyone is on the screen, clear of the
 *     top bar and the words, and nobody hides more than half of the one next to them.
 *  3. In the line-up: everyone, hat and name included, inside what is free; nobody on top of anybody;
 *     no row of one under a full row.
 *  4. The table under a finger: it sticks to the finger, a flick carries on and stops with somebody at
 *     the front, one push in the talk is one speaker, a tap turns nothing, a turning table is caught.
 *  5. The table spins for whoever starts and stops on them, whoever it is; 别转了 stops it there at once.
 *  6. Nobody ever jumps: whatever the picture changes to, and however suddenly, the next frame is
 *     close to the last one. And when all is still the stage asks for no more frames.
 *  7. With reduced motion everyone is where they belong at once.
 *  8. A long Chinese word breaks on its card between the words in it, never inside a name.
 */
import { angleAt, asTheySit, BODY, HAT, lineup, onTable, room, type Frame } from "../src/party/undercover/layout";
import { StageEngine, type Parts, type Shot } from "../src/party/undercover/engine";
import { BY_HAND, cut, lineEms, wordEms } from "../src/party/undercover/fit";
import { BANKS } from "../src/data/undercover";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

/** Phones, a tablet and a laptop, with the words over them short and long (top bar 64 to 110). */
const FRAMES: [string, Frame][] = [
  ["320×568, short words", { w: 320, h: 568, top: 64, bottom: 200, left: 0, right: 0 }],
  ["320×568, long words", { w: 320, h: 568, top: 64, bottom: 262, left: 0, right: 0 }],
  ["375×667", { w: 375, h: 667, top: 64, bottom: 236, left: 0, right: 0 }],
  ["390×844", { w: 390, h: 844, top: 104, bottom: 270, left: 0, right: 0 }],
  ["430×932", { w: 430, h: 932, top: 110, bottom: 250, left: 0, right: 0 }],
  ["on its side, 667×375", { w: 667, h: 375, top: 56, bottom: 6, left: 0, right: 307 }],
  ["on its side, 844×390", { w: 844, h: 390, top: 56, bottom: 6, left: 0, right: 388 }],
  ["820×1180", { w: 820, h: 1180, top: 80, bottom: 300, left: 0, right: 0 }],
  ["1280×800", { w: 1280, h: 800, top: 80, bottom: 260, left: 0, right: 0 }],
];

// ---------- 1. the table's sums ----------
{
  let off = 0;
  for (let a = -3.1; a < 3.1; a += 0.05)
    for (const r of [0.4, 1, 1.4]) {
      const p = onTable(a, r);
      const b = angleAt(p.x, p.y);
      off = Math.max(off, Math.abs(Math.atan2(Math.sin(b.angle - a), Math.cos(b.angle - a))), Math.abs(b.r - r));
    }
  ok(off < 1e-9, `a point of the table and back again (${off.toExponential(1)})`);
}

// ---------- 2. round the table ----------
{
  let out = "";
  let covered = 1;
  let at = "";
  let bar = "";
  for (const [name, f] of FRAMES)
    for (let n = 4; n <= 20; n++) {
      const m = room(f, n);
      const spots = Array.from({ length: n }, (_, i) => ({ ...onTable((i * 2 * Math.PI) / n), i }));
      for (const s of spots) {
        const half = (m.unit * s.k * BODY) / 2;
        const x = m.cx + s.x * m.R;
        const y = m.cy + s.y * m.R;
        if (x - half < f.left - 2 || x + half > f.w - f.right + 2) out ||= `${name}, ${n} people: ${(x - half).toFixed(0)} to ${(x + half).toFixed(0)}`;
        if (y - m.unit * s.k * 1.2 < f.top || y > f.h - f.bottom) bar ||= `${name}, ${n} people: ${y.toFixed(0)}`;
        const t = spots[(s.i + 1) % n];
        const apart = Math.hypot((s.x - t.x) * m.R, (s.y - t.y) * m.R) / (m.unit * Math.max(s.k, t.k) * BODY);
        if (apart < covered) [covered, at] = [apart, `${name}, ${n} people`];
      }
    }
  ok(!out, `round the table everyone is on the screen${out && `: ${out}`}`);
  ok(!bar, `and clear of the top bar and the words${bar && `: ${bar}`}`);
  ok(covered > 0.5, `nobody hides more than half of the next one (at the closest ${covered.toFixed(2)} of a body apart: ${at})`);

  // online the order goes with the clock: whoever comes after you sits on your left. With each of them at the front, as on their own phone:
  const seats = ["Steve", "大鹏", "Lily", "小雨", "阿强", "Kevin"];
  const ring = asTheySit(seats);
  const x = (who: string, front: string) => onTable(((ring.indexOf(who) - ring.indexOf(front)) * 2 * Math.PI) / ring.length).x;
  ok(ring[0] === seats[0] && seats.every((me, i) => x(seats[(i + 1) % 6], me) < -0.5 && x(seats[(i + 5) % 6], me) > 0.5), "online, whoever is on your left in the room is on your left round this table, and so on your right");
}

// ---------- 3. the line-up ----------
{
  let out = "";
  let tight = "";
  let alone = "";
  let least = 99;
  let crowd = 99;
  for (const [name, f] of FRAMES)
    for (let n = 2; n <= 20; n++)
      for (const label of [30, 46]) {
        const { spots, cols, rows, across } = lineup(f, n, { label });
        const where = `${name}, ${n} people, ${cols}×${rows}`;
        if (n <= 15) least = Math.min(least, spots[0].s * BODY);
        else crowd = Math.min(crowd, spots[0].s * BODY);
        for (const s of spots) {
          const half = (s.s * BODY) / 2;
          if (s.x - half < f.left - 1 || s.x + half > f.w - f.right + 1 || s.y - s.s * HAT < f.top - 1 || s.y + label > f.h - f.bottom + 1) out ||= `${where}: ${s.x.toFixed(0)},${s.y.toFixed(0)} ×${s.s.toFixed(0)}`;
        }
        if (across < spots[0].s * BODY) tight ||= where;
        const lines = new Map<number, number>();
        for (const s of spots) lines.set(Math.round(s.y), (lines.get(Math.round(s.y)) ?? 0) + 1);
        const each = [...lines.values()];
        if (spots.length !== n || Math.max(...each) - Math.min(...each) > 1) alone ||= `${where}: ${each}`;
      }
  ok(!out, `in the line-up everyone is inside what is free, hat and name too${out && `: ${out}`}`);
  ok(!tight, `nobody stands on anybody${tight && `: ${tight}`}`);
  ok(!alone, `the rows are even${alone && `: ${alone}`}`);
  ok(least > 26, `and nobody is too small to press (${least.toFixed(0)}px across at the smallest)`);
  // (their lines are under them, a finger high: that is where a full table votes)
  ok(crowd > 20, `nor to tell apart, up to twenty (${crowd.toFixed(0)}px)`);
}

// ---------- the machine, with a clock of our own ----------
let clock = 1000;
let queue: ((t: number) => void)[] = [];
let timers: { at: number; f: () => void }[] = [];
Object.defineProperty(performance, "now", { value: () => clock, configurable: true });
const g = globalThis as unknown as Record<string, unknown>;
g.requestAnimationFrame = (f: (t: number) => void) => queue.push(f);
g.cancelAnimationFrame = () => (queue = []);
g.window = { setTimeout: (f: () => void, ms: number) => timers.push({ at: clock + ms, f }), setInterval: () => 0, clearInterval: () => {}, clearTimeout: () => {} };
const el = () => ({ style: { setProperty() {} } as Record<string, unknown>, dataset: {} as Record<string, string>, toggleAttribute() {} }) as unknown as HTMLElement & SVGGElement;

/** Frames of `ms` each for `total` ms (or till it sleeps); what `each` says is asked after every one. */
function run(total: number, each?: () => void, ms = 1000 / 60) {
  const end = clock + total;
  let frames = 0;
  while (clock < end && (queue.length || timers.length)) {
    clock += ms;
    const due = timers.filter((t) => t.at <= clock);
    timers = timers.filter((t) => t.at > clock);
    due.forEach((t) => t.f());
    const now = queue;
    queue = [];
    if (now.length) frames++;
    now.forEach((f) => f(clock));
    each?.();
  }
  return frames;
}
const FRAME: Frame = { w: 390, h: 844, top: 104, bottom: 270, left: 0, right: 0 };
function table(n: number, opts: { reduced?: boolean; frame?: Frame } = {}) {
  queue = [];
  timers = [];
  const e = new StageEngine(opts.reduced);
  const parts = new Map<string, Parts>();
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  e.attach({ vars: el(), world: el(), back: el(), inlay: el() });
  e.size(opts.frame ?? FRAME);
  e.seats(ids);
  for (const id of ids) {
    const p: Parts = { root: el(), fig: el(), left: el(), right: el(), dim: el(), eyes: null, name: el(), shadow: el() };
    parts.set(id, p);
    e.bind(id, p);
  }
  const events: string[] = [];
  e.on = { onFront: (id, still) => events.push(`${still ? "still" : "front"} ${id}`), onSettled: (id) => events.push(`settled ${id}`) };
  run(3000);
  const at = (id: string) => {
    const m = /translate3d\(([-\d.]+)px, ([-\d.]+)px/.exec(parts.get(id)!.root.style.transform)!;
    return { x: e.room.cx + Number(m[1]), y: e.room.cy + Number(m[2]) };
  };
  return { e, ids, at, events, parts };
}
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------- 4. under a finger ----------
{
  const { e, at, events } = table(7);
  e.spin = "free";
  // round the ring and back, down on somebody's head: the finger is where it is over their feet
  const ring = (a: number) => ({ x: e.room.cx + onTable(a).x * e.room.R, y: e.room.cy + onTable(a).y * e.room.R - 40 });
  const from = ring(0);
  e.down(from.x, from.y, clock, "p0");
  let off = 0;
  // the first few px say it's a turn; from there on the finger has them
  let gap: number | null = null;
  for (let i = 1; i <= 60; i++) {
    const f = ring(i < 40 ? i * 0.03 : (80 - i) * 0.03);
    e.move(f.x, f.y, clock);
    run(16);
    const p = at("p0");
    gap ??= f.x - p.x;
    off = Math.max(off, Math.abs(f.x - p.x - gap), i > 1 ? Math.abs(f.y + 40 - p.y) - 8 : 0);
  }
  ok(off < 8, `the one under the finger stays under it, but for the few px that say it's a turn (${off.toFixed(1)} at the most)`);
  ok(e.up(clock), "that was a turn, not a tap");
  run(3000);
  ok(events.some((s) => s.startsWith("still")), `let go, it settles on someone (${events.at(-1)})`);
}
{
  let wrong = "";
  let far = 0;
  for (let n = 4; n <= 20; n++) {
    const { e, at, ids, events } = table(n);
    e.spin = "free";
    const p = at("p0");
    e.down(p.x, p.y, clock, "p0");
    for (let i = 1; i <= 6; i++) {
      e.move(p.x - i * 22, p.y, clock);
      run(16);
    }
    e.up(clock);
    run(4000);
    const front = e.frontId()!;
    // whoever is at the front stands exactly in the middle, and that's who it says
    if (Math.abs(at(front).x - e.room.cx) > 0.6 || events.at(-1) !== `still ${front}`) wrong ||= `${n} people: ${front}, ${events.at(-1)}`;
    far = Math.max(far, ids.indexOf(front));
  }
  ok(!wrong, `a flick stops with somebody at the front, and says who${wrong && `: ${wrong}`}`);
  ok(far > 1, `and carries past the next one (${far} seats at the most)`);
}
{
  let wrong = "";
  for (let n = 4; n <= 20; n++)
    for (const way of [-1, 1]) {
      const { e, at, ids } = table(n);
      e.spin = "step";
      const p = at("p0");
      e.down(p.x, p.y, clock, "p0");
      for (let i = 1; i <= 10; i++) {
        e.move(p.x + way * i * 26, p.y, clock);
        run(16);
      }
      e.up(clock);
      run(4000);
      if (e.frontId() !== ids[way < 0 ? 1 : n - 1]) wrong ||= `${n} people, ${way < 0 ? "left" : "right"}: ${e.frontId()}`;
    }
  ok(!wrong, `in the talk the longest push is still one speaker on, or one back${wrong && `: ${wrong}`}`);
}
{
  const { e, at, events } = table(6);
  e.spin = "free";
  const p = at("p2");
  e.down(p.x, p.y, clock, "p2");
  run(50);
  e.move(p.x + 3, p.y + 2, clock);
  ok(!e.up(clock) && e.frontId() === "p0" && !events.length, "a tap turns nothing");
  e.turnTo("p3");
  run(120);
  const q = { x: 200, y: 560 };
  e.down(q.x, q.y, clock, null);
  run(32);
  const a = at("p1");
  run(300);
  ok(dist(a, at("p1")) < 0.5, "a finger on a turning table stops it where it is");
  ok(e.up(clock), "and that tap is for the table, not for whoever is under it");
}

// ---------- 5. who starts ----------
{
  let wrong = "";
  for (let n = 4; n <= 20; n++)
    for (const k of [0, 1, Math.floor(n / 2), n - 1]) {
      const { e, ids, events } = table(n);
      e.whirl(ids[k], 2, 2500);
      run(2400, undefined, n % 2 ? 1000 / 60 : 1000 / 24);
      const early = events.some((s) => s.startsWith("settled"));
      run(3000);
      const said = events.filter((s) => s.startsWith("settled"));
      if (early || e.frontId() !== ids[k] || said.length !== 1 || said[0] !== `settled ${ids[k]}`) wrong ||= `${n} people, ${ids[k]}: ${e.frontId()} ${said}`;
    }
  ok(!wrong, `the table stops on whoever was drawn, once${wrong && `: ${wrong}`}`);
  const { e, events } = table(8);
  e.whirl("p5", 2, 2500);
  run(700);
  e.finish();
  run(100);
  ok(e.frontId() === "p5" && events.filter((s) => s === "settled p5").length === 1, "别转了: it is on them at once, and says so once");
}

// ---------- 6. nobody jumps ----------
{
  const SHOTS = (ids: string[]): Shot[] => [
    { kind: "ring" },
    { kind: "close", id: ids[0] },
    { kind: "ring", front: ids[2], centre: ids[2] },
    { kind: "line", ids },
    { kind: "line", ids, pick: ids[1] },
    { kind: "line", ids: ids.slice(0, 2) },
    { kind: "close", id: ids[1] },
    { kind: "line", ids, label: 46 },
  ];
  let most = 0;
  let where = "";
  for (const n of [4, 7, 11, 15]) {
    const { e, ids, at } = table(n);
    const shots = SHOTS(ids);
    let last = ids.map(at);
    const look = (what: string) => () => {
      const now = ids.map(at);
      now.forEach((p, i) => {
        const d = dist(p, last[i]);
        if (d > most) [most, where] = [d, `${n} people, ${what}`];
      });
      last = now;
    };
    // each change of the picture, some of them cut short by the next
    for (let k = 0; k < 40; k++) {
      const s = shots[(k * 5 + n) % shots.length];
      e.aim(s);
      run(k % 3 ? 90 + ((k * 37) % 200) : 1500, look(`to ${s.kind}`));
    }
  }
  ok(most < 60, `whatever the picture changes to, nobody is anywhere else in the next frame (${most.toFixed(0)}px in a frame at the most: ${where})`);
}
{
  const { e, ids } = table(9);
  e.aim({ kind: "line", ids });
  const frames = run(6000);
  ok(!queue.length && frames < 240, `when all is still it asks for no more frames (asleep after ${frames})`);
  e.hop("p3");
  ok(queue.length > 0, "a poke wakes it");
  run(4000);
  ok(!queue.length, "and it goes back to sleep");
}

// ---------- 7. reduced motion ----------
{
  const { e, ids, at } = table(8, { reduced: true });
  e.aim({ kind: "line", ids });
  run(17);
  const a = ids.map(at);
  run(1000);
  ok(ids.every((id, i) => dist(a[i], at(id)) < 0.01), "reduced motion: everyone is there in the first frame");
  e.whirl("p6");
  run(17);
  const b = e.frontId();
  ok(b === "p6", "and nothing spins: the table is on whoever starts");
}

// ---------- 8. a long word on its card ----------
{
  const bank = Object.values(BANKS).flatMap((b) => b.flatMap((p) => [p.a.zh, p.b.zh]));
  const long = bank.filter((w) => cut(w));
  const odd = long.filter((w) => cut(w)!.join("") !== w || cut(w)!.length > 2 || cut(w)!.some((l) => !l || lineEms(l) > 5));
  ok(long.length > 50 && !odd.length, `${long.length} long Chinese words, each whole, on a line or two of at most five (${odd.slice(0, 5)})`);
  const stale = BY_HAND.filter((w) => !bank.includes(w.replace("/", "")));
  ok(!stale.length, `every one broken by hand is still a word of ours (${stale})`);
  const at = (w: string) => cut(w)?.join(" / ");
  ok(at("办公室恋情") === "办公室 / 恋情" && at("温哥华天空") === "温哥华 / 天空" && at("骄傲大游行") === "骄傲 / 大游行" && at("格兰维尔岛") === "格兰维尔岛", `between the words, not inside one (${["办公室恋情", "温哥华天空", "骄傲大游行", "格兰维尔岛"].map(at)})`);
  ok(cut("前任") === null && cut("现任男友") === null && cut("Grouse Grind 步道") === null && cut("Bubble tea") === null, "short ones, and ones with letters in them, are left to the browser");
  const wide = bank.concat(Object.values(BANKS).flatMap((b) => b.flatMap((p) => [p.a.en, p.b.en]))).filter((w) => !(wordEms(w) >= 1 && wordEms(w) <= 13));
  ok(!wide.length, `and every word has a size (${wide.slice(0, 5)})`);
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
