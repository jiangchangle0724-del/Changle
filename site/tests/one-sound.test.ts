/**
 * One table, one loudspeaker (src/online/oneSound.ts): with a big screen at the table everything that is heard comes out
 * of it, and the phones are silent. Steve, 2026-12-26: 「联机大屏模式下，只应该大屏有声音」.
 *
 *   npx tsx --import ./tests/support/cloudflare.mjs tests/one-sound.test.ts
 *
 *  1. Nothing in the site makes a sound past the gate: what doesn't ask `bus()` for its way in is on a list here, with why.
 *  2. Who is quiet, and when.
 *  3. The table knows whether its big screen can be heard, and tells the phones while it can't.
 * (tests/visual/one-sound.spec.ts listens to the pages; scripts/autopilot/ears.mjs to every game, played.)
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { elsewhere, soundsHere } from "../src/online/oneSound";
import type { RoomView, SeatView } from "../src/shared/protocol";
import { Room } from "../worker/index";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

/* ---------------- 1. the gate ---------------- */

const SRC = join(fileURLToPath(import.meta.url), "../../src");
const files = readdirSync(SRC, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.tsx?$/.test(f.name))
  .map((f) => relative(SRC, join(f.parentPath, f.name)).replaceAll("\\", "/"));
/** the code of a file, without what is said about it */
const code = (f: string) => readFileSync(join(SRC, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const having = (what: RegExp) => files.filter((f) => what.test(code(f))).sort();

/** A file that makes sound by itself: a context, a player or a voice of its own. Everything else plays through `bus()`, which gives nothing on a phone beside a big screen. */
const OWN: Record<string, string> = {
  "lib/audio/core.ts": "the gate itself",
  "lib/primeAudio.ts": "wakes a context for the page that takes it, and plays nothing",
  "lib/preview.ts": "asks isHushed",
  "party/dj/speaker/speaker.ts": "打碟's speaker: the big screen's, or the one phone's that is the whole booth",
  "party/dj/relay/clip.ts": "a song's best bit in 禁词接歌, for whoever presses for it on their own phone (Steve, 2026-12-25)",
  "party/dj/announce.ts": "asks isHushed",
  "party/drama/ear.ts": "listens, and plays nothing",
  "party/drama/narrator.ts": "asks isHushed",
  "party/draw/voice.ts": "asks isHushed",
  "party/punchline/show/voice.ts": "asks isHushed",
  "party/topoff/sound.ts": "asks isHushed",
};
const makers = having(/new (Audio|AudioContext|AC)\(|createElement\("audio"\)|<audio\b|speechSynthesis\s*\.speak\(|\bs\.speak\(/);
assert.deepEqual(makers, Object.keys(OWN).sort(), "a new way to make a sound: play it through bus() (lib/audio/engine.ts), or ask isHushed() first, and put the file on this list with why");
for (const [f, why] of Object.entries(OWN)) if (why === "asks isHushed") assert.match(code(f), /isHushed\(\)/, `${f} asks whether the big screen has the sound`);
ok(`every sound of the site asks at the gate first (${makers.length} files that play some other way, each with its reason)`);

/** A film or a camera's picture: silent, or on the big screen, or it starts without its sound beside one. */
const FILMS: Record<string, RegExp | string> = {
  "film/FilmSheet.tsx": /tvSound/,
  "online/eve/EveTv.tsx": "the big screen's",
  "party/limbo/Keepsake.tsx": /tvSound/,
  "party/drama/TvReplay.tsx": "the big screen's",
  "party/postit/Replay.tsx": "only where one phone is the whole game",
};
const tags = (f: string) => code(f).split(/<video\b/).slice(1).map((x) => x.slice(0, x.search(/\/>|<\/video>/)));
const films = files.filter((f) => f.endsWith(".tsx") && tags(f).some((x) => !/\bmuted(?=[\s/>]|$)/.test(x))).sort();
assert.deepEqual(films, Object.keys(FILMS).sort(), "a film with its sound on: start it muted where useStore().tvSound says that the big screen has the sound");
for (const [f, how] of Object.entries(FILMS)) if (how instanceof RegExp) assert.match(code(f), how, f);
ok("a film has its sound off to start with beside a big screen, or is the big screen's own");

/** What a phone says to its owner alone, whatever the big screen plays: where they can't see it. */
const ALONE = ["lib/audio/core.ts", "party/limbo/coach.ts", "party/limbo/music.ts", "party/topoff/sound.ts"];
assert.deepEqual(having(/\bbus\((true|own|ear|mine)\b/), ALONE, "only a phone its owner can't look at may still speak beside a big screen");
ok("only 林波舞's coach (the phone is on the chest: its hints, and the steps it counts) and 顶住了's glass (on the forehead) speak past it");

/** The shared context is stopped in one place, where a stop of our own isn't taken for the sound being lost: 木头人蹦迪 stopped it by itself, and its music never came out of a TV. */
assert.deepEqual(having(/\.suspend\(\)/), ["lib/audio/core.ts", "party/dj/speaker/speaker.ts"], "stop and start the sound with kickAudio() or refreshAudio() (lib/audio/core.ts)");
ok("nothing but the gate stops the sound (the DJ booth's speaker has a context of its own)");

/* ---------------- 2. who is quiet ---------------- */

const seat = (id: string, more: Partial<SeatView> = {}) => ({ id, name: id, on: true, c: 0, ...more }) as SeatView;
const at = (more: Partial<RoomView> = {}) => ({ code: "ABCD", host: "ann", seats: [seat("ann"), seat("bob"), seat("cat")], screens: 0, game: null, playing: null, ...more }) as unknown as RoomView;
const quiet = (room: RoomView | null, picked: boolean | null = null) => ["ann", "bob", "cat"].filter((id) => elsewhere(room, id, picked)).join();
assert.equal(quiet(null), "");
assert.equal(quiet(at()), "");
ok("no big screen: every phone sounds");
assert.equal(quiet(at({ screens: 1 })), "ann,bob,cat");
ok("a TV, an iPad or a computer shows the table: every phone is quiet, the host's too");
const cast = [seat("ann"), seat("bob"), seat("cat", { watch: true })];
assert.equal(quiet(at({ seats: cast })), "ann,bob");
ok("a phone is the big screen: the others are quiet, and it sounds");
assert.equal(quiet(at({ seats: cast, screens: 1 })), "ann,bob,cat");
assert.ok(soundsHere(at({ seats: cast, screens: 1 }), true) && !soundsHere(at({ seats: cast }), false));
assert.equal(elsewhere(at({ seats: cast, screens: 1 }), "cat", true), false);
ok("a TV and such a phone: the TV has it, unless the phone's own button takes it");
assert.equal(quiet(at({ seats: [seat("ann"), seat("bob"), seat("cat", { watch: true, on: false })] })), "");
ok("a phone that was the big screen and is gone leaves nobody quiet");
assert.equal(quiet(at({ seats: [seat("ann", { watch: true }), seat("bob"), seat("cat")] })), "");
ok("the host only looking on isn't a big screen");

/* ---------------- 3. a big screen that can't be heard yet ---------------- */

(globalThis as Record<string, unknown>).WebSocketRequestResponsePair = class {};
type Got = { t: string; room?: RoomView };
class Line {
  got: Got[] = [];
  at: unknown = { pid: "" };
  closed = false;
  send(x: string) { this.got.push(JSON.parse(x) as Got); }
  close() { this.closed = true; }
  serializeAttachment(a: unknown) { this.at = structuredClone(a); }
  deserializeAttachment() { return this.at; }
  /** the table as this one last had it */
  get room() { return this.got.filter((m) => m.t === "room").at(-1)?.room; }
}
const kept = new Map<string, unknown>();
let lines: Line[] = [];
const state = {
  setWebSocketAutoResponse: () => {},
  storage: { get: async (k: string) => structuredClone(kept.get(k)), put: async (k: string, v: unknown) => void kept.set(k, structuredClone(v)), setAlarm: async () => {}, deleteAll: async () => kept.clear() },
  getWebSockets: () => lines.filter((l) => !l.closed),
  acceptWebSocket: (l: Line) => void lines.push(l),
};
const env = { HUB: { idFromName: () => "hub", get: () => ({ admit: async () => ({ who: null }), roomReport: async () => {} }) } };
let room = new Room(state as never, env as never);
const load = () => (room as unknown as { load(c: string): Promise<unknown> }).load("ABCD");
const say = async (l: Line, m: unknown) => room.webSocketMessage(l as never, JSON.stringify(m));
const come = async (pid: string, more: Record<string, unknown> = {}) => {
  await load();
  const l = new Line();
  lines.push(l);
  await say(l, { t: "hello", pid, name: pid, key: pid.repeat(12).slice(0, 24), ...more });
  return l;
};
const go = async (l: Line) => {
  l.closed = true;
  await room.webSocketClose(l as never, 1001);
  lines = lines.filter((x) => x !== l);
};

const ann = await come("ann-id", { create: true });
assert.equal(ann.room?.screens, 0);
const tv = await come("tv-screen", { screen: true });
assert.deepEqual([ann.room?.screens, ann.room?.unheard], [1, undefined]);
ok("a big screen comes on: the phones know, and nothing is said of its sound");
await say(tv, { t: "ears", on: false });
assert.equal(ann.room?.unheard, true);
ok("its browser wants a tap first: the table says so");
const bob = await come("bob-id");
assert.equal(bob.room?.unheard, true);
room = new Room(state as never, env as never);
await load();
await say(ann, { t: "act", a: { a: "ping-nothing" } });
const cat = await come("cat-id");
assert.equal(cat.room?.unheard, true);
ok("...to whoever comes later too, and after the server has slept");
const second = await come("tv-other", { screen: true });
assert.deepEqual([ann.room?.screens, ann.room?.unheard], [2, undefined]);
await go(second);
assert.deepEqual([ann.room?.screens, ann.room?.unheard], [1, true]);
ok("a second big screen that can be heard is enough, for as long as it is there");
await say(tv, { t: "ears", on: true });
assert.equal(ann.room?.unheard, undefined);
ok("somebody taps it: said no more");
const before = ann.got.length;
await say(tv, { t: "ears", on: true });
await say(bob, { t: "ears", on: false });
assert.deepEqual([ann.got.length, ann.room?.unheard], [before, undefined]);
ok("said twice, or by a phone, it changes nothing");
await say(tv, { t: "ears", on: false });
await go(tv);
assert.deepEqual([ann.room?.screens, ann.room?.unheard], [0, undefined]);
ok("the big screen goes, and that with it");
console.log(`\n${n} ok`);
