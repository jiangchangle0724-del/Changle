/*
 * 零点节目 (shared/eve.ts, and the table's side of it): what comes after midnight at a table on New Year's Eve, step by step.
 * Run with `npx tsx tests/eve.test.ts`
 */
import { existsSync, readFileSync } from "node:fs";
import { eveKey, FILM_MOST, LAMP_CHARS, stepAfter, STEP_IN_MS, TEST_IN_MS, type EveData } from "../src/shared/eve";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import type { Action, RoomEvent, RoomView } from "../src/shared/protocol";
import { VIDEOS } from "../src/online/eve/sing";
import { lineAt, WORDS, WORDS_IN_S, WORDS_S } from "../src/online/eve/words";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

/** Vancouver's midnight, UTC-7 all year */
const MIDNIGHT = Date.UTC(2027, 0, 1, 7);
const H = 3600_000;
function party(from: number, n = 3, screens = 1) {
  let clock = from;
  const eng = new RoomEngine(freshRoom("NYE1", clock), { now: () => clock, rand: () => 0.5 });
  const events: RoomEvent[] = [];
  const take = () => events.push(...eng.flush().events);
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  ids.forEach((id, i) => eng.hello(id, `P${i}`, i === 0));
  if (screens) eng.setScreens(screens);
  take();
  return {
    eng,
    ids,
    events,
    at: (t: number) => void (clock = t),
    now: () => clock,
    act: (pid: string, a: Action) => (eng.act(pid, a), take()),
    tv: (a: Record<string, unknown>) => (eng.screenEve(a, "tv-1"), take()),
    view: (pid: string): RoomView => eng.view(pid),
    show: () => eng.d.eve?.show,
    fires: () => events.filter((e): e is Extract<RoomEvent, { k: "fire" }> => e.k === "fire"),
  };
}

// which nights there is a program
ok(eveKey(MIDNIGHT - 40 * H) === "nye2027" && eveKey(MIDNIGHT + 5 * H) === "nye2027", "from the evening before New Year's Eve till the morning after");
ok(eveKey(Date.UTC(2026, 6, 1)) === null && eveKey(Date.UTC(2027, 1, 6)) === null, "none in July, nor at 除夕");

// what comes after what
const e = (o: Partial<EveData>): EveData => ({ lamps: {}, ...o });
const walk = (d: EveData, tv: boolean) => {
  const out = [];
  for (let s = stepAfter("sky", d, tv); s; s = stepAfter(s, d, tv)) out.push(s);
  return out.join(" ");
};
ok(walk(e({ lamps: { a: { t: "x" } }, has: { film: 90 } }), true) === "lamps film toast sing bye", "wishes, the film (its words are in it), a glass, the song, a picture");
ok(walk(e({}), true) === "words toast sing bye", "no wishes and no film: the words come by themselves");
ok(walk(e({ lamps: { a: { t: "x" } }, has: { film: 90, sing: true } }), false) === "lamps words toast bye", "no big screen: neither its film nor the song");

// wishes
{
  const t = party(MIDNIGHT - 3 * H);
  t.act("p1", { a: "lamp", t: "  身体  健康 " });
  ok(t.view("p1").eve?.lamps[0]?.t === "身体 健康", "a wish is on this phone's own lantern");
  const seen = t.view("p2").eve?.lamps[0];
  ok(seen?.id === "p1" && seen.t === undefined, "nobody else sees what it says, only that there is one");
  t.act("p2", { a: "lamp", t: "x".repeat(80) });
  ok(t.view("p2").eve?.lamps.find((l) => l.id === "p2")?.t?.length === LAMP_CHARS, "as long as fits on a lantern");
  t.act("p2", { a: "lamp", up: true });
  ok(!t.view("p2").eve?.lamps.some((l) => l.up), "none goes up before its time");
  t.act("p2", { a: "lamp", t: "" });
  ok(t.view("p1").eve?.lamps.length === 1, "never mind: wiped off");
  const july = party(Date.UTC(2026, 6, 1));
  july.act("p1", { a: "lamp", t: "x" });
  ok(!july.eng.d.eve && !july.view("p1").eve, "no lanterns in July");
}

