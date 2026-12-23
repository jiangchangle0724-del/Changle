/** 林波舞's replays (party/limbo/replay.ts): what is kept of a lean, and which turns are played again. Run: npx tsx tests/limbo-replay.test.ts */
import { beatAt, highlights, makeTape, shake, takeWord, type Clip } from "../src/party/limbo/replay";

let failed = 0;
const ok = (cond: unknown, msg: string) => {
  if (!cond) failed++;
  console.log(`${cond ? "ok  " : "FAIL"} ${msg}`);
};

type How = Clip["how"];
/** Somebody's turn: standing `wait` ms, back to `deg` in `go` ms, held `hold` ms, read `hz` times a second. */
function turn(tape: ReturnType<typeof makeTape>, who: string, how: How, angle: number, deg: number, o: { t0?: number; wait?: number; go?: number; hold?: number; hz?: number; shaky?: number; kind?: Clip["kind"] } = {}) {
  const { t0 = 1000, wait = 1500, go = 900, hold = 1300, hz = 60, shaky = 0, kind = "classic" } = o;
  const all = wait + go + hold;
  for (let t = 0; t <= all; t += 1000 / hz) {
    const k = Math.max(0, Math.min(1, (t - wait) / go));
    tape.beat(who, t0 + t, deg * k + (k === 1 ? Math.sin(t / 60) * shaky : 0));
  }
  tape.done(who, { angle, kind, side: 0, how }, t0 + all);
}

