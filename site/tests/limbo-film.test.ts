/** 林波舞's 回放视频 (party/limbo/film/script.ts): what the film shows and when. Drawing it takes a browser (scripts/party_test.py). Run: npx tsx tests/limbo-film.test.ts */
import { FPS, filmAt, filmScript, leanMs, leanS, trim, type Turn } from "../src/party/limbo/film/script";
import { highlights, inOrder, makeTape, type Clip, type Highlight } from "../src/party/limbo/replay";

let failed = 0;
const ok = (cond: unknown, msg: string) => {
  if (!cond) failed++;
  console.log(`${cond ? "ok  " : "FAIL"} ${msg}`);
};

/** Somebody's turn, kept as the game keeps it. */
function turn(tape: ReturnType<typeof makeTape>, who: string, how: Clip["how"], angle: number, deg: number, go = 1000, hold = 1300, t0 = 1000) {
  const all = 800 + go + hold;
  for (let t = 0; t <= all; t += 1000 / 60) tape.beat(who, t0 + t, deg * Math.max(0, Math.min(1, (t - 800) / go)));
  tape.done(who, { angle, kind: "classic", side: 0, how }, t0 + all);
}
const game = (n: number): Highlight[] => {
  const tape = makeTape();
  if (n > 0) turn(tape, "Steve", "pass", 60, 63);
  if (n > 1) turn(tape, "Jay", "fall", 38, 62, 900, 100);
  if (n > 2) turn(tape, "Mia", "fail", 51, 47, 1400, 6000);
  return inOrder(highlights(tape.clips()));
};
const near = (a: number, b: number, by = 1e-6) => Math.abs(a - b) < by;

{
  const list = game(3);
  ok(list.map((h) => `${h.who} ${h.angle}`).join() === "Jay 38,Mia 51,Steve 60", `as the evening went, the deepest to finish on (${list.map((h) => `${h.who} ${h.angle}°`)})`);
  ok(inOrder(list, (id) => id !== "Mia").length === 2, "somebody who has left isn't in it");
  ok(inOrder([]).length === 0, "and no turns, none");
}
for (const bpm of [132, 139, 146])
  for (const n of [1, 2, 3]) {
    const s = filmScript(game(n), bpm);
    const turns = s.shots.filter((x): x is Turn => x.k === "turn");
    const on = (t: number) => near(t / s.beat, Math.round(t / s.beat), 1e-4);
    ok(turns.length === n && s.shots[0].k === "all" && s.shots[n + 1].k === "top" && near(s.shots[n + 1].end, s.total), `${bpm} bpm, ${n}: everybody, the turns, the champion; ${s.total.toFixed(1)} s`);
    ok(s.shots.every((x, i) => on(x.at) && (i === 0 || near(x.at, s.shots[i - 1].end))), "  each cut on a beat, and nothing between");
    ok(turns.every((x) => on(x.how) && on(x.through) && (x.clip.how !== "pass" || (x.through > x.how + 1 && x.through < x.end - 0.8))), "  how it went, and coming out from under the bar, on a beat");
    ok(turns.every((x) => x.hold >= 0.27 && x.hold < 0.75), `  nobody moves until the stripes have gone by, nor stands about after (${turns.map((x) => x.hold.toFixed(2))})`);
    ok(s.total > 7 && s.total < 19, "  and it's a short film");
  }
{
  const s = filmScript(game(3), 132);
  let was = filmAt(s, 0);
  let jump = 0;
  let bare = 0;
  let back = 0;
  let wipes = 0;
  ok(was.shot.k === "all" && was.wipe === null, "it opens on everybody, nothing over them");
  for (let i = 1; i <= Math.round(s.total * FPS); i++) {
    const n = filmAt(s, i / FPS);
    if (n.i !== was.i) {
      // (the stripes cover the picture from 0.44 to 0.56 of their way)
      if (n.wipe === null || n.wipe < 0.44 || n.wipe > 0.56 + 1 / (0.66 * FPS)) bare++;
      wipes++;
    } else if (n.take && was.take && n.take.stage === was.take.stage) {
      jump = Math.max(jump, Math.abs(n.take.lean - was.take.lean));
      if (n.take.stage === "lean" && n.take.clip.how === "fall" && n.take.lean < was.take.lean - 0.01) back++;
    }
    was = n;
  }
  ok(wipes === 4 && bare === 0, "each change of picture is behind the stripes");
  ok(jump < 4 && back === 0, `a lean goes down without a jump (${jump.toFixed(1)}° from one picture to the next at the most)`);
  ok(filmAt(s, s.total + 1).shot.k === "top", "past the end it's still the champion");
}
{
  const [jay, mia, steve] = game(3);
  const last = (p: Clip["path"]) => p[p.length - 1];
  const fall = trim(jay);
  ok(last(fall)[0] <= 1200 && near(last(fall)[1], 62, 0.5), "of a fall, the end");
  const pass = trim(steve);
  ok(pass[0][1] < 6 && last(pass)[1] > 59 && last(pass)[0] <= 1600, `of a pass, the way down and a moment at the bar (${(last(pass)[0] / 1000).toFixed(1)} s)`);
  const miss = trim(mia);
  ok(miss[0][1] < 20 && last(miss)[1] > 43 && last(miss)[0] <= 1600, `of a miss after six seconds of holding, the way down too (${Math.round(miss[0][1])}° to ${Math.round(last(miss)[1])}°)`);
  ok(near(leanS(fall, "pass"), last(fall)[0] / 1000) && leanS(fall, "fall") > leanS(fall, "pass") + 0.4, "the last of a fall goes by slowly");
  ok(near(leanMs(fall, "fall", leanS(fall, "fall")), last(fall)[0], 1) && leanMs(fall, "fall", 0) === 0 && leanMs(fall, "fall", 99) === last(fall)[0], "and gets to the same end");
}
console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
