/** 追着镜头跑 · In the Shot: who's in it, who's right, the points, the table (npx tsx tests/shot.test.ts) */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import type { Action, PenaltyEvent, RoomEvent, ShotView } from "../src/shared/protocol";
import { jointsOf } from "../src/party/freeze/poses";
import { mark, mover, off, STILL_MS, verdict, type Body } from "../src/party/shot/judge";
import { firstJob, holdNote, holdSteps, HOW_TO_PICK, LOOK_AWAY, nextSay, nextTurnSay, othersSay, placeSay, remark, SQUADS, waitSteps } from "../src/party/shot/say";
import { VOICE } from "../src/party/shot/voiceLines";
import { armsApart, flip, SHOT_POSES, type ShotPose } from "../src/shared/shot/poses";
import { WORDS } from "../scripts/shot_voices";
import { all, awards, losers, moments, mostOf, move, PATIENCE, PICS, pointsOf, randomLine, scoreOf, SHOOT_MS, split, squadsFor, standings, type Pic, type Spot, type Turn } from "../src/shared/shot/rules";

let ran = 0;
const test = (name: string, f: () => void) => {
  f();
  ran++;
  console.log("ok", name);
};
const dice = (seed: number) => () => ((seed = (seed * 48271) % 2147483647), seed / 2147483647);
const int = (seed: number) => {
  const r = dice(seed);
  return (n: number) => Math.floor(r() * n);
};
/** somebody in a pose, as the model would find them: `at` across the picture, each bone up to `sloppy` degrees off */
function body(pose: Pick<ShotPose, "la" | "ra">, at = 0.5, sloppy = 0, r = dice(3), tall = 0.6): Body {
  const j = (x: number) => x + (r() - 0.5) * 2 * sloppy;
  const s = tall / 120;
  const { head, lines } = jointsOf({ la: [j(pose.la[0]), j(pose.la[1])], ra: [j(pose.ra[0]), j(pose.ra[1])], ll: [-5, -3], rl: [5, 3] });
  const put = ([x, y]: readonly [number, number]) => ({ x: at + (x - 50) * s, y: 0.2 + y * s, v: 0.95 });
  const points = Array.from({ length: 33 }, () => ({ x: at, y: 0.5, v: 0 }));
  const [le, lm, shL, shR, rm, re] = lines[1];
  points[0] = put(head);
  // (a mirror: the model's left is on the picture's left)
  [points[11], points[13], points[15], points[12], points[14], points[16]] = [shL, lm, le, shR, rm, re].map(put);
  return { points, w: 1.33 };
}