{
  const tape = makeTape();
  turn(tape, "a", "pass", 20, 24);
  const [c] = tape.clips();
  const end = c.path[c.path.length - 1][0];
  ok(c.top === 24 && c.path[0][0] === 0, "a lean is kept from its beginning, and how deep it went");
  ok(end <= 3050 && end >= 2200, `not the standing about before it: ${(end / 1000).toFixed(1)} s of it`);
  ok(c.path[0][1] < 1 && Math.abs(c.path[c.path.length - 1][1] - 24) < 0.01, "from standing to where it ended");
  ok(c.path.length <= 80, `a moment every 40 ms and no more (${c.path.length})`);
  tape.clear();
  ok(tape.clips().length === 0, "a new game has none");
}
{
  const tape = makeTape();
  turn(tape, "a", "pass", 38, 41, { wait: 200, go: 1500, hold: 9000 });
  const c = tape.clips()[0];
  const jump = (path: Clip["path"]) => Math.max(...path.slice(1).map((b, i) => Math.abs(b[1] - path[i][1])));
  ok(c.path[c.path.length - 1][0] <= 3050 && c.path[0][1] < 2 && Math.abs(c.path[c.path.length - 1][1] - 41) < 0.1 && jump(c.path) < 3, "of a long hold, three seconds: the way down, and the end of holding it");
  // somebody who got nowhere near at first, crept on, and ran out of time a little short
  for (let ms = 0; ms <= 11_000; ms += 1000 / 60) tape.beat("z", 50_000 + ms, ms < 500 ? 0 : ms < 1500 ? ((ms - 500) / 1000) * 22 : 22 + ((ms - 1500) / 9500) * 4 + Math.sin(ms / 90) * 0.6);
  tape.done("z", { angle: 30, kind: "classic", side: 0, how: "fail" }, 61_000);
  const z = tape.clips()[1];
  ok(z.path[0][1] < 2 && Math.abs(z.path[z.path.length - 1][1] - 26) < 1 && z.path[z.path.length - 1][0] <= 3050 && jump(z.path) < 5, `eleven seconds of trying: from standing to a little short (${z.path.filter((_, i) => i % 9 === 0).map((b) => Math.round(b[1]))})`);
  tape.clear();
  turn(tape, "a", "pass", 38, 41, { wait: 200, go: 1500, hold: 9000 });
  // a sensor that says nothing while somebody holds dead still
  tape.beat("b", 0, 0);
  tape.beat("b", 400, 15);
  tape.beat("b", 800, 27);
  tape.done("b", { angle: 30, kind: "classic", side: 0, how: "fail" }, 12_000);
  const still = tape.clips()[1];
  const over = still.path[still.path.length - 1];
  ok(still.path[0][1] === 0 && over[1] === 27 && over[0] > 2000 && over[0] <= 3050 && beatAt(still.path, over[0] - 1000)[1] === 27, "dead still for ten seconds: the way down, and holding at the end");
  tape.beat("c", 0, 0);
  tape.beat("c", 300, 3);
  tape.done("c", { angle: 30, kind: "classic", side: 0, how: "fail" }, 15_000);
  ok(tape.clips().length === 2, "stood there till the time ran out: nothing to show");
  turn(tape, "d", "pass", 30, 33, { kind: "moving" });
  ok(tape.clips().length === 2, "a moving bar's are left out");
  // heard of only once she was well on her way (another phone's reading): from standing all the same
  tape.beat("f", 20_000, 19);
  tape.beat("f", 20_350, 26);
  tape.done("f", { angle: 30, kind: "classic", side: 0, how: "fail" }, 21_000);
  const late = tape.clips()[2];
  ok(late.path[0][1] < 1 && late.top === 26 && late.path[late.path.length - 1][0] < 1500, `first heard of at 19°: it begins from standing (${late.path.map((b) => Math.round(b[1]))})`);
  const word = (zh: boolean, c: Clip) => takeWord({ clip: { ...c, title: ["就差一点", "So close"] }, stage: "how", lean: 0, side: 0 }, "Mia", zh).text;
  ok(word(true, late) === "差 4°" && word(false, late) === "4° short", "a near miss says by how much");
  ok(word(true, { ...late, top: 31 }) === "没过", "deep enough and still missed (shook, tilted wrong): just that");
  // four readings a second, as the others' phones send them
  turn(tape, "e", "pass", 45, 47, { hz: 2.8 });
  ok(tape.clips().length === 4 && tape.clips()[3].path.length >= 5, `a few readings a second will do (${tape.clips()[3]?.path.length})`);
}
{
  const path: Clip["path"] = [
    [0, 0, 0],
    [100, 10, 2],
    [300, 30, 4],
  ];
  ok(beatAt(path, -5)[1] === 0 && beatAt(path, 50)[1] === 5 && beatAt(path, 200)[1] === 20 && beatAt(path, 200)[2] === 3 && beatAt(path, 900)[1] === 30, "between two moments it's in between, before and after it's the first and the last");
  ok(shake([[0, 0, 0], [1, 20, 0], [2, 30, 0]]) === 0 && shake([[0, 0, 0], [1, 20, 0], [2, 12, 0], [3, 24, 0]]) === 16, "a steady way down is no shaking, going back up and down again is");
}
{
  const tape = makeTape();
  turn(tape, "Steve", "pass", 20, 23);
  turn(tape, "Mia", "pass", 20, 22, { shaky: 4 });
  turn(tape, "Jay", "fall", 20, 47);
  turn(tape, "Steve", "pass", 30, 33);
  turn(tape, "Mia", "fail", 30, 27);
  const h = highlights(tape.clips());
  ok(h.map((x) => `${x.who}:${x.title[0]}`).join() === "Jay:最惨的一摔,Mia:就差一点,Steve:最深的一杆", `the fall, the near miss, and the deepest to finish on (${h.map((x) => `${x.who}:${x.title[0]}`).join()})`);
  ok(h[2].angle === 30, "the deepest is the deepest");
}
{
  const tape = makeTape();
  turn(tape, "a", "pass", 20, 23);
  ok(highlights(tape.clips()).length === 1, "one turn to show: that one");
  turn(tape, "a", "fail", 45, 20);
  ok(highlights(tape.clips()).length === 1, "a miss by a mile is nothing to show again");
  turn(tape, "a", "pass", 30, 33, { shaky: 5 });
  const h = highlights(tape.clips());
  ok(h.length === 1 || new Set(h.map((x) => x.path)).size === h.length, "never the same turn twice");
  ok(highlights([]).length === 0, "and with none there are none");
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