// the night itself: the host's phone says when
{
  const t = party(MIDNIGHT - 10 * 60_000);
  t.act("p1", { a: "lamp", t: "发财" });
  t.act("p2", { a: "lamp", t: "少加班" });
  t.tv({ has: { film: 95.4, sing: true } });
  ok(t.view("p0").eve?.has?.film === 95 && t.view("p0").eve?.has?.sing === true, "the host sees what the big screen has ready");
  t.tv({ has: { film: FILM_MOST * 9 } });
  ok(t.view("p0").eve?.has?.film === FILM_MOST, "a number no film has is cut down to one it could");
  t.tv({ has: null });
  ok(!t.view("p0").eve?.has?.film && !t.view("p0").eve?.has?.sing, "and when it hasn't any more");
  t.tv({ has: { film: 95 } });
  t.at(MIDNIGHT - 61_000);
  t.act("p1", { a: "eve", key: "nye2027", at: MIDNIGHT });
  ok(!t.show(), "a guest's phone doesn't start it");
  t.act("p0", { a: "eve", key: "nye2027", at: MIDNIGHT });
  ok(t.show()?.step === "sky" && t.show()?.at === MIDNIGHT && !t.show()?.test, "a minute before, the host's does");
  ok(t.fires().length === 1 && t.fires()[0].eve === "nye2027" && t.fires()[0].at === MIDNIGHT, "every screen is told of the midnight");
  t.at(MIDNIGHT - 50_000);
  t.tv({ key: "nye2027", at: MIDNIGHT + 40 });
  ok(t.fires().length === 1, "the big screen says it too, a moment apart: once is enough");
  const sky = t.show()!.n;
  t.at(MIDNIGHT + 30_000);
  t.act("p1", { a: "fire", say: "toast" });
  ok(t.fires().length === 1, "nobody else's celebration comes over it");
  t.tv({ done: sky - 1 });
  ok(t.show()?.step === "sky", "a word about another step changes nothing");
  t.tv({ done: sky });
  ok(t.show()?.step === "lamps" && t.show()!.at === t.now() + STEP_IN_MS, "the fireworks are over: the lanterns");
  t.tv({ done: sky });
  ok(t.show()?.step === "lamps", "said twice, it goes on once");
  t.act("p1", { a: "lamp", up: true });
  ok(t.view("p2").eve?.lamps.find((l) => l.id === "p1")?.t === "发财" && t.events.some((x) => x.k === "lamp" && x.pid === "p1"), "let go, everybody reads it");
  t.act("p1", { a: "lamp", t: "changed" });
  ok(t.view("p2").eve?.lamps.find((l) => l.id === "p1")?.t === "发财", "and it can't be written again");
  t.tv({ rest: true });
  ok(t.view("p0").eve?.lamps.every((l) => l.up && l.t), "the last ones go together");
  t.tv({ done: t.show()!.n });
  ok(t.show()?.step === "film", "then the film");
  t.act("p1", { a: "show", go: "next" });
  ok(t.show()?.step === "film", "a guest can't move it on");
  t.act("p0", { a: "show", go: "next", n: t.show()!.n });
  ok(t.show()?.step === "toast", "the host can");
  const toast = t.fires().at(-1)!;
  ok(toast.say === "toast" && toast.over === true && toast.at > t.now(), "and every screen counts down to a glass");
  t.tv({ done: t.show()!.n });
  ok(t.show()?.step === "sing", "then the song");
  t.act("p0", { a: "show", song: "music" });
  ok(t.view("p1").eve?.song === "music" && t.show()?.step === "sing", "the karaoke one, if the host says so");
  t.tv({ done: t.show()!.n });
  ok(t.show()?.step === "bye", "then a picture together");
  t.act("p0", { a: "show", go: "next" });
  ok(!t.show() && t.view("p1").eve?.lamps.length === 2, "and it is over");
  t.at(MIDNIGHT + 5 * 60_000);
  t.act("p0", { a: "show", go: "sing" });
  ok(t.show()?.step === "sing" && !t.show()?.test, "one part again, if they like");
  t.act("p0", { a: "show", go: "stop" });
  ok(!t.show(), "or no more of it");
}

