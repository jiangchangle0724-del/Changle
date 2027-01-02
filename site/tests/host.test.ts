/*
 * Whose table it is, and what the host may say about the noise at it (src/shared/engine/room.ts). Run with `npx tsx tests/host.test.ts`
 * Steve, 2027-01-01: 「我这个号有绝对的权限，如果我不是房主后，我可以抢回来。 并且in general 房主也可以去禁言某个玩家比如不让他发弹幕音效之类的。房主也可以完全禁止音效。」
 *  1. The site owner takes any table he sits at; nobody else can, no host mutes him or asks him to leave, and no vote sends him off. The TV doesn't say who he is.
 *  2. 禁言: nothing but noise goes, all of it, however it is sent, and it stays when they get up and sit down again; their table, and they may speak.
 *  3. Lines and sounds are off separately, in every game, 打碟 and its big screen too; only for the host to say.
 */
import { existsSync, readFileSync } from "node:fs";
import { refused } from "../src/online/shh";
import { freshRoom, RoomEngine, type RoomData } from "../src/shared/engine/room";
import { LOUD, VOICED } from "../src/shared/loud";
import { GAME_NOISE, NOISE, ONLINE_GAMES, type Action, type GameId, type RoomEvent } from "../src/shared/protocol";

let failed = 0;
const ok = (cond: unknown, name: string) => {
  if (cond) console.log("ok  ", name);
  else {
    failed++;
    console.log("FAIL", name);
  }
};

let now = 1_800_000_000_000;
const wait = (ms: number) => (now += ms);
function table(people = ["Amy", "Ben", "Cat", "Dan"], stored?: Partial<RoomData>) {
  const eng = new RoomEngine({ ...freshRoom("ABCD", now), ...stored }, { now: () => now, rand: () => 0.4 });
  people.forEach((n, i) => eng.hello(`p${i}`, n, i === 0));
  eng.flush();
  const does = (pid: string, a: Action): RoomEvent[] => {
    now += 400;
    eng.act(pid, a);
    return eng.flush().events;
  };
  const view = (pid: string) => JSON.parse(eng.views()(pid)) as ReturnType<RoomEngine["view"]>;
  const seat = (pid: string) => view("p3").seats.find((s) => s.id === pid)!;
  return { eng, does, view, seat };
}
/** one of everything that is only noise, by this seat */
const noises = (pid: string): Action[] => [
  { a: "react", r: "haha" },
  { a: "loud", t: "hello" },
  { a: "loud", v: VOICED[0].id },
  { a: "sound", i: 3 },
  { a: "feel", f: "rage" },
  { a: "fire", say: "toast" },
  { a: "spark", x: 0.5, y: 0.5 },
  { a: "poke", pid: pid === "p0" ? "p1" : "p0" },
];