test("sixty poses, each with its own name, and arms of its own", () => {
  assert.equal(SHOT_POSES.length, 60);
  assert.equal(new Set(SHOT_POSES.map((p) => p.zh)).size, 60);
  assert.equal(new Set(SHOT_POSES.map((p) => p.en)).size, 60);
  const same: string[] = [];
  SHOT_POSES.forEach((a, i) => SHOT_POSES.slice(i + 1).forEach((b) => armsApart(a, b) < 12 && same.push(`${a.en} = ${b.en}`)));
  assert.deepEqual(same, []);
});
test("a pose held about right is right, in the mirror too; most others are wrong", () => {
  const r = dice(11);
  let wrong = 0;
  let maybe = 0;
  let took = 0;
  let of = 0;
  for (const p of SHOT_POSES) {
    for (let k = 0; k < 8; k++) {
      const v = verdict(body(p, 0.5, 25, r), p);
      if (v === "no") wrong++;
      if (v === "maybe") maybe++;
    }
    assert.equal(verdict(body(flip(p)), p), "yes", p.en);
    for (const q of SHOT_POSES) {
      if (Math.min(armsApart(p, q), armsApart(flip(p), q)) < 90) continue;
      of++;
      if (verdict(body(q, 0.5, 15, r), p) === "yes") took++;
    }
  }
  assert.equal(wrong, 0, "nobody within 25 degrees is called wrong");
  assert.ok(maybe / 480 < 0.05, `asked about ${maybe} of 480`);
  assert.ok(took / of < 0.06, `took ${took} of ${of} others for it`);
});
test("the line: everybody in it, one missing, one cut off, a stranger, the wrong order", () => {
  const line = randomLine(["a", "b", "c", "d"], int(5));
  const who = (i: number, at: number) => body(SHOT_POSES[line[i].pose], at, 10, dice(i + 2), 0.4);
  const say = (b: Body[]) => mark(b, line).map((m) => (m.seen ? (m.ok ? "ok" : "off") : "gone")).join(" ");
  assert.equal(say([who(2, 0.8), who(0, 0.2), who(3, 1.1), who(1, 0.5)]), "ok ok ok ok", "in whatever order they're found");
  for (let gone = 0; gone < 4; gone++) {
    const left = [0, 1, 2, 3].filter((i) => i !== gone);
    assert.equal(say(left.map((i, k) => who(i, 0.2 + k * 0.35))), [0, 1, 2, 3].map((i) => (i === gone ? "gone" : "ok")).join(" "));
  }
  const cut = who(3, 1.1);
  cut.points[0] = { ...cut.points[0], x: 1.4 };
  assert.equal(say([who(0, 0.2), who(1, 0.5), who(2, 0.8), cut]), "ok ok ok gone", "a head outside the picture isn't in it");
  assert.equal(say([]), "gone gone gone gone");
  const five = mark([who(0, 0.1), body({ la: [0, 0], ra: [0, 0] }, 0.3, 0, dice(2), 0.4), who(1, 0.5), who(2, 0.8), who(3, 1.1)], line);
  assert.equal(five.length, 4);
  assert.ok(five.every((m) => m.seen));
});
test("arms that point at the phone, or can't be made out: people decide", () => {
  const b = body(SHOT_POSES[0]);
  b.points[15] = { ...b.points[13] };
  b.points[14] = { ...b.points[14], v: 0.1 };
  assert.ok(off(b, SHOT_POSES[0]).bones < 3);
  assert.equal(verdict(b, SHOT_POSES[0]), "maybe");
  assert.deepEqual(mark([b], [{ pid: "a", pose: 0 }]), [{ seen: true, ok: true, sure: false }]);
});
test("points: one for being in it, one for the pose, three for all of them", () => {
  const pic = (s: string): Pic => [...s].map((c) => ({ seen: c !== "-", ok: c === "o", sure: true }));
  assert.equal(pointsOf(pic("ooo")), 9);
  assert.equal(pointsOf(pic("oox")), 5);
  assert.equal(pointsOf(pic("o-x")), 3);
  assert.equal(pointsOf(pic("---")), 0);
  assert.equal(all([]), false);
  assert.equal(scoreOf([pic("oo"), pic("oo"), pic("oo")]), mostOf(2));
  const line = (...p: string[]): Spot[] => p.map((pid) => ({ pid, pose: 0 }));
  const turns: Turn[] = [
    { squad: 0, line: line("a", "b", "c"), pics: [pic("ooo"), pic("oox"), pic("o--")], score: 16 },
    { squad: 1, line: line("d", "e"), pics: [pic("oo"), pic("oo"), pic("o-")], score: 16 },
  ];
  const s = standings([["a", "b", "c"], ["d", "e"]], turns);
  assert.deepEqual(s.map((x) => x.squad), [1, 0], "sixteen of 21 beats sixteen of 27");
  assert.deepEqual(losers(s), [0]);
  assert.deepEqual(losers(s.map((x) => ({ ...x, rate: 1 }))), [], "all level: nobody pays");
  const a = awards(turns);
  assert.deepEqual([a.full, a.star?.pid, a.star?.n, a.ghost?.pid], [3, "a", 3, "b"]);
});
test("squads, lines and moments", () => {
  assert.deepEqual([4, 6, 11, 20].map((n) => squadsFor(n)), [{ min: 2, max: 2 }, { min: 2, max: 3 }, { min: 3, max: 4 }, { min: 4, max: 4 }]);
  for (let n = 4; n <= 20; n++)
    for (let k = 1; k < 6; k++) {
      const s = split(Array.from({ length: n }, (_, i) => String(i)), k, int(n * k));
      assert.ok(s.length >= 2 && s.length <= 4 && s.every((q) => q.length >= 2 && q.length <= 5), `${n} in ${k}`);
    }
  for (let k = 1; k < 60; k++) {
    const line = randomLine(["a", "b", "c", "d", "e"], int(k), [1, 2, 3]);
    assert.equal(new Set(line.map((s) => s.pose)).size, 5);
    assert.ok(line.every((s) => SHOT_POSES[s.pose]));
    const m = moments(dice(k));
    assert.equal(m.length, PICS);
    assert.ok(m[0] >= 2000 && m[1] - m[0] > 1200 && m[2] - m[1] > 1200 && m[2] + PATIENCE < SHOOT_MS, m.join(" "));
  }
  assert.deepEqual(move([{ pid: "a", pose: 1 }, { pid: "b", pose: 2 }], 0, 1).map((s) => s.pid), ["b", "a"]);
  assert.deepEqual(move([{ pid: "a", pose: 1 }], 0, 1).map((s) => s.pid), ["a"]);
});
test("a phone whipped round takes no picture, one that stands still is told, one without the sensor just goes on", () => {
  const m = mover();
  assert.equal(m.now(100), "ok");
  const run = (from: number, to: number, rot: number, acc: number) => {
    for (let t = from; t <= to; t += 16) m.feed(t, rot, acc);
    return m.now(to);
  };
  assert.equal(run(1000, 3000, 35, 1.2), "ok", "carried about");
  assert.equal(run(3000, 3600, 220, 3), "fast");
  assert.equal(run(3600, 4600, 30, 1), "ok");
  assert.equal(run(4600, 4600 + STILL_MS + 900, 1, 0.05), "still");
  m.nudged(8200);
  assert.equal(m.now(8200), "ok");
});