// tried out beforehand
{
  const t = party(MIDNIGHT - 30 * H);
  t.act("p1", { a: "lamp", t: "发财" });
  t.act("p1", { a: "show", go: "test" });
  ok(!t.show(), "only the host tries it out");
  t.act("p0", { a: "show", go: "test" });
  ok(t.show()?.test && t.show()?.at === t.now() + TEST_IN_MS && t.fires()[0]?.test, "from ten seconds before, and it says it is a try");
  t.act("p0", { a: "show", go: "next" });
  t.act("p1", { a: "lamp", up: true });
  ok(t.eng.d.eve?.lamps.p1.up, "the lanterns go up in it");
  t.act("p0", { a: "show", go: "stop" });
  ok(t.eng.d.eve?.lamps.p1.t === "发财" && !t.eng.d.eve.lamps.p1.up, "and are back for the real one");
  t.at(MIDNIGHT - 60_000);
  t.act("p0", { a: "show", go: "test" });
  t.act("p0", { a: "eve", key: "nye2027", at: MIDNIGHT });
  ok(t.show()?.step === "sky" && !t.show()?.test && t.show()?.at === MIDNIGHT, "the real one takes over from a try");
}

// the host's phone is asleep; a phone on another country's time; the decks
{
  const t = party(MIDNIGHT - 16 * H);
  const beijing = Date.UTC(2026, 11, 31, 16);
  t.at(beijing - 30_000);
  t.act("p0", { a: "eve", key: "nye2027", at: beijing });
  ok(t.show()?.at === beijing, "a host's phone on Beijing's time turns the year in the morning");
  t.act("p0", { a: "show", go: "stop" });
  t.at(MIDNIGHT - 50_000);
  t.tv({ key: "nye2027", at: MIDNIGHT });
  ok(t.show()?.at === MIDNIGHT && !t.show()?.test, "and the big screen still has this one, by itself");
  const dj = party(MIDNIGHT - 60_000);
  dj.act("p0", { a: "start", game: "dj" });
  dj.act("p0", { a: "eve", key: "nye2027", at: MIDNIGHT });
  dj.act("p0", { a: "show", go: "test" });
  ok(!dj.show(), "打碟 has a countdown of its own");
}
// 除夕 keeps what it had
{
  const cny = Date.UTC(2027, 1, 6, 7);
  const t = party(cny - 12_000);
  t.act("p0", { a: "eve", key: "cny2027", at: cny });
  ok(t.fires().length === 1 && !t.show(), "除夕: the countdown and the fireworks, as before");
}

// the words, and what the big screen plays
ok(WORDS.every((w) => w.zh && w.en && w.s >= 3 && [...w.zh].length / w.s < 6), "the words: both languages, time to read each");
ok(lineAt(0) === -1 && lineAt(WORDS_IN_S + 0.1) === 0 && lineAt(WORDS_S - 0.1) === WORDS.length - 1 && lineAt(WORDS_S + 1) === -1, "one after another, and then none");
ok(Object.values(VIDEOS).every((l) => l.length > 1 && l.every((v) => /^[\w-]{11}$/.test(v))), "the song: more than one video of it each way");
const here = (p: string) => new URL(`../${p}`, import.meta.url);
const songs = [...readFileSync(here("src/online/fire/music.ts"), "utf8").matchAll(/"(\/sounds\/[^"]+)"/g)].map((m) => m[1]);
ok(songs.every((s) => existsSync(here(`public${s}`))), "its own music is here");

console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