/* ---------- 1. the site owner ---------- */
{
  const t = table();
  t.eng.setOwner("p2", true);
  t.eng.flush();
  ok(t.view("p2").boss === true && ["p0", "p1", "p3"].every((p) => !("boss" in t.view(p))), "he alone is told that the table is his when he likes");
  ok(["p0", "p1", "p3"].every((p) => JSON.stringify(t.view(p).above) === '["p2"]') && !("above" in t.view("p2")), "the others' phones are told whom nobody sends off");
  ok(!JSON.stringify(t.view("tv")).match(/owner|boss|above/) && !JSON.stringify(t.view("p1")).match(/owner|boss/), "no big screen hears who he is");
  t.does("p0", { a: "kick", pid: "p2" });
  t.does("p0", { a: "quiet", pid: "p2", on: true });
  ok(t.seat("p2") && !t.seat("p2").quiet, "no host asks him to leave, or to be quiet");
  ok(!t.does("p1", { a: "vote", pid: "p2" }).length && !t.view("p0").vote, "and nobody has the table vote on him");
  ok(t.does("p2", { a: "vote", pid: "p1" }).some((e) => e.k === "vote") && t.view("p0").vote?.who === "p1", "he can have it vote on somebody else, as anybody can");
  for (const p of ["p0", "p3"]) t.does(p, { a: "ballot", n: t.view(p).vote!.n, yes: false });
  ok(!t.view("p0").vote && t.seat("p1"), "...and the table says no");
  ok(!t.does("p1", { a: "takeHost" }).length && t.view("p1").host === "p0", "somebody else asking for the table gets nothing");
  const said = t.does("p2", { a: "takeHost" });
  ok(t.view("p0").host === "p2" && said.some((e) => e.k === "host" && e.pid === "p2"), "he asks for it, and every phone hears that it is his");
  ok(!t.does("p2", { a: "takeHost" }).length, "asking again changes nothing");
  t.does("p2", { a: "makeHost", pid: "p1" });
  ok(t.view("p0").host === "p1", "he hands it on as anybody does");
  // his phone asleep for half a minute: the table goes on with somebody else, until he wants it
  t.does("p1", { a: "makeHost", pid: "p2" });
  t.eng.setOnline("p2", false);
  wait(26_000);
  t.eng.due();
  t.eng.flush();
  const meanwhile = t.view("p0").host;
  t.eng.setOnline("p2", true);
  ok(meanwhile === "p0" && t.view("p0").host === "p0", "away for a while: somebody here has it, and keeps it");
  t.does("p2", { a: "takeHost" });
  ok(t.view("p0").host === "p2", "...until he takes it back");
  // signed out on this phone: an ordinary seat again
  t.does("p2", { a: "makeHost", pid: "p0" });
  t.eng.setOwner("p2", false);
  t.eng.flush();
  ok(!t.does("p2", { a: "takeHost" }).length && !("boss" in t.view("p2")), "signed out, he is a guest like the others");
}
{
  const t = table();
  // (a local run makes everybody an `owner` for 打碟's own test: that gives nobody a table)
  t.eng.setOwner("p1", true, false);
  t.eng.flush();
  ok(!("boss" in t.view("p1")) && !t.does("p1", { a: "takeHost" }).length, "打碟's private test makes nobody the site owner");
  // the host is off at a game's own page and somebody has the table meanwhile: he takes it, and it isn't given back over his head
  t.eng.setOwner("p2", true);
  t.does("p0", { a: "start", game: "dance" });
  t.eng.setOnline("p0", false);
  wait(26_000);
  t.eng.due();
  t.eng.flush();
  const lent = t.eng.d.lent;
  t.does("p2", { a: "takeHost" });
  t.eng.setOnline("p0", true);
  t.eng.flush();
  ok(lent === "p0" && t.view("p0").host === "p2", "a table that was only lent: his all the same, and it stays his");
}

/* ---------- 2. one person ---------- */
{
  const t = table();
  ok(NOISE.every((n) => noises("p1").some((a) => a.a === n)), "this tries every kind of noise there is");
  ok(noises("p1").every((a) => (wait(30_000), t.does("p1", a).length > 0)), "and each is heard, as a rule");
  t.does("p1", { a: "quiet", pid: "p2", on: true });
  ok(!t.seat("p2").quiet, "a guest keeps nobody quiet");
  t.does("p0", { a: "quiet", pid: "p0", on: true });
  ok(!t.seat("p0").quiet, "nor does the host themselves");
  ok(t.seat("p1").feel, "a mood is on");
  const v = t.eng.d.v;
  t.does("p0", { a: "quiet", pid: "p1", on: true });
  ok(t.seat("p1").quiet === true && !t.seat("p1").feel && t.eng.d.v === v + 1, "the host keeps one person quiet: everyone sees it, and their mood goes with it");
  ok(noises("p1").every((a) => (wait(30_000), !t.does("p1", a).length)) && !t.seat("p1").feel, "then nothing of theirs is heard, whatever it is");
  ok(noises("p2").every((a) => (wait(30_000), t.does("p2", a).length > 0)), "the others go on as they were");
  t.does("p1", { a: "want", game: "truth" });
  t.does("p1", { a: "rename", name: "Benny" });
  ok(t.seat("p1").want === "truth" && t.seat("p1").name === "Benny", "they still play along");
  // away and back, off the table and back: as before
  t.eng.setOnline("p1", false);
  t.eng.setOnline("p1", true);
  ok(t.seat("p1").quiet, "a phone that slept is as quiet as before");
  t.does("p1", { a: "leave" });
  t.eng.hello("p1", "Ben", false);
  t.eng.flush();
  ok(t.seat("p1").quiet && !t.does("p1", { a: "react", r: "haha" }).length, "so is one that got up and sat down again");
  const asleep = JSON.parse(JSON.stringify(t.eng.d)) as RoomData;
  ok(new RoomEngine(asleep, { now: () => now, rand: () => 0.4 }).isQuiet("p1"), "and a table that was put away and fetched again");
  t.does("p0", { a: "quiet", pid: "p1", on: false });
  ok(!t.seat("p1").quiet && t.does("p1", { a: "react", r: "haha" }).length === 1, "until the host lets them");
  t.does("p0", { a: "quiet", pid: "p1", on: true });
  t.does("p0", { a: "makeHost", pid: "p1" });
  ok(!t.seat("p1").quiet && t.does("p1", { a: "react", r: "haha" }).length === 1, "it's their table now: they may speak");
  // the next host, when this one is gone, is sooner somebody who may
  t.does("p1", { a: "quiet", pid: "p0", on: true });
  t.does("p1", { a: "leave" });
  ok(t.view("p0").host === "p2", "a host who leaves is followed by somebody who isn't kept quiet");
  t.does("p2", { a: "leave" });
  t.does("p3", { a: "leave" });
  ok(t.view("p0").host === "p0" && !t.view("p0").seats[0].quiet, "the last one there has the table, and may speak");
  // given to somebody who isn't there: it doesn't stay with an empty seat
  const u = table();
  u.eng.setOnline("p3", false);
  u.does("p0", { a: "makeHost", pid: "p3" });
  wait(26_000);
  u.eng.due();
  ok(u.view("p0").host === "p0", "handed to somebody who isn't here: back to one who is, in half a minute");
}
{
  // he signs in on a phone that was kept quiet
  const t = table();
  t.does("p0", { a: "quiet", pid: "p1", on: true });
  t.eng.setOwner("p1", true);
  t.eng.flush();
  ok(!t.seat("p1").quiet, "the site owner, signing in on a phone that was kept quiet, may speak");
  // ...or that the table is voting on
  t.does("p0", { a: "vote", pid: "p2" });
  const on = t.view("p3").vote?.who;
  t.eng.setOwner("p2", true);
  t.eng.flush();
  ok(on === "p2" && !t.view("p3").vote && t.seat("p2"), "and there is no vote on him any more");
}

