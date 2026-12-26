/*
 * 闹一闹 at an online table (src/shared/loud.ts, engine/room.ts): lines, voices, 打碟's sounds, moods, and the host's word on them;
 * which screen has them (src/online/onTv.ts); that every voice, face and picture they name is there. Run with `npx tsx tests/loud.test.ts`
 */
import { existsSync, statSync } from "node:fs";
import { SFX, SFX_TIMES } from "../src/shared/dj/sfx";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import { FEEL_NAMES, FEELS, LOUD, READY, STYLE_NAMES, STYLES, VOICED, voiceUrl } from "../src/shared/loud";
import type { Action, RoomEvent, RoomView } from "../src/shared/protocol";
import { hasNoise, isTv, onTv } from "../src/online/onTv";
import { LASTS } from "../src/online/loud/lasts";
import { ACTS, CHANGED } from "../src/online/table/feel";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

let now = 1_000_000;
const table = () => {
  const room = new RoomEngine(freshRoom("ABCD", now), { now: () => now, rand: () => 0.4 });
  for (const [i, n] of ["Amy", "Ben", "Cat"].entries()) room.hello(`p${i}`, n, i === 0);
  room.flush();
  /** what comes of it, for everybody */
  const does = (pid: string, a: Action): RoomEvent[] => {
    now += 1;
    room.act(pid, a);
    return room.flush().events;
  };
  return { room, does, view: (pid = "p0") => room.view(pid) as RoomView };
};
const wait = (ms: number) => (now += ms);

/* ---------- lines ---------- */
{
  const t = table();
  const [e] = t.does("p1", { a: "loud", s: "fire", t: "  今晚不醉不归  " });
  ok(e?.k === "loud" && e.pid === "p1" && e.s === "fire" && e.t === "今晚不醉不归", "somebody's own words fly in the style they picked");
  ok(!t.does("p1", { a: "loud", t: "again" }).length, "…and not another in the same breath");
  ok(t.does("p2", { a: "loud", t: "me too" }).length === 1, "…though somebody else's may come");
  wait(LOUD.gapMs);
  const [long] = t.does("p1", { a: "loud", t: "长".repeat(60) });
  ok(long?.k === "loud" && [...long.t!].length === LOUD.chars, `at most ${LOUD.chars} characters`);
  ok(long?.k === "loud" && long.s === "plain", "no style: a plain one");
  wait(LOUD.gapMs);
  ok(!t.does("p1", { a: "loud", t: "   " }).length && !t.does("p1", { a: "loud" } as Action).length, "nothing said, nothing flies");
  const [ready] = t.does("p1", { a: "loud", s: "nonsense" as never, r: [READY[1].id, 2] });
  ok(ready?.k === "loud" && ready.r?.[0] === READY[1].id && ready.r[1] === 2 && ready.t === undefined && ready.s === "plain", "a ready line goes by its place, so everybody reads it in their own language; a style nobody knows is a plain one");
  wait(LOUD.gapMs);
  ok(!t.does("p1", { a: "loud", r: [READY[0].id, 99] }).length && !t.does("p1", { a: "loud", r: ["nope", 0] }).length, "a ready line that isn't there is nothing");
  const [rude] = t.does("p1", { a: "loud", t: "fuck" });
  ok(!rude || (rude.k === "loud" && !/fuck/i.test(rude.t ?? "")), "words nobody wants on a TV don't get there");
}

/* ---------- voices and sounds ---------- */
{
  const t = table();
  const v = VOICED[0];
  const [e] = t.does("p1", { a: "loud", v: v.id });
  ok(e?.k === "loud" && e.v === v.id && e.s === v.style && e.at! > now, "a voiced line is said by everybody's clock, a moment from now");
  ok(!t.does("p2", { a: "loud", v: v.id }).length, "the same voice isn't said over itself");
  ok(t.does("p2", { a: "loud", v: VOICED[1].id }).length === 1, "…another may be");
  wait(LOUD.gapMs);
  ok(!t.does("p1", { a: "loud", t: "too soon" }).length, "whoever has just had a voice waits for it to be over");
  wait(LOUD.voiceMs);
  const [x] = t.does("p1", { a: "sound", i: 3 });
  ok(x?.k === "fx" && x.fx === "sfx" && x.data![0] === 3 && x.data![1] > now, "one of 打碟's sounds, in 打碟's own shape");
  ok(!t.does("p2", { a: "sound", i: 3 }).length, "the same sound isn't played over itself");
  wait(SFX_TIMES.roomGapMs + 1);
  ok(t.does("p2", { a: "sound", i: 3 }).length === 1, "…a moment later it may be");
  ok(!t.does("p0", { a: "sound", i: SFX.length }).length && !t.does("p0", { a: "sound", i: -1 }).length && !t.does("p0", { a: "sound", i: 1.5 }).length, "a sound that isn't there is nothing");
}