test("everybody is told what to do, in both languages: whose turn it is, who picks, who holds the phone", () => {
  const width = (x: string) => [...x].reduce((n, c) => n + (c > "\u2e80" ? 2 : 1), 0);
  for (const zh of [true, false])
    for (const still of [true, false]) {
      for (const k of [0, 1]) {
        const { title, does } = firstJob(k, still, zh);
        assert.ok(title && does.length === 3, "three things each before the first turn");
        for (const d of does) assert.ok(width(d) <= (zh ? 17 : 23), `two squads side by side on a phone: ${d}`);
      }
      assert.ok(firstJob(2, still, zh).does.length, "a third squad isn't left standing");
      for (const cue of ["voice", "music", null] as const) {
        const steps = holdSteps(zh ? "蓝队" : "Blue", still, cue, zh);
        assert.equal(steps.length, 3);
        assert.ok(/蓝队|Blue/.test(steps[0]), "which way to turn the phone");
        assert.equal(/开拍|Action/.test(steps[2]), cue === "voice", "the word it says when it starts, if it can say it");
        assert.equal(/音乐|music/.test(steps[2]), cue === "music", "no music to wait for with the sound off");
        assert.equal(/横着走|sideways/.test(steps[2]), !still, "on the spot nobody is told to walk");
        const note = holdNote(still, cue, zh);
        assert.equal(/喊你|嘀嘀|tells you off|beeps/.test(note), !!cue, "nothing hurries them with the sound off");
        assert.ok(!cue || /停着不转|stop turning/.test(note) === still, "on the spot it is the turning that mustn't stop");
      }
      assert.equal(waitSteps(still, zh).length, 3);
      assert.ok(nextSay(still, zh));
    }
  for (const lang of ["zh", "en"] as const) assert.ok(/10/.test(LOOK_AWAY[lang]) && HOW_TO_PICK[lang], "and why the squad that is up looks away");
  assert.deepEqual([othersSay(0, 2, true), othersSay(1, 2, true), othersSay(1, 3, true)], ["蓝队", "红队", "别的队"]);
  assert.deepEqual([nextTurnSay(1, 2, true), nextTurnSay(1, 2, false), nextTurnSay(2, 3, false)], ["下一轮：蓝队追，红队拿手机", "Next: Blue runs, Red films", "Next: Yellow runs, the others film"]);
  const row = (n: number, zh: boolean) => Array.from({ length: n }, (_, i) => placeSay(i, n, zh));
  assert.deepEqual(row(2, true), ["左边", "右边"]);
  assert.deepEqual(row(3, true), ["左边", "中间", "右边"]);
  assert.deepEqual(row(5, true), ["最左边", "左边第 2 个", "中间", "右边第 2 个", "最右边"]);
  assert.deepEqual(row(4, false), ["on the far left", "second from the left", "second from the right", "on the far right"]);
  for (let n = 1; n < 6; n++) for (const zh of [true, false]) assert.equal(new Set(row(n, zh)).size, n, "no two share a place");
});

