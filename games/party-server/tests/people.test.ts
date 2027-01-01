// What the room knows of each player besides party-base's: their 团子 (one each, nobody else's), how
// their phone follows them, and the song they'd like. Run: npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { METRONOME_ID, TEST_ROUTINE } from "../src/shared/catalog";
import { LOOKS, freeLook, lookAt, lookName } from "../src/shared/looks";
import type { ServerMsg } from "../src/shared/protocol";
import { SONGS } from "../src/shared/songs";
import { PLAYER_GRACE_MS, Session, cleanName, type From, type Out } from "../src/server/session";

const SPEAKER: From = { role: "speaker", playerId: null };
const player = (k: number): From => ({ role: "player", playerId: `player-${String(k).padStart(4, "0")}` });
const id = (k: number) => player(k).playerId!;

function room() {
  let now = 1_000_000;
  const s = new Session(Session.create("ABCD", now, 5_000), () => now);
  s.connect(SPEAKER);
  s.handle(SPEAKER, { t: "clock", offsetMs: -995_000, rttMs: 20 });
  s.flush();
  return { s, advance: (ms: number) => (now += ms) };
}
type StateMsg = Extract<ServerMsg, { t: "state" }>;
const states = (out: Out[]) => out.flatMap((o) => ("msg" in o && o.msg.t === "state" ? [o.msg as StateMsg] : []));

describe("团子", () => {
  it("there's one for everyone in a full room and one to spare, no two alike", () => {
    assert.equal(LOOKS.length, 21);
    assert.equal(new Set(LOOKS.map((l) => l.zh)).size, 21);
    assert.equal(new Set(LOOKS.map((l) => l.en)).size, 21);
    assert.equal(new Set(LOOKS.map((l) => l.color)).size, 21);
    // (there are sixteen hats: the last five have one of them on a colour of their own)
    assert.equal(new Set(LOOKS.slice(0, 16).map((l) => l.hat)).size, 16);
  });

  it("a name made of any of them is one the room keeps whole", () => {
    LOOKS.forEach((_, k) => {
      for (const lang of ["zh", "en"] as const) assert.equal(cleanName(lookName(k, lang)), lookName(k, lang));
    });
  });

  it("the next free one round", () => {
    assert.equal(freeLook(3, new Set()), 3);
    assert.equal(freeLook(3, new Set([3, 4])), 5);
    assert.equal(freeLook(20, new Set([20])), 0);
    assert.equal(freeLook(2, new Set(LOOKS.keys())), 2);
    assert.equal(lookAt(-1), LOOKS[20]);
    assert.equal(lookAt(undefined), LOOKS[0]);
  });

  it("a phone gets the one it asks for, or the next free one; twenty are all different", () => {
    const { s } = room();
    s.connect(player(1), "Ann", { look: 5 });
    s.connect(player(2), "Bob", { look: 5 });
    assert.equal(s.d.people![id(1)]!.look, 5);
    assert.equal(s.d.people![id(2)]!.look, 6);
    for (let k = 3; k <= 20; k++) s.connect(player(k), `p${k}`, { look: 5 });
    assert.equal(s.d.state.players.length, 20);
    assert.equal(new Set(Object.values(s.d.people!).map((p) => p.look)).size, 20);
    assert.deepEqual(states(s.flush().out).at(-1)!.people, s.d.people);
  });

  it("no name typed: called after their 团子, in their phone's language (a phone that says no look stays 'Player')", () => {
    const { s } = room();
    s.connect(player(1), "", { look: 14, lang: "zh" });
    s.connect(player(2), "   ", { look: 0, lang: "en" });
    s.connect(player(3), "小美", { look: 1, lang: "zh" });
    s.connect(player(4), "");
    assert.deepEqual(s.d.state.players.map((p) => p.name), ["葡萄团子", "Strawberry", "小美", "Player"]);
  });

  it("another one, please: free ones only, everyone hears; it's kept through a drop and given up on leaving", () => {
    const { s, advance } = room();
    s.connect(player(1), "Ann", { look: 0 });
    s.connect(player(2), "Bob", { look: 1 });
    s.flush();
    s.handle(player(1), { t: "look", look: 1 });
    let { out, changed } = s.flush();
    assert.equal(s.d.people![id(1)]!.look, 2, "1 is Bob's");
    assert.equal(changed, true);
    assert.equal(states(out).length, 1);
    s.handle(player(1), { t: "look", look: 2 });
    assert.deepEqual(s.flush().out, [], "nothing new");
    for (const bad of [-1, 21, 1.5, "3" as never, null as never]) s.handle(player(1), { t: "look", look: bad });
    s.handle(SPEAKER, { t: "look", look: 9 });
    s.handle(player(9), { t: "look", look: 9 });
    assert.deepEqual(s.flush().out, []);
    // (a phone that drops and comes back is who it was, whatever its page asks for)
    s.disconnect(player(2));
    s.connect(player(2), "Bob", { look: 7 });
    assert.equal(s.d.people![id(2)]!.look, 1);
    s.disconnect(player(2));
    advance(PLAYER_GRACE_MS);
    s.tick();
    assert.deepEqual(Object.keys(s.d.people!), [id(1)]);
  });

  it("a room stored before anyone had one gives everybody one", () => {
    const { s } = room();
    s.connect(player(1), "Ann");
    s.connect(player(2), "Bob");
    delete s.d.people;
    s.connect(player(3), "Cat", { look: 4 });
    assert.equal(new Set(Object.values(s.d.people!).map((p) => p.look)).size, 3);
    assert.equal(s.d.people![id(3)]!.look, 4);
  });
});