/* ---------- 3. lines and sounds ---------- */
{
  const t = table();
  const [line, voice, sound]: Action[] = [{ a: "loud", t: "hi" }, { a: "loud", v: VOICED[1].id }, { a: "sound", i: 5 }];
  const heard = (pid: string, a: Action) => (wait(LOUD.voiceMs + 5000), t.does(pid, a).length > 0);
  t.does("p1", { a: "hush", what: "sound", on: true });
  ok(!t.view("p0").off, "a guest turns nothing off");
  t.does("p0", { a: "hush", what: "sound", on: true });
  ok(t.view("p2").off?.sound === true && !t.view("p2").off?.say && !t.view("p2").hush, "the host has the sounds off, and every phone knows");
  ok(!heard("p1", sound) && !heard("p1", voice) && !heard("p0", sound), "then no sound and no silly voice, the host's neither");
  ok(heard("p1", line) && heard("p1", { a: "react", r: "haha" }) && heard("p1", { a: "feel", f: "cry" }), "lines, shouts and moods still come");
  t.does("p0", { a: "hush", what: "say", on: true });
  ok(!heard("p1", line) && t.view("p1").hush === true, "the lines off as well: an older page hears that both are");
  t.does("p0", { a: "hush", what: "sound", on: false });
  ok(heard("p1", sound) && heard("p1", voice) && !heard("p1", line), "sounds on again, lines still off");
  const was = t.eng.d.v;
  t.does("p0", { a: "hush", what: "sound", on: false });
  t.does("p0", { a: "hush", what: "nope" as never, on: true });
  ok(t.eng.d.v === was, "said twice, or of something there isn't: nothing to tell anyone");
  t.does("p0", { a: "hush", what: "say", on: false });
  ok(!t.view("p1").off && !("hush" in t.view("p1")) && heard("p1", line), "all on again");
  // a page from before 2027-01-02 has one switch
  t.does("p0", { a: "hush", on: true });
  ok(t.view("p1").off?.say && t.view("p1").off?.sound && !heard("p1", line) && !heard("p1", sound), "an older page's one switch is both");
  t.does("p0", { a: "hush", on: false });
  ok(!t.view("p1").off, "...and both again");
  // and so has a table stored before then
  const old = table(undefined, { hush: true });
  ok(old.view("p1").off?.say && old.view("p1").off?.sound && !("hush" in old.eng.d), "a table stored with both off still has them off");
}
{
  // 打碟 has its own lines, sounds and throws
  const t = table();
  t.eng.screenHello("tv-1", false);
  t.does("p0", { a: "start", game: "dj" });
  now += 1000;
  t.eng.screenAct("tv-1", { x: "live", source: "fake" });
  t.eng.flush();
  const dj = (pid: string, g: { x: string; [k: string]: unknown }) => {
    wait(5000);
    const before = JSON.stringify((t.eng.d.game!.s as { danmu: unknown }).danmu);
    t.eng.act(pid, { a: "g", g });
    const o = t.eng.flush();
    return o.events.length > 0 || JSON.stringify((t.eng.d.game!.s as { danmu: unknown }).danmu) !== before || ((o.changed || o.light) && g.x === "toss");
  };
  const say = { x: "say", t: "hello" };
  const sfx = { x: "sfx", i: 4 };
  const toss = { x: "toss", k: 0, n: 2, px: 0.5, v: 0.5 };
  const speaker = (g: { x: string; [k: string]: unknown }) => (wait(5000), t.eng.screenAct("tv-1", g));
  ok(dj("p1", say) && dj("p1", sfx) && dj("p1", toss) && speaker(sfx), "打碟: lines, sounds and throws, and the big screen's own sounds");
  t.does("p0", { a: "hush", what: "sound", on: true });
  ok(!dj("p1", sfx) && !dj("p0", sfx) && !speaker(sfx), "the sounds off: from no phone, and not from the big screen either");
  ok(dj("p1", say) && dj("p1", toss), "...the rest goes on");
  t.does("p0", { a: "hush", what: "say", on: true });
  ok(!dj("p1", say) && dj("p1", toss), "the lines off");
  t.does("p0", { a: "hush", on: false });
  t.does("p0", { a: "quiet", pid: "p1", on: true });
  ok(!dj("p1", say) && !dj("p1", sfx) && !dj("p1", toss), "one person quiet: nothing of theirs goes up on the TV");
  ok(dj("p2", say) && dj("p2", sfx) && dj("p2", toss), "...everyone else's does");
  const asked = () => JSON.stringify((t.eng.d.game!.s as { deck: unknown }).deck);
  const was = asked();
  wait(5000);
  t.does("p1", { a: "g", g: { x: "req", yt: ["zyxwvutsrqp", "A song", "Somebody"] } });
  ok(asked() !== was, "...and they can still ask for a song");
  ok(!dj("p2", { x: "constructor" }) && !dj("p1", { x: "toString" }), "a move by a name every object has is no move");
}
{
  // every game with lines, sounds or throws of its own, and the phone that says why nothing came of a tap (online/shh.ts)
  const list = Object.entries(GAME_NOISE).map(([key, kind]) => ({ game: key.split(".")[0] as GameId, x: key.split(".")[1], kind: kind! }));
  const source = (game: string) => `src/shared/engine/games/${game}.ts`;
  ok(list.every(({ game, x }) => ONLINE_GAMES.includes(game) && existsSync(source(game)) && readFileSync(source(game), "utf8").includes(`case "${x}"`)), "each is a move that game really has");
  for (const game of new Set(list.map((l) => l.game))) {
    const t = table();
    t.does("p0", { a: "start", game });
    const moves = list.filter((l) => l.game === game);
    const shut = (x: string, pid: string) => (t.eng as unknown as { unheard(x: string, pid: string): boolean }).unheard(x, pid);
    const phone = (x: string, pid: string) => refused(t.view(pid), pid, { a: "g", g: { x } });
    const agree = () => ["p0", "p1", "p2"].every((pid) => [...moves.map((m) => m.x), "vote", "next", "constructor"].every((x) => shut(x, pid) === !!phone(x, pid)));
    const open = agree() && moves.every(({ x }) => !shut(x, "p1"));
    t.does("p0", { a: "hush", what: "say", on: true });
    const noLines = agree() && moves.every(({ x, kind }) => shut(x, "p1") === (kind === "say") && (kind !== "say" || phone(x, "p1")?.off === "say"));
    t.does("p0", { a: "hush", on: false });
    t.does("p0", { a: "hush", what: "sound", on: true });
    const noSounds = agree() && moves.every(({ x, kind }) => shut(x, "p0") === (kind === "sound"));
    t.does("p0", { a: "hush", on: false });
    t.does("p0", { a: "quiet", pid: "p1", on: true });
    const quiet = agree() && moves.every(({ x }) => shut(x, "p1") && !phone(x, "p1")!.off && !shut(x, "p2")) && !shut("vote", "p1");
    ok(open && noLines && noSounds && quiet, `${game}: what it has of them stops with the host's word, and the phone says why`);
  }
  const t = table();
  t.does("p0", { a: "quiet", pid: "p1", on: true });
  ok(noises("p1").every((a) => refused(t.view("p1"), "p1", a)?.k === "shh") && noises("p2").every((a) => !refused(t.view("p2"), "p2", a)) && !refused(t.view("p1"), "p1", { a: "feel", f: null }) && !refused(t.view("p1"), "p1", { a: "want", game: "truth" }), "in the lobby too, and about nothing else");
}

console.log(failed ? `\n${failed} failed` : "\nall good");
process.exit(failed ? 1 : 0);