/* ---------------------------------------------------------------- out loud */
test("what it says is recorded, in both languages: every line once, none over another, and each squad by its own name", () => {
  for (const lang of ["zh", "en"] as const) {
    const { file, lines } = VOICE[lang];
    assert.deepEqual(Object.keys(lines), Object.keys(WORDS), "the words changed: record them (scripts/shot_voices.ts)");
    const mp3 = readFileSync(new URL(`../public${file}`, import.meta.url));
    // (56 kbit/s all along)
    const long = (mp3.length * 8) / 56_000;
    let end = 0;
    for (const [id, [from, secs]] of Object.entries(lines)) {
      assert.ok(from >= end + 0.05, `${lang} ${id} starts before the last one is over`);
      assert.ok(secs > 0.5 && secs < 5, `${lang} ${id} takes ${secs}s: people are running`);
      end = from + secs;
    }
    assert.ok(end < long && end > long - 2, `${file} is ${long.toFixed(1)}s, its lines end at ${end.toFixed(1)}s`);
    SQUADS.forEach((s, i) => {
      for (const id of ["away", "look", "ready", "win"]) assert.ok(WORDS[`${id}${i}`][lang].includes(s[lang]), `${id}${i} calls ${s[lang]}`);
    });
  }
  // (the holder waits for this word: say.ts promises it)
  for (const id of ["go1", "go2", "goStill"]) assert.ok(WORDS[id].zh.startsWith("开拍") && WORDS[id].en.startsWith("Action!"), id);
});

test("what it says of the three pictures is never more than it knows", () => {
  const [o, x, gone, hm] = [
    { seen: true, ok: true, sure: true },
    { seen: true, ok: false, sure: true },
    { seen: false, ok: false, sure: true },
    { seen: true, ok: true, sure: false },
  ];
  assert.equal(remark([[hm, hm], [hm, hm], [hm, hm]]), null, "it couldn't look, or couldn't tell");
  assert.equal(remark([[gone, gone], [gone, gone], [gone, gone]]), "none");
  assert.equal(remark([[o, o], [o, o], [o, o]]), "all");
  assert.equal(remark([[o, o], [o, hm], [o, o]]), "full", "one of them is for people to decide: not three out of three yet");
  assert.equal(remark([[o, gone], [o, o], [gone, gone]]), "full");
  assert.equal(remark([[o, gone], [o, x], [o, x]]), "some");
  assert.equal(remark([[hm, hm], [o, gone], [o, x]]), "some", "the first couldn't be looked at: no cheer for it");
  assert.equal(remark([[o, x], [x, o], [x, x]]), "poses");
});