/* ---------- moods ---------- */
{
  const t = table();
  const [e] = t.does("p1", { a: "feel", f: "rage" });
  const seat = () => t.view("p2").seats.find((s) => s.id === "p1")!;
  ok(e?.k === "feel" && e.f === "rage" && seat().feel?.f === "rage" && seat().feel!.until > now, "a mood is on their seat, for everybody");
  t.does("p1", { a: "feel", f: null });
  ok(!seat().feel, "…and off again when they take it off");
  wait(LOUD.feelGapMs);
  t.does("p1", { a: "feel", f: "stone" });
  wait(LOUD.feelMs + 1);
  ok(!seat().feel, "…or when its time is up");
  ok(!t.does("p1", { a: "feel", f: "nope" as never }).length && !seat().feel, "a mood nobody knows is none");
}

/* ---------- the host's word ---------- */
{
  const t = table();
  t.does("p1", { a: "hush", on: true });
  ok(!t.view().hush, "a guest can't turn it all off");
  t.does("p0", { a: "hush", on: true });
  ok(t.view("p2").hush === true, "the host can, and every phone knows");
  ok(!t.does("p1", { a: "loud", t: "hi" }).length && !t.does("p1", { a: "loud", v: VOICED[2].id }).length && !t.does("p1", { a: "sound", i: 1 }).length, "…then nothing flies and nothing sounds");
  ok(t.does("p1", { a: "feel", f: "cry" }).length === 1, "…moods still do");
  t.does("p0", { a: "hush", on: false });
  ok(!t.view().hush && t.does("p1", { a: "loud", t: "hi" }).length === 1, "…until the host turns it on again");
}

/* ---------- which screen ---------- */
{
  const seat = (id: string, watch = false, on = true) => ({ id, name: id, on, watch }) as RoomView["seats"][number];
  const room = (over: Partial<RoomView>) => ({ code: "ABCD", host: "p0", screens: 0, seats: [seat("p0"), seat("p1"), seat("p2")], game: null, ...over }) as RoomView;
  ok(["p0", "p1"].every((p) => hasNoise(room({}), p)), "no TV: it is on everybody's phone");
  ok(["p0", "p1"].every((p) => !hasNoise(room({ screens: 1 }), p)), "a TV: on none of the phones");
  const mirrored = room({ seats: [seat("p0"), seat("p1", true), seat("p2")] });
  ok(onTv(mirrored) && hasNoise(mirrored, "p1") && isTv(mirrored, "p1") && !hasNoise(mirrored, "p0") && !hasNoise(mirrored, "p2"), "a phone that is the TV: on that one, and on no other");
  const hostWatches = room({ seats: [seat("p0", true), seat("p1")] });
  ok(hasNoise(hostWatches, "p0") && !isTv(hostWatches, "p0"), "the host's own phone mirrored: it has it, though its picture stays the host's");
  ok(!onTv(room({ seats: [seat("p0"), seat("p1", true, false)] })), "a TV phone that has gone is no TV");
}

/* ---------- everything they name is there ---------- */
for (const v of VOICED)
  for (const lang of ["zh", "en"] as const) {
    const f = `public${voiceUrl(v.id, lang)}`;
    if (!existsSync(f) || statSync(f).size < 3000) ok(false, `${f} is there`);
    if (!(LASTS[v.id]?.[lang] > 0.3)) ok(false, `${v.id} (${lang}): how long it lasts is known`);
  }
ok(new Set(VOICED.map((v) => v.id)).size === VOICED.length && VOICED.every((v) => existsSync(`public/art/v1/thumb/${v.toy}.webp`)), `${VOICED.length} voiced lines, each with its toy`);
ok(READY.every((g) => g.lines.length >= 4 && g.lines.every((l) => l.zh && l.en)) && new Set(READY.map((g) => g.id)).size === READY.length, "ready lines in both languages");
ok(STYLES.every((s) => STYLE_NAMES[s].zh && STYLE_NAMES[s].en), "every style has its name");
ok(FEELS.every((f) => FEEL_NAMES[f].zh && FEEL_NAMES[f].en && ACTS[f] && existsSync(`public/art/v1/guest/face-${f}.webp`)), `${FEELS.length} moods: a name, a face, and what a 公仔 does`);
ok(
  CHANGED.every((f) => existsSync(`public/art/v1/guest/body-${f}.webp`) && existsSync(`public/art/v1/guest/arm-${f}.webp`) && existsSync(`public/art/undercover/v1/arm/${f}.webp`) && ["rest", "wow", "up"].every((p) => existsSync(`public/art/v1/truth/${f}-${p}.webp`))),
  "a mood that turns their colour has the body, and the arms of every game that draws its own",
);

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