describe("how a phone follows its player", () => {
  it("not at all until it says so; everyone hears each change", () => {
    const { s } = room();
    s.connect(player(1), "Ann", { look: 0 });
    assert.equal(s.d.people![id(1)]!.how, "none");
    s.flush();
    s.handle(player(1), { t: "how", how: "hand" });
    assert.equal(states(s.flush().out).at(-1)!.people![id(1)]!.how, "hand");
    s.handle(player(1), { t: "how", how: "hand" });
    s.handle(player(1), { t: "how", how: "sideways" as never });
    assert.deepEqual(s.flush().out, []);
    s.handle(player(1), { t: "how", how: "camera" });
    assert.equal(s.d.people![id(1)]!.how, "camera");
  });
});

describe("点歌", () => {
  const song = SONGS[0]!.id;
  it("a song or a practice dance, one each, taken back with null", () => {
    const { s } = room();
    s.connect(player(1), "Ann", { look: 0 });
    s.connect(player(2), "Bob", { look: 1 });
    s.handle(player(2), { t: "want", id: song });
    assert.equal(s.d.people![id(2)]!.want, song);
    s.handle(player(2), { t: "want", id: "square-easy" });
    assert.equal(s.d.people![id(2)]!.want, "square-easy");
    s.handle(player(2), { t: "want", id: null });
    assert.equal("want" in s.d.people![id(2)]!, false);
    for (const bad of ["no-such-song", TEST_ROUTINE.id, METRONOME_ID, 7 as never, "x".repeat(65)]) s.handle(player(1), { t: "want", id: bad });
    assert.equal("want" in s.d.people![id(1)]!, false);
  });

  it("once it's danced, it's off everyone's wish; the others' stay", () => {
    const { s, advance } = room();
    s.connect(player(1), "Ann", { look: 0 });
    s.connect(player(2), "Bob", { look: 1 });
    s.connect(player(3), "Cat", { look: 2 });
    s.handle(player(1), { t: "want", id: "square-easy" });
    s.handle(player(2), { t: "want", id: "square-easy" });
    s.handle(player(3), { t: "want", id: song });
    s.handle(player(1), { t: "act", action: { type: "START_LEARNING", routineId: "square-easy", mode: "dance" } });
    s.handle(player(1), { t: "act", action: { type: "START_DANCING" } });
    advance(20 * 60_000);
    s.tick();
    assert.equal(s.d.state.phase, "results");
    assert.deepEqual(Object.values(s.d.people!).map((p) => p.want), [undefined, undefined, song]);
  });
});