/* ---------------------------------------------------------------- at a table */
const NAMES = ["Ana", "Bo", "Cy", "Dee", "Eli"];
function table(n: number, set: object = {}) {
  let clock = 1_000_000;
  const eng = new RoomEngine(freshRoom("ABCD", clock), { now: () => clock, rand: dice(99) });
  const events: RoomEvent[] = [];
  const keep = () => void events.push(...eng.flush().events);
  const ids = NAMES.slice(0, n).map((x) => x.toLowerCase());
  ids.forEach((id, i) => assert.equal(eng.hello(id, NAMES[i], i === 0), null));
  const act = (pid: string, a: Action) => (eng.act(pid, a), keep());
  const at = (ms: number) => {
    const to = clock + ms;
    while (clock < to) {
      clock = Math.min(to, clock + 50);
      eng.due();
    }
    keep();
  };
  const g = (pid: string, x: string, more: object = {}) => act(pid, { a: "g", g: { x, ...more } } as Action);
  const view = (pid = "ana") => eng.view(pid).game as ShotView;
  act("ana", { a: "start", game: "shot" });
  g("ana", "set", set);
  const sides = () => ({ up: view().squads[view().up], rivals: ids.filter((p) => !view().squads[view().up].includes(p)) });
  /** a whole turn, with these marks: o right, x wrong, - not in it */
  const turn = (how: string) => {
    const { rivals } = sides();
    g(rivals[0], "show");
    at(10_100);
    for (let i = 0; i < 4; i++) g(rivals[0], "snap");
    assert.equal(view().snaps, 3);
    g(rivals[0], "shot");
    const line = view().line!;
    g(rivals[0], "marks", { marks: [0, 1, 2].map(() => line.map((_, i) => ({ seen: how[i % how.length] !== "-", ok: how[i % how.length] === "o", sure: true }))) });
    g(rivals[0], "ok");
  };
  const penalties = () => events.filter((e): e is PenaltyEvent => e.k === "penalty");
  return { eng, act, ids, g, at, view, sides, turn, penalties };
}
test("the squad that is up isn't told what it is being given; the others set it", () => {
  const t = table(4);
  t.g("bo", "go");
  assert.equal(t.view().phase, "ready", "only the host starts");
  t.g("ana", "go");
  const { up, rivals } = t.sides();
  assert.equal(t.view(up[0]).phase, "arrange");
  for (const p of up) assert.equal(t.view(p).line, null);
  assert.equal((t.eng.view(null as unknown as string).game as ShotView).line, null, "nor the big screen in front of them");
  const line = t.view(rivals[0]).line!;
  assert.deepEqual(line.map((l) => l.pid).sort(), [...up].sort());
  t.g(up[0], "pose", { i: 0, pose: 7 });
  t.g(up[0], "show");
  assert.deepEqual(t.view(rivals[0]).line, line, "they can't touch it");
  t.g(rivals[0], "pose", { i: 0, pose: 7 });
  t.g(rivals[0], "pose", { i: 0, pose: 999 });
  t.g(rivals[1], "move", { pid: line[0].pid, by: 1 });
  assert.deepEqual(t.view(rivals[0]).line![1], { pid: line[0].pid, pose: 7 });
  t.g(rivals[1], "show");
  assert.equal(t.view().cam, rivals[1]);
  assert.equal(t.view(up[0]).line!.length, 2, "now they see it");
  t.g(rivals[1], "back");
  assert.equal(t.view(up[0]).line, null);
  assert.equal(t.view().phase, "arrange");
});
test("a whole game: marks, points, who pays, and again", () => {
  const t = table(4);
  t.g("ana", "go");
  const first = t.sides().up;
  t.turn("oo");
  assert.equal(t.view().phase, "board");
  assert.equal(t.view().turns[0].score, 21);
  t.at(15_100);
  assert.equal(t.view().phase, "arrange", "the next squad, by itself");
  const second = t.sides().up;
  assert.notDeepEqual(first, second);
  t.turn("o-");
  const v = t.view();
  assert.equal(v.phase, "end");
  assert.equal(v.turns[1].score, 6);
  assert.equal(v.awards!.full, 3);
  t.at(5000);
  assert.deepEqual(t.penalties().map((p) => [...p.who].sort()), [[...second].sort()]);
  t.g("ana", "again");
  assert.equal(t.view().phase, "arrange");
  assert.equal(t.view().turns.length, 0);
});
test("a camera that goes quiet, marks that aren't marks, and people who leave", () => {
  const t = table(5, { rounds: 2, still: true });
  assert.equal(t.view().still, true);
  t.g("ana", "go");
  const { rivals } = t.sides();
  t.g(rivals[0], "show");
  t.at(10_100 + 20_000 + 12_100);
  assert.equal(t.view().phase, "judge", "people judge");
  assert.ok(t.view().marks!.flat().every((m) => !m.sure));
  const was = t.view().marks;
  for (const marks of ["x", [], [[], [], []], [1, 2, 3], null]) t.g(rivals[0], "marks", { marks });
  assert.deepEqual(t.view().marks, was);
  t.g(rivals[0], "marks", { marks: was!.map((p) => p.map(() => ({ seen: false, ok: true, sure: true }))) });
  assert.ok(t.view().marks!.flat().every((m) => !m.seen && !m.ok), "nobody is right who isn't there");
  t.g(t.sides().up.find((p) => p !== "ana") ?? "nobody", "ok");
  assert.equal(t.view().phase, "judge");
  t.g("ana", "ok");
  assert.equal(t.view().phase, "board");
  t.g("ana", "next");
  const gone = t.ids.find((p) => p !== "ana" && t.view().squads.some((s) => s.length > 2 && s.includes(p)))!;
  t.act("ana", { a: "kick", pid: gone });
  assert.ok(t.view().squads.every((s) => !s.includes(gone)));
  assert.notEqual(t.view().phase, "ready", "one fewer and it goes on");
});
console.log(`${ran} passed`);
