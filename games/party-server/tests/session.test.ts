// The room session, driven directly with a hand-moved clock: joining, the host's actions through
// party-base's state machine, the speaker's clock, calibration taps, the metronome and the dances
// (the warm-up and teaching, the dance after them by itself, the phones' beats, the results),
// pages that drop and come back. Run: npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { METRONOME_ID } from "../src/shared/catalog";
import type { ServerMsg } from "../src/shared/protocol";
import { anchorsOf, buildShow, cachedShows, danceStart } from "../src/shared/show";
import { COUNT_LEAD_MS, HOST_BYE_MS, IDLE_MS, LEAD_IN_MS, LESSON_LEAD_MS, PLAYER_GRACE_MS, POSE_GAP_MS, POSE_LEN, PULSE_GAP_MS, RESUME_LEAD_MS, SPEAKER_GRACE_MS, Session, cleanName, makeCode, validPlayerId, type From, type Out } from "../src/server/session";

const SPEAKER: From = { role: "speaker", playerId: null };
const ANN: From = { role: "player", playerId: "ann-000001" };
const BOB: From = { role: "player", playerId: "bob-000002" };

/** A room at room-clock 1,000,000; the speaker page's clock reads 5,000 then (offset -995,000). */
function room() {
  let now = 1_000_000;
  const s = new Session(Session.create("ABCD", now, 5_000), () => now);
  const clock = { advance: (ms: number) => (now += ms), get now() { return now; } };
  return { s, clock };
}

const msgs = (out: Out[], to?: Out extends infer O ? (O extends { to: infer T } ? T : never) : never) =>
  out.flatMap((o) => ("msg" in o && (to === undefined || JSON.stringify(o.to) === JSON.stringify(to)) ? [o.msg] : []));
const last = <T extends ServerMsg["t"]>(out: Out[], t: T) => msgs(out).filter((m): m is Extract<ServerMsg, { t: T }> => m.t === t).at(-1);

/** A room with the speaker connected and synced, Ann (host) and Bob in. */
function fresh() {
  const r = room();
  r.s.connect(SPEAKER);
  r.s.handle(SPEAKER, { t: "clock", offsetMs: -995_000, rttMs: 20 });
  r.s.connect(ANN, "Ann");
  r.s.connect(BOB, "  Bob  ");
  r.s.flush();
  return r;
}

/** …and its TV's delay measured (none: the speaker's own sound), so a dance starts at once. */
function ready() {
  const r = fresh();
  r.s.handle(ANN, { t: "act", action: { type: "START_CALIBRATION" } });
  r.s.handle(SPEAKER, { t: "calibrated", audioOffsetMs: 0 });
  r.s.flush();
  return r;
}

describe("joining", () => {
  it("opens in the lobby with a first guess at the speaker's clock", () => {
    const { s } = room();
    assert.equal(s.d.state.phase, "lobby");
    assert.equal(s.d.state.code, "ABCD");
    assert.equal(s.speakerNow(), 5_000);
    assert.equal(s.d.speakerSynced, false);
  });

  it("the speaker connects, the first phone in is the host, names are tidied", () => {
    const { s } = ready();
    assert.equal(s.d.state.speakerConnected, true);
    assert.deepEqual(
      s.d.state.players.map((p) => [p.id, p.name, p.isHost]),
      [
        ["ann-000001", "Ann", true],
        ["bob-000002", "Bob", false],
      ],
    );
    assert.equal(cleanName("   "), "Player");
    assert.equal(cleanName("一二三四五六七八九十一二三四五六七八"), "一二三四五六七八九十一二三四五六");
  });

  it("every change goes to everyone as the new state", () => {
    const { s } = room();
    s.connect(ANN, "Ann");
    const { out, changed } = s.flush();
    assert.equal(changed, true);
    const st = last(out, "state")!;
    assert.equal(st.state.players.length, 1);
    assert.deepEqual(out[0] && "to" in out[0] ? out[0].to : null, "all");
  });
});

describe("the clocks", () => {
  it("a pong carries the room's time, and the speaker's once the speaker has set it", () => {
    const { s, clock } = room();
    s.handle(ANN, { t: "ping", id: 7 });
    let pong = last(s.flush().out, "pong")!;
    assert.deepEqual(pong, { t: "pong", id: 7, serverAt: clock.now, speakerAt: null });
    s.handle(SPEAKER, { t: "clock", offsetMs: -995_010, rttMs: 30 });
    clock.advance(250);
    s.handle(ANN, { t: "ping", id: 8 });
    pong = last(s.flush().out, "pong")!;
    assert.equal(pong.speakerAt, clock.now - 995_010);
  });

  it("only the speaker sets the speaker's clock", () => {
    const { s } = room();
    s.handle(ANN, { t: "clock", offsetMs: 42, rttMs: 1 });
    assert.equal(s.d.speakerSynced, false);
    s.handle(SPEAKER, { t: "clock", offsetMs: Number.NaN, rttMs: 1 });
    assert.equal(s.d.speakerSynced, false);
  });

  it("events are stamped in speaker time", () => {
    const { s, clock } = ready();
    clock.advance(1_000);
    s.handle(ANN, { t: "act", action: { type: "START_CALIBRATION" } });
    assert.equal(s.d.state.updatedAt, clock.now - 995_000);
  });
});

describe("the host's actions", () => {
  it("only the host can, and a refusal goes back to whoever asked", () => {
    const { s } = ready();
    s.handle(BOB, { t: "act", action: { type: "START_CALIBRATION" } });
    const out = s.flush().out;
    assert.equal(s.d.state.phase, "lobby");
    assert.deepEqual(msgs(out, { player: "bob-000002" } as never), [{ t: "error", code: "not_host", message: "player bob-000002 is not the host" }]);
  });

  it("nothing starts without the speaker", () => {
    const { s } = room();
    s.connect(ANN, "Ann");
    s.flush();
    s.handle(ANN, { t: "act", action: { type: "START_CALIBRATION" } });
    assert.equal(last(s.flush().out, "error")?.code, "no_speaker");
  });

  it("calibrating: the host's taps go to the speaker, the speaker's result goes into the room", () => {
    const { s } = ready();
    s.handle(ANN, { t: "tap", at: 123 });
    assert.equal(msgs(s.flush().out).length, 0, "no taps outside calibration");
    s.handle(ANN, { t: "act", action: { type: "START_CALIBRATION" } });
    assert.equal(s.d.state.phase, "calibrating");
    s.flush();
    s.handle(ANN, { t: "tap", at: 6_000.5 });
    s.handle(BOB, { t: "tap", at: 6_001 });
    assert.deepEqual(s.flush().out, [{ to: "speaker", msg: { t: "tap", at: 6_000.5, playerId: "ann-000001" } }]);
    s.handle(ANN, { t: "calibrated", audioOffsetMs: 999 });
    assert.equal(s.d.state.phase, "calibrating", "a phone can't say it's calibrated");
    s.handle(SPEAKER, { t: "calibrated", audioOffsetMs: 182.4 });
    assert.equal(s.d.state.phase, "lobby");
    assert.equal(s.d.state.audioOffsetMs, 182);
  });

  it("the metronome: learning, then dancing after a count-in, then the room finishes it", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "nope" } });
    assert.equal(last(s.flush().out, "error")?.code, "no_routine");
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: METRONOME_ID } });
    assert.equal(s.d.state.phase, "learning");
    assert.equal(s.d.state.bpm, 120, "the routine's tempo");
    assert.deepEqual(last(s.flush().out, "state")?.routine, { routineId: METRONOME_ID, bpm: 120, beatsPerBar: 4, totalBeats: 240, mode: null, leadStartAt: null, fromBeat: 0, introMs: 8 * 500 });
    // (no warm-up: it waits for the host)
    assert.equal(s.d.danceAt, null);
    clock.advance(60_000);
    s.tick();
    assert.equal(s.d.state.phase, "learning");
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    assert.equal(s.d.state.phase, "dancing");
    const at = clock.now - 995_000;
    assert.equal(s.d.state.routineStartAt, at + COUNT_LEAD_MS + 8 * 500, "a moment, then an 8-beat count-in");
    // over when its last beat has been heard, plus a margin
    const end = s.d.state.routineStartAt! + 240 * 500 + 500;
    assert.equal(s.nextWake(), end + 995_000);
    clock.advance(end - at - 1);
    s.tick();
    assert.equal(s.d.state.phase, "dancing");
    clock.advance(1);
    s.tick();
    assert.equal(s.d.state.phase, "results");
    assert.equal(s.d.state.routineStartAt, null);
    assert.deepEqual(s.d.results?.players, [], "nobody tapped along");
  });

  it("the end waits for the TV: a calibrated delay moves it later", () => {
    const { s } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_CALIBRATION" } });
    s.handle(SPEAKER, { t: "calibrated", audioOffsetMs: 200 });
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: METRONOME_ID } });
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    assert.equal(s.d.finishAt, s.d.state.routineStartAt! + 120_000 + 200 + 500);
  });

  it("kicking: the host can, the kicked phone is closed, nobody kicks themselves", () => {
    const { s } = ready();
    s.handle(BOB, { t: "act", action: { type: "KICK", playerId: "ann-000001" } });
    assert.equal(last(s.flush().out, "error")?.code, "not_host");
    s.handle(ANN, { t: "act", action: { type: "KICK", playerId: "ann-000001" } });
    assert.equal(last(s.flush().out, "error")?.code, "self_kick");
    s.handle(ANN, { t: "act", action: { type: "KICK", playerId: "bob-000002" } });
    const out = s.flush().out;
    assert.deepEqual(s.d.state.players.map((p) => p.id), ["ann-000001"]);
    assert.ok(out.some((o) => "close" in o && o.close === "bob-000002"));
  });

  it("the room ends for good", () => {
    const { s } = ready();
    s.handle(ANN, { t: "act", action: { type: "END_ROOM" } });
    assert.equal(s.d.state.phase, "ended");
    assert.equal(s.expired(), true);
  });

  it("我在 lights a phone up for everyone (the big screen shows it)", () => {
    const { s } = ready();
    s.handle(BOB, { t: "here" });
    assert.deepEqual(s.flush().out, [{ to: "all", msg: { t: "here", playerId: "bob-000002" } }]);
  });

  it("a phone's pulse goes to the speaker, tidied, not too often, and isn't kept", () => {
    const { s, clock } = ready();
    // (in the lobby: the movement alone, for the 团子 on the TV to hop with; nothing is judged there)
    s.handle(BOB, { t: "pulse", e: 0.5, v: "hit", r: 4 });
    assert.deepEqual(s.flush().out, [{ to: "speaker", msg: { t: "pulse", playerId: "bob-000002", e: 0.5, v: null } }]);
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    s.flush();
    s.handle(BOB, { t: "pulse", e: 1.7, v: "hit" });
    let { out, changed } = s.flush();
    assert.deepEqual(out, [{ to: "speaker", msg: { t: "pulse", playerId: "bob-000002", e: 1, v: "hit" } }]);
    assert.equal(changed, false, "nothing stored");
    // movement only: one every PULSE_GAP_MS; a verdict always
    clock.advance(PULSE_GAP_MS - 10);
    s.handle(BOB, { t: "pulse", e: 0.333 });
    assert.deepEqual(s.flush().out, []);
    s.handle(BOB, { t: "pulse", e: 0.2, v: "miss" });
    assert.deepEqual(s.flush().out, [{ to: "speaker", msg: { t: "pulse", playerId: "bob-000002", e: 0.2, v: "miss" } }]);
    clock.advance(PULSE_GAP_MS);
    s.handle(BOB, { t: "pulse", e: 0.333, v: "nonsense" as never });
    ({ out } = s.flush());
    assert.deepEqual(out, [{ to: "speaker", msg: { t: "pulse", playerId: "bob-000002", e: 0.33, v: null } }]);
    // not from the speaker, a stranger, or without a number
    clock.advance(PULSE_GAP_MS);
    s.handle(SPEAKER, { t: "pulse", e: 0.5 });
    s.handle({ role: "player", playerId: "cat-000003" }, { t: "pulse", e: 0.5 });
    s.handle(ANN, { t: "pulse", e: Number.NaN });
    s.handle(ANN, { t: "pulse", e: "1" as never });
    assert.deepEqual(s.flush().out, []);
  });

  it("a pulse with a verdict carries how well it was danced and the parts a camera saw wrong", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    s.flush();
    s.handle(BOB, { t: "pulse", e: 0.5, v: "hit", r: 4, o: 0b101 });
    assert.deepEqual(s.flush().out, [{ to: "speaker", msg: { t: "pulse", playerId: "bob-000002", e: 0.5, v: "hit", r: 4, o: 5 } }]);
    // (a rating out of its range, a mask with too many parts, or either without a verdict: left out)
    clock.advance(PULSE_GAP_MS);
    s.handle(BOB, { t: "pulse", e: 0.5, v: "close", r: 7, o: 1 << 11 });
    assert.deepEqual(s.flush().out, [{ to: "speaker", msg: { t: "pulse", playerId: "bob-000002", e: 0.5, v: "close" } }]);
    clock.advance(PULSE_GAP_MS);
    s.handle(BOB, { t: "pulse", e: 0.5, r: 3, o: 2 });
    assert.deepEqual(s.flush().out, [{ to: "speaker", msg: { t: "pulse", playerId: "bob-000002", e: 0.5, v: null } }]);
  });

  it("a camera player's joints go to the speaker while a dance plays, not too often, and aren't kept", () => {
    const { s, clock } = ready();
    const p = Array.from({ length: POSE_LEN }, (_, i) => i * 5 - 60);
    s.handle(BOB, { t: "pose", p });
    assert.deepEqual(s.flush().out, [], "not in the lobby");
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    s.flush();
    s.handle(BOB, { t: "pose", p });
    const { out, changed } = s.flush();
    assert.deepEqual(out, [{ to: "speaker", msg: { t: "pose", playerId: "bob-000002", p } }]);
    assert.equal(changed, false, "nothing stored");
    clock.advance(POSE_GAP_MS - 10);
    s.handle(BOB, { t: "pose", p });
    assert.deepEqual(s.flush().out, [], "too soon");
    clock.advance(10);
    s.handle(BOB, { t: "pose", p });
    assert.equal(s.flush().out.length, 1);
    // not from the speaker or a stranger, nor the wrong length, fractions, or too far out
    clock.advance(POSE_GAP_MS);
    s.handle(SPEAKER, { t: "pose", p });
    s.handle({ role: "player", playerId: "cat-000003" }, { t: "pose", p });
    s.handle(BOB, { t: "pose", p: p.slice(1) });
    s.handle(BOB, { t: "pose", p: p.map((n, i) => (i === 3 ? n + 0.5 : n)) });
    s.handle(BOB, { t: "pose", p: p.map((n, i) => (i === 3 ? 999 : n)) });
    s.handle(BOB, { t: "pose", p: "x" as never });
    assert.deepEqual(s.flush().out, []);
  });
});

/** A room dancing square-easy (96 BPM, 192 beats) from its first beat: the host skipped the warm-up. */
function dancing(routineId = "square-easy") {
  const r = ready();
  r.s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId } });
  r.s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
  r.s.flush();
  /** The room's clock when the speaker's clock reads t. */
  const room = (t: number) => t + 995_000;
  return { ...r, room, start: r.s.d.state.routineStartAt! };
}
const BEAT = 625; // ms, at 96 BPM

describe("a dance", () => {
  it("learn mode: the warm-up a moment after the host's tap, the dance after the lead by itself, the cool-down, the results", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    const at = clock.now - 995_000;
    const show = buildShow("square-easy", "learn")!;
    assert.equal(s.d.state.phase, "learning");
    assert.equal(s.d.state.difficulty, "easy", "the dance's own difficulty");
    assert.equal(s.d.state.bpm, 96);
    assert.deepEqual(s.d.routine, { routineId: "square-easy", bpm: 96, beatsPerBar: 4, totalBeats: 192, mode: "learn", leadStartAt: at + LEAD_IN_MS, fromBeat: 0, introMs: 4 * 625 });
    const lead = { leadStartAt: at + LEAD_IN_MS, danceStartAt: null, fromBeat: 0 };
    assert.equal(s.d.danceAt, at + LEAD_IN_MS + show.leadMs, "the lead runs out where the count-in begins");
    assert.equal(s.nextWake(), s.d.danceAt! + 995_000);
    // a moment before: still the lead
    clock.advance(s.d.danceAt! - at - 5);
    s.tick();
    assert.equal(s.d.state.phase, "learning");
    clock.advance(10);
    s.tick();
    assert.equal(s.d.state.phase, "dancing");
    // the dance's beat 0 where the pages already had it from the lead (so nothing they play moves)
    assert.equal(s.d.state.routineStartAt, danceStart(show, lead));
    assert.equal(s.d.state.routineStartAt, s.d.routine!.leadStartAt! + show.leadMs + 4 * BEAT);
    // over after the cool-down
    const end = s.d.state.routineStartAt! + 192 * BEAT + show.tailMs + 500;
    assert.equal(s.d.finishAt, end);
    clock.advance(end - (clock.now - 995_000) - 5);
    s.tick();
    assert.equal(s.d.state.phase, "dancing");
    clock.advance(10);
    s.tick();
    assert.equal(s.d.state.phase, "results");
    assert.deepEqual(s.d.results, { routineId: "square-easy", difficulty: "easy", beats: 192, players: [], awards: { steady: null, hype: null, effort: null }, bestStreak: 0, bursts: 0, together: 0, golds: 3 });
    assert.equal(last(s.flush().out, "state")?.results?.routineId, "square-easy", "the results go out with the state");
  });

  it("dance mode: no teaching, the lead is the warm-up alone", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "pop-medium", mode: "dance" } });
    const at = clock.now - 995_000;
    assert.equal(s.d.routine?.mode, "dance");
    assert.equal(s.d.state.difficulty, "medium");
    assert.equal(s.d.danceAt, at + LEAD_IN_MS + buildShow("pop-medium", "dance")!.leadMs);
    assert.ok(buildShow("pop-medium", "dance")!.leadMs < buildShow("pop-medium", "learn")!.leadMs);
  });

  it("the host can skip what's left before the dance: a count-in, then beat 0", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    clock.advance(10_000);
    s.handle(BOB, { t: "act", action: { type: "START_DANCING" } });
    assert.equal(s.d.state.phase, "learning", "only the host");
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    const at = clock.now - 995_000;
    assert.equal(s.d.state.phase, "dancing");
    assert.equal(s.d.state.routineStartAt, at + COUNT_LEAD_MS + 4 * BEAT, "a moment for the speaker to hear of it, then the count-in");
    assert.equal(s.d.routine?.leadStartAt, null, "the lead is cut off");
    assert.equal(s.d.danceAt, null);
    assert.equal(s.d.finishAt, at + COUNT_LEAD_MS + 4 * BEAT + 192 * BEAT + buildShow("square-easy", "learn")!.tailMs + 500);
  });

  it("the phones' beats: only while dancing, only beats the room has heard, only from players in the room", () => {
    const { s, clock, room, start } = dancing();
    s.handle(ANN, { t: "beats", from: 0, offs: [10, -20, null, 5] });
    assert.equal(msgs(s.flush().out).length, 0, "not heard yet");
    clock.advance(room(start + 4 * BEAT) - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: [10, -20, null, 5] });
    const out = s.flush();
    assert.equal(out.scored, true);
    // beats 0 and 1 hit, 2 not, 3 hit: the floor's run is 1, its best 2
    assert.deepEqual(msgs(out.out, "speaker"), [{ t: "floor", streak: 1, best: 2, bursts: 0, dancers: 1, levels: { "ann-000001": 0.75 } }]);
    s.handle(BOB, { t: "beats", from: 4, offs: [0, 0, 0, 0] });
    s.handle({ role: "player", playerId: "zed-000009" }, { t: "beats", from: 0, offs: [0, 0, 0, 0] });
    s.handle(SPEAKER, { t: "beats", from: 0, offs: [0, 0, 0, 0] });
    s.handle(BOB, { t: "beats", from: 0, offs: new Array(17).fill(0) });
    s.handle(BOB, { t: "beats", from: 0.5, offs: [0] });
    assert.deepEqual(s.flush(), { out: [], changed: false, scored: false }, "a bar not heard yet, a stranger, the speaker, too many, not a beat");
    assert.deepEqual(Object.keys(s.scores.offs), ["ann-000001"]);
  });

  it("看结果: only the host, and only once the whole dance has been heard; the results from the beats sent", () => {
    const { s, clock, room, start } = dancing();
    clock.advance(room(start + 8 * BEAT) - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: [0, 0, 0, 0] });
    s.handle(ANN, { t: "beats", from: 4, offs: [0, 0, 0, 0] });
    s.handle(BOB, { t: "beats", from: 0, offs: [200, 200, null, null] });
    s.flush();
    s.handle(ANN, { t: "act", action: { type: "FINISH_NOW" } });
    assert.equal(last(s.flush().out, "error")?.code, "too_early");
    clock.advance(room(start + 192 * BEAT + 1_000) - clock.now);
    s.handle(BOB, { t: "act", action: { type: "FINISH_NOW" } });
    assert.equal(last(s.flush().out, "error")?.code, "not_host");
    s.handle(ANN, { t: "act", action: { type: "FINISH_NOW" } });
    assert.equal(s.d.state.phase, "results");
    const r = s.d.results!;
    assert.deepEqual(
      r.players.map((p) => [p.name, p.participation, p.bestStreak]),
      [
        ["Ann", 4, 8], // moved on 8 of 192 beats
        ["Bob", 1, 0], // moved on 2, close but never on the beat
      ],
    );
    assert.deepEqual(r.awards, { steady: "ann-000001", hype: "ann-000001", effort: "bob-000002" });
    assert.equal(s.d.finishAt, null);
  });

  it("这一段再来: back to the start of the 8-count being heard, after a count-in; the beats from there are danced again", () => {
    const { s, clock, room, start } = dancing();
    clock.advance(room(start + 13.5 * BEAT) - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: new Array(12).fill(0) });
    s.flush();
    s.handle(ANN, { t: "act", action: { type: "RESTART_SECTION" } });
    const at = clock.now - 995_000;
    assert.equal(s.d.state.phase, "dancing");
    assert.equal(s.d.routine?.fromBeat, 8, "beat 13 is in the 8-count that starts at 8");
    assert.equal(s.d.state.routineStartAt, Math.round(at + COUNT_LEAD_MS + 4 * BEAT), "beat 8 after a moment and a count-in, on a whole millisecond");
    assert.deepEqual(s.scores.offs["ann-000001"]!.slice(0, 13), [0, 0, 0, 0, 0, 0, 0, 0, 9999, 9999, 9999, 9999, 9999], "beats 8 on are danced again");
    assert.equal(s.d.finishAt, s.d.state.routineStartAt! + (192 - 8) * BEAT + buildShow("square-easy", "learn")!.tailMs + 500);
    assert.equal(last(s.flush().out, "floor")?.best, 8, "the speaker hears of the floor straight away");
    // a bar from before the restart, arriving late, is not taken
    s.handle(ANN, { t: "beats", from: 8, offs: [0, 0, 0, 0] });
    assert.equal(s.flush().scored, false);
  });

  it("stop: from the middle of the dance back to the lobby, the dance cleared", () => {
    const { s, clock, room, start } = dancing();
    clock.advance(room(start + 4 * BEAT) - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: [0, 0, 0, 0] });
    s.handle(BOB, { t: "act", action: { type: "BACK_TO_LOBBY" } });
    assert.equal(s.d.state.phase, "dancing", "only the host");
    s.handle(ANN, { t: "act", action: { type: "BACK_TO_LOBBY" } });
    assert.equal(s.d.state.phase, "lobby");
    assert.equal(s.d.finishAt, null);
    assert.equal(s.d.routine?.leadStartAt, null);
    assert.deepEqual(s.scores, { names: {}, offs: {} });
  });

  it("from the results: the same dance again (no warm-up), or another one", () => {
    const { s, clock, room, start } = dancing();
    clock.advance(room(start + 192 * BEAT + 1_000) - clock.now);
    s.handle(ANN, { t: "act", action: { type: "FINISH_NOW" } });
    assert.equal(s.d.state.phase, "results");
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    const at = clock.now - 995_000;
    assert.equal(s.d.state.phase, "dancing");
    assert.equal(s.d.state.routineStartAt, at + COUNT_LEAD_MS + 4 * BEAT);
    assert.equal(s.d.results, null);
    clock.advance(room(s.d.state.routineStartAt! + 192 * BEAT + 1_000) - clock.now);
    s.handle(ANN, { t: "act", action: { type: "FINISH_NOW" } });
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "pop-easy" } });
    assert.equal(s.d.state.phase, "learning");
    assert.equal(s.d.routine?.routineId, "pop-easy");
  });

  it("the short test dance starts only where the local checks run", () => {
    const { s } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "test-short" } });
    assert.equal(last(s.flush().out, "error")?.code, "no_routine");
    const t = new Session(Session.create("WXYZ", 1_000_000, 5_000), () => 1_000_000, undefined, { testRoutines: true });
    t.connect(SPEAKER);
    t.connect(ANN, "Ann");
    t.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "test-short" } });
    assert.equal(t.d.state.phase, "learning");
    assert.equal(t.d.routine?.totalBeats, 16);
  });

  it("a speaker page reloaded mid-dance gets the floor so far", () => {
    const { s, clock, room, start } = dancing();
    clock.advance(room(start + 4 * BEAT) - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: [0, 0, 0, 0] });
    s.flush();
    s.disconnect(SPEAKER);
    s.connect(SPEAKER);
    assert.equal(last(s.flush().out, "floor")?.streak, 4);
  });

  it("这一段再来 tapped again during its count-in starts the same 8-count again (and keeps the beats before it)", () => {
    const { s, clock, room, start } = dancing();
    clock.advance(room(start + 13.5 * BEAT) - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: new Array(12).fill(0) });
    s.handle(ANN, { t: "act", action: { type: "RESTART_SECTION" } });
    assert.equal(s.d.routine?.fromBeat, 8);
    clock.advance(300);
    s.handle(ANN, { t: "act", action: { type: "RESTART_SECTION" } });
    assert.equal(s.d.routine?.fromBeat, 8, "not back another 8-count");
    assert.deepEqual(s.scores.offs["ann-000001"]!.slice(0, 8), [0, 0, 0, 0, 0, 0, 0, 0], "the beats before it kept");
  });

  it("a bar from before the restart point that comes in late still counts; one past it waits for the new run", () => {
    const { s, clock, room, start } = dancing();
    clock.advance(room(start + 13.5 * BEAT) - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: [0, 0, 0, 0] });
    s.handle(ANN, { t: "act", action: { type: "RESTART_SECTION" } });
    s.flush();
    // beats 4 to 7, danced before the restart, arrive after it
    s.handle(ANN, { t: "beats", from: 4, offs: [10, 10, 10, 10] });
    assert.deepEqual(s.scores.offs["ann-000001"]!.slice(0, 8), [0, 0, 0, 0, 10, 10, 10, 10]);
    assert.equal(last(s.flush().out, "floor")?.best, 8);
    // a bar across the restart point: the part before it counts, the rest isn't heard yet in the new run
    s.handle(BOB, { t: "beats", from: 6, offs: [0, 0, 0, 0] });
    assert.deepEqual(s.scores.offs["bob-000002"]!.slice(4, 10), [9999, 9999, 0, 0, 9999, 9999]);
  });

  it("the alarm late: the first message after the lead ran out moves the room into the dance, and the bar counts", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    const danceAt = s.d.danceAt!;
    const zero = danceAt + 4 * BEAT;
    // (no tick: the alarm hasn't fired) beats 0 to 3 heard
    clock.advance(zero + 4 * BEAT - (clock.now - 995_000));
    s.handle(ANN, { t: "beats", from: 0, offs: [0, 0, 0, 0] });
    assert.equal(s.d.state.phase, "dancing");
    assert.equal(s.d.state.routineStartAt, zero, "where the lead put it, not where the message came");
    assert.deepEqual(s.scores.offs["ann-000001"]!.slice(0, 4), [0, 0, 0, 0]);
  });

  it("only real phone ids: never one named like something every object has", () => {
    for (const id of ["toString", "constructor", "__proto__", "hasOwnProperty", "valueOf1", "short", "has space here"]) assert.equal(validPlayerId(id), id === "valueOf1", id);
    assert.equal(validPlayerId("ann-000001"), true);
    const { s } = ready();
    s.connect({ role: "player", playerId: "constructor" }, "Eve");
    assert.deepEqual(s.d.state.players.map((p) => p.name), ["Ann", "Bob"]);
  });

  it("a dance only the host can start, and only one there is (nothing kept of made-up ids)", () => {
    const { s } = ready();
    const before = cachedShows();
    s.handle(BOB, { t: "act", action: { type: "START_LEARNING", routineId: "pop-easy" } });
    assert.equal(last(s.flush().out, "error")?.code, "not_host");
    for (let i = 0; i < 50; i++) s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: `made-up-${i}`.repeat(20) } });
    assert.equal(last(s.flush().out, "error")?.code, "no_routine");
    assert.equal(cachedShows(), before);
    assert.equal(s.d.state.phase, "lobby");
  });

  it("a room stored before the dances keeps working", () => {
    const d = Session.create("ABCD", 1_000_000, 5_000) as unknown as Record<string, unknown>;
    delete d.results;
    delete d.danceAt;
    d.routine = { routineId: METRONOME_ID, bpm: 120, beatsPerBar: 4, totalBeats: 240 };
    const s = new Session(d as never, () => 1_000_000);
    assert.equal(s.d.results, null);
    assert.equal(s.d.danceAt, null);
    assert.deepEqual(s.d.routine, { routineId: METRONOME_ID, bpm: 120, beatsPerBar: 4, totalBeats: 240, mode: null, leadStartAt: null, fromBeat: 0 });
  });
});

describe("the TV's delay, the TV's language, and 暂停", () => {
  it("a room's first dance starts at once: measuring the TV's delay is the host's to choose, from the lobby", () => {
    const { s, clock } = fresh();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    const at = clock.now - 995_000;
    assert.equal(s.d.state.phase, "learning", "no measuring first");
    assert.equal(s.d.routine?.leadStartAt, at + LEAD_IN_MS);
    assert.equal(last(s.flush().out, "state")?.calibrated, undefined);
    s.handle(ANN, { t: "act", action: { type: "BACK_TO_LOBBY" } });
    s.handle(ANN, { t: "act", action: { type: "START_CALIBRATION" } });
    assert.equal(s.d.state.phase, "calibrating");
    clock.advance(12_000);
    s.handle(SPEAKER, { t: "calibrated", audioOffsetMs: 150 });
    assert.equal(s.d.state.phase, "lobby", "measured: back in the lobby");
    assert.equal(s.d.state.audioOffsetMs, 150);
    assert.equal(last(s.flush().out, "state")?.calibrated, true, "the pages hear the TV is measured");
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "pop-medium", mode: "dance" } });
    assert.equal(s.d.state.phase, "learning");
  });

  it("the host can skip the measuring, back to the lobby", () => {
    const { s } = fresh();
    s.handle(ANN, { t: "act", action: { type: "START_CALIBRATION" } });
    assert.equal(s.d.state.phase, "calibrating");
    s.handle(BOB, { t: "act", action: { type: "SKIP_CALIBRATION" } });
    assert.equal(s.d.state.phase, "calibrating", "only the host");
    s.handle(ANN, { t: "act", action: { type: "SKIP_CALIBRATION" } });
    assert.equal(s.d.state.phase, "lobby");
    assert.equal(last(s.flush().out, "state")?.calibrated, undefined);
  });

  it("the TV speaks its host's language: the host's phone says it, the others' don't change it, the next host's when the host leaves", () => {
    const { s, clock } = fresh();
    const first = s.stateMsg();
    assert.equal(first.t === "state" ? first.lang : null, undefined, "nothing said yet");
    s.handle(BOB, { t: "lang", lang: "en" });
    assert.deepEqual(s.flush().out, [], "Bob isn't the host: nothing for the TV");
    s.handle(ANN, { t: "lang", lang: "zh" });
    const out = s.flush().out;
    assert.equal(out.length, 1);
    assert.ok(out[0] && "to" in out[0] && out[0].to === "speaker");
    assert.equal(last(out, "state")?.lang, "zh");
    s.handle(ANN, { t: "lang", lang: "zh" });
    assert.deepEqual(s.flush().out, [], "the same again: nothing new");
    s.handle(ANN, { t: "lang", lang: "fr" as never });
    s.handle(SPEAKER, { t: "lang", lang: "en" });
    assert.deepEqual(s.flush().out, [], "only zh or en, only from a phone");
    // Bob leaves for good: forgotten, and the TV keeps the host's language
    s.disconnect(BOB);
    clock.advance(PLAYER_GRACE_MS);
    s.tick();
    assert.equal(last(s.flush().out, "state")?.lang, "zh");
    assert.equal(s.d.langs?.["bob-000002"], undefined, "a phone gone for good is forgotten");
  });

  it("a room that hasn't measured its TV learns the delay from the dance: the next one is judged on the beat as heard", () => {
    const { s, clock } = fresh();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    s.flush();
    const room = (t: number) => t + 995_000;
    const start = s.d.state.routineStartAt!;
    clock.advance(room(start + 48 * BEAT) - clock.now);
    // (Ann and Bob move to what they hear: 180 ms after the beat, give or take)
    const late = (n: number, ms: number) => Array.from({ length: n }, (_, i) => ms + [-15, -10, -5, 0, 0, 5, 10, 15][i % 8]!);
    for (let b = 0; b < 48; b += 8) s.handle(ANN, { t: "beats", from: b, offs: late(8, 180) });
    for (let b = 16; b < 48; b += 8) s.handle(BOB, { t: "beats", from: b, offs: late(8, 175) });
    clock.advance(room(start + 192 * BEAT + 1_000) - clock.now);
    s.flush();
    s.handle(ANN, { t: "act", action: { type: "FINISH_NOW" } });
    assert.equal(s.d.state.phase, "results");
    assert.ok(Math.abs(s.d.state.audioOffsetMs - 178) <= 5, `${s.d.state.audioOffsetMs}`);
    assert.equal(last(s.flush().out, "state")?.learned, true, "the TV can say so");
    // the next dance: the moves now sit on the beat as heard, so it stays
    const learnt = s.d.state.audioOffsetMs;
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    const again = s.d.state.routineStartAt!;
    clock.advance(room(again + 48 * BEAT + learnt) - clock.now);
    for (let b = 0; b < 48; b += 8) s.handle(ANN, { t: "beats", from: b, offs: late(8, 10) });
    clock.advance(room(again + 192 * BEAT + learnt + 1_000) - clock.now);
    s.handle(ANN, { t: "act", action: { type: "FINISH_NOW" } });
    assert.equal(s.d.state.phase, "results");
    assert.equal(s.d.state.audioOffsetMs, learnt, "off by less than 40 ms: left as it is");
  });

  it("a room that measured its TV keeps what it measured, whatever the moves say", () => {
    const { s, clock, room, start } = dancing();
    clock.advance(room(start + 48 * BEAT) - clock.now);
    for (let b = 0; b < 48; b += 8) s.handle(ANN, { t: "beats", from: b, offs: new Array(8).fill(200) });
    clock.advance(room(start + 192 * BEAT + 1_000) - clock.now);
    s.handle(ANN, { t: "act", action: { type: "FINISH_NOW" } });
    assert.equal(s.d.state.phase, "results");
    assert.equal(s.d.state.audioOffsetMs, 0);
    assert.equal(last(s.flush().out, "state")?.learned, undefined);
  });

  it("暂停 in the dance: nothing ends while paused; 继续 moves beat 0 and the end later, the moments before the pause again first", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    const start = s.d.state.routineStartAt!;
    const end = s.d.finishAt!;
    clock.advance(20_000);
    s.flush();
    s.handle(BOB, { t: "act", action: { type: "PAUSE" } });
    assert.equal(s.d.routine?.pausedAt, undefined, "only the host");
    s.handle(ANN, { t: "act", action: { type: "PAUSE" } });
    const pausedAt = clock.now - 995_000;
    assert.equal(s.d.routine?.pausedAt, pausedAt);
    assert.equal(last(s.flush().out, "state")?.routine?.pausedAt, pausedAt, "every page hears of it");
    assert.equal(anchorsOf(s.d.state.phase, s.d.state.routineStartAt, s.d.routine), null, "nothing plays on the pages");
    s.handle(ANN, { t: "act", action: { type: "PAUSE" } });
    assert.equal(last(s.flush().out, "error")?.code, "bad_phase", "paused already");
    // the end doesn't come while paused, however long
    clock.advance(end - pausedAt + 60_000);
    s.tick();
    assert.equal(s.d.state.phase, "dancing");
    assert.ok(s.nextWake()! > clock.now, "no alarm for the end");
    s.handle(ANN, { t: "act", action: { type: "RESUME" } });
    const at = clock.now - 995_000;
    const shift = at + RESUME_LEAD_MS - pausedAt;
    assert.equal(s.d.routine?.pausedAt, undefined);
    assert.equal(s.d.state.routineStartAt, start + shift);
    assert.equal(s.d.finishAt, end + shift);
    assert.equal(at + RESUME_LEAD_MS - s.d.state.routineStartAt!, pausedAt - start, "where the pause was, a moment and a half after 继续");
    assert.ok(last(s.flush().out, "state"), "every page hears of it");
    clock.advance(end + shift - at - 5);
    s.tick();
    assert.equal(s.d.state.phase, "dancing");
    clock.advance(10);
    s.tick();
    assert.equal(s.d.state.phase, "results");
  });

  it("暂停 during the teaching: the lead and the dance after it move later; nothing to pause before anything plays", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "PAUSE" } });
    assert.equal(last(s.flush().out, "error")?.code, "bad_phase", "nothing plays in the lobby");
    s.handle(ANN, { t: "act", action: { type: "RESUME" } });
    assert.equal(last(s.flush().out, "error")?.code, "bad_phase", "not paused");
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    const lead = s.d.routine!.leadStartAt!;
    const danceAt = s.d.danceAt!;
    clock.advance(30_000);
    s.handle(ANN, { t: "act", action: { type: "PAUSE" } });
    const p = clock.now - 995_000;
    clock.advance(Math.ceil(danceAt - p) + 10_000);
    s.tick();
    assert.equal(s.d.state.phase, "learning", "the dance waits for 继续");
    s.handle(ANN, { t: "act", action: { type: "RESUME" } });
    const shift = clock.now - 995_000 + RESUME_LEAD_MS - p;
    assert.equal(s.d.routine!.leadStartAt, lead + shift);
    assert.equal(s.d.danceAt, danceAt + shift);
    clock.advance(Math.ceil(danceAt + shift - (clock.now - 995_000)));
    s.tick();
    assert.equal(s.d.state.phase, "dancing");
    assert.equal(s.d.state.routineStartAt, danceStart(buildShow("square-easy", "learn")!, { leadStartAt: lead + shift, danceStartAt: null, fromBeat: 0 }));
  });

  it("再来一遍 and 会了，下一个: the part the room hears again from its count-in, or the next move; after the last one, the dance", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "LESSON", to: "next" } });
    assert.equal(last(s.flush().out, "error")?.code, "bad_phase", "no lesson in the lobby");
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    const show = buildShow("square-easy", "learn")!;
    const now = () => clock.now - 995_000;
    const beat = () => show.lead.filter((b) => s.d.routine!.leadStartAt! + b.at <= now()).length - 1;
    const first = (n: number, part: string) => show.lead.findIndex((b) => b.n === n && b.part === part);
    s.handle(BOB, { t: "act", action: { type: "LESSON", to: "next" } });
    assert.equal(last(s.flush().out, "error")?.code, "not_host");
    // in the warm-up, on: to the lesson's first count-in, a moment from now
    clock.advance(5_000);
    s.handle(ANN, { t: "act", action: { type: "LESSON", to: "next" } });
    assert.equal(s.d.routine!.leadStartAt! + show.lead[first(1, "look")]!.at, now() + LESSON_LEAD_MS);
    assert.equal(s.d.danceAt, s.d.routine!.leadStartAt! + show.leadMs, "the dance after it moves with it");
    assert.ok(last(s.flush().out, "state"), "every page hears of it");
    // well into the first move's look: once more
    clock.advance(LESSON_LEAD_MS + Math.ceil(show.lead[first(1, "look")]!.ms * 9.5));
    assert.equal(beat(), first(1, "look") + 9);
    s.handle(ANN, { t: "act", action: { type: "LESSON", to: "again" } });
    clock.advance(LESSON_LEAD_MS + 5);
    assert.equal(beat(), first(1, "look"));
    // got it: the second move
    s.handle(ANN, { t: "act", action: { type: "LESSON", to: "next" } });
    clock.advance(LESSON_LEAD_MS + 5);
    assert.equal(beat(), first(2, "look"));
    // not while it's paused
    s.handle(ANN, { t: "act", action: { type: "PAUSE" } });
    s.flush();
    s.handle(ANN, { t: "act", action: { type: "LESSON", to: "again" } });
    assert.equal(last(s.flush().out, "error")?.code, "bad_phase");
    s.handle(ANN, { t: "act", action: { type: "RESUME" } });
    // on past the last one: the dance, after its count-in
    for (let k = 0; k < 40 && s.d.state.phase === "learning"; k++) {
      s.handle(ANN, { t: "act", action: { type: "LESSON", to: "next" } });
      clock.advance(LESSON_LEAD_MS + 5);
    }
    assert.equal(s.d.state.phase, "dancing");
    assert.equal(s.d.danceAt, null);
  });

  it("the TV a moment behind: the part that's heard is the one that comes again, not the one about to be", () => {
    const { s, clock } = ready();
    s.d.state = { ...s.d.state, audioOffsetMs: 400 };
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    const show = buildShow("square-easy", "learn")!;
    const feet = show.lead.findIndex((b) => b.part === "feet");
    const at = s.d.routine!.leadStartAt! + show.lead[feet]!.at;
    // the feet's count-in has started on the TV's clock, but the room still hears the look's last beat
    clock.advance(Math.ceil(at + 100 - (clock.now - 995_000)));
    s.handle(ANN, { t: "act", action: { type: "LESSON", to: "again" } });
    const back = show.lead.findIndex((b) => b.n === show.lead[feet]!.n && b.part === "look");
    assert.equal(s.d.routine!.leadStartAt! + show.lead[back]!.at, clock.now - 995_000 + LESSON_LEAD_MS);
  });

  it("the teacher's voice: the host turns it off and on, any time, and every page hears of it", () => {
    const { s } = ready();
    s.flush();
    s.handle(BOB, { t: "act", action: { type: "VOICE", on: false } });
    assert.equal(last(s.flush().out, "error")?.code, "not_host");
    assert.equal((s.stateMsg() as { quiet?: boolean }).quiet, undefined);
    s.handle(ANN, { t: "act", action: { type: "VOICE", on: false } });
    assert.equal(last(s.flush().out, "state")?.quiet, true);
    s.handle(ANN, { t: "act", action: { type: "VOICE", on: false } });
    assert.deepEqual(s.flush().out, [], "off already");
    s.handle(ANN, { t: "act", action: { type: "VOICE", on: true } });
    assert.equal(last(s.flush().out, "state")?.quiet, undefined);
  });

  it("stopped while paused: back in the lobby nothing is paused", () => {
    const { s } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    s.handle(ANN, { t: "act", action: { type: "PAUSE" } });
    s.handle(ANN, { t: "act", action: { type: "BACK_TO_LOBBY" } });
    assert.equal(s.d.routine?.pausedAt, undefined);
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    assert.equal(s.d.routine?.pausedAt, undefined);
    assert.ok(anchorsOf(s.d.state.phase, s.d.state.routineStartAt, s.d.routine));
  });
});

describe("looking after the dancers", () => {
  it("every 3 dances the results say to have some water; half an hour on, to rest, and the half hour starts again", () => {
    const { s, clock } = ready();
    const room = (t: number) => t + 995_000;
    /** A dance from the lobby or the results (no warm-up) to its results: what they say. */
    const dance = () => {
      s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy", mode: "dance" } });
      s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
      clock.advance(room(s.d.state.routineStartAt! + 192 * BEAT + 1_000) - clock.now);
      s.handle(ANN, { t: "act", action: { type: "FINISH_NOW" } });
      assert.equal(s.d.state.phase, "results");
      return s.d.results?.remind;
    };
    assert.equal(dance(), undefined);
    assert.equal(dance(), undefined);
    assert.equal(dance(), "water", "the third");
    assert.equal(last(s.flush().out, "state")?.results?.remind, "water", "the TV and the phones get it");
    // (a long chat between dances counts: the room has been at it half an hour)
    clock.advance(25 * 60_000);
    assert.equal(dance(), "rest");
    assert.equal(dance(), undefined, "the half hour starts again with the next dance");
    assert.equal(dance(), "water", "the sixth");
    clock.advance(30 * 60_000);
    assert.equal(dance(), "rest");
    assert.equal(dance(), undefined);
    // a rest due on a third dance: the rest (its words say to have some water too)
    clock.advance(30 * 60_000);
    assert.equal(dance(), "rest", "the ninth");
    // a dance stopped before its end isn't one finished
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy", mode: "dance" } });
    s.handle(ANN, { t: "act", action: { type: "BACK_TO_LOBBY" } });
    assert.equal(s.d.danced, 9);
  });
});

describe("pages that drop", () => {
  it("the speaker gets a moment to come back; after that the room goes back to the lobby", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: METRONOME_ID } });
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    s.disconnect(SPEAKER);
    assert.equal(s.nextWake(), clock.now + SPEAKER_GRACE_MS);
    clock.advance(SPEAKER_GRACE_MS - 1);
    s.tick();
    assert.equal(s.d.state.phase, "dancing");
    s.connect(SPEAKER); // a reload, in time
    clock.advance(10);
    s.tick();
    assert.equal(s.d.state.phase, "dancing");
    s.disconnect(SPEAKER);
    clock.advance(SPEAKER_GRACE_MS);
    s.tick();
    assert.equal(s.d.state.phase, "lobby");
    assert.equal(s.d.state.speakerConnected, false);
    assert.equal(s.d.finishAt, null);
  });

  it("a phone keeps its seat for a while; gone for good, it's gone", () => {
    const { s, clock } = ready();
    s.disconnect(BOB);
    clock.advance(PLAYER_GRACE_MS - 1);
    s.tick();
    assert.equal(s.d.state.players.length, 2);
    s.connect(BOB, "Bob");
    clock.advance(PLAYER_GRACE_MS);
    s.tick();
    assert.equal(s.d.state.players.length, 2, "came back in time");
    s.disconnect(BOB);
    clock.advance(PLAYER_GRACE_MS);
    s.tick();
    assert.deepEqual(
      s.d.state.players.map((p) => [p.id, p.isHost]),
      [["ann-000001", true]],
    );
    assert.equal(s.d.state.phase, "lobby");
  });

  it("the host gone for good ends the room for everyone, the TV too, not handed on", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    s.flush();
    s.disconnect(ANN);
    clock.advance(PLAYER_GRACE_MS - 1);
    s.tick();
    assert.equal(s.d.state.phase, "learning", "a dropped connection keeps the room a while");
    clock.advance(1);
    s.tick();
    assert.equal(s.d.state.phase, "ended");
    const out = s.flush().out;
    assert.equal(last(out, "state")?.state.phase, "ended", "the phones and the TV are told");
    assert.equal(s.d.routine?.leadStartAt ?? null, null);
  });

  it("the host's goodbye (the page closed) ends the room a few seconds after, unless it's back (a reload)", () => {
    const { s, clock } = ready();
    // a reload: goodbye, the connection drops, back within HOST_BYE_MS
    s.handle(ANN, { t: "bye" });
    s.disconnect(ANN);
    clock.advance(HOST_BYE_MS - 1);
    s.connect(ANN, "Ann");
    clock.advance(PLAYER_GRACE_MS);
    s.tick();
    assert.equal(s.d.state.phase, "lobby", "back in time");
    // closed: goodbye, gone (the dropped connection doesn't put it off to PLAYER_GRACE_MS)
    s.handle(ANN, { t: "bye" });
    s.disconnect(ANN);
    clock.advance(HOST_BYE_MS);
    s.tick();
    assert.equal(s.d.state.phase, "ended");
  });

  it("a goodbye from anyone but the host changes nothing", () => {
    const { s, clock } = ready();
    s.handle(BOB, { t: "bye" });
    s.handle(SPEAKER, { t: "bye" });
    clock.advance(HOST_BYE_MS);
    s.tick();
    assert.equal(s.d.state.players.length, 2);
    assert.equal(s.d.state.phase, "lobby");
  });

  it("a room nobody uses is cleared after 12 hours", () => {
    const { s, clock } = ready();
    clock.advance(IDLE_MS - 1);
    assert.equal(s.expired(), false);
    clock.advance(1);
    assert.equal(s.expired(), true);
  });
});

describe("room codes", () => {
  it("4 characters from the alphabet", () => {
    let i = 0;
    assert.equal(makeCode("ABC", () => i++ % 3), "ABCA");
  });
});

describe("分两队比赛", () => {
  const CAT: From = { role: "player", playerId: "cat-000003" };
  const DAN: From = { role: "player", playerId: "dan-000004" };

  /** Ann, Bob and Cat dealt into teams in the lobby (Red, Blue, Red), then the dance danced. */
  function teamsDancing() {
    const r = ready();
    r.s.connect(CAT, "Cat");
    r.s.handle(ANN, { t: "act", action: { type: "TEAMS", on: true } });
    r.s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: "square-easy" } });
    r.s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    r.s.flush();
    return { ...r, room: (t: number) => t + 995_000, start: r.s.d.state.routineStartAt! };
  }

  it("the host turns it on between dances: everyone dealt into Red and Blue, the pages told", () => {
    const { s } = ready();
    s.handle(BOB, { t: "act", action: { type: "TEAMS", on: true } });
    assert.equal(last(s.flush().out, "error")?.code, "not_host");
    assert.equal(s.d.teams, undefined);
    s.handle(ANN, { t: "act", action: { type: "TEAMS", on: true } });
    assert.deepEqual(s.d.teams, { "ann-000001": 0, "bob-000002": 1 });
    const st = last(s.flush().out, "state")!;
    assert.deepEqual(st.teams, { "ann-000001": 0, "bob-000002": 1 });
    assert.deepEqual(st.teamWins, [0, 0]);
    // someone new: onto the smaller team (Red when level); someone gone: off theirs
    s.connect(CAT, "Cat");
    assert.equal(s.d.teams!["cat-000003"], 0);
    assert.deepEqual(last(s.flush().out, "state")!.teams, s.d.teams);
    s.handle(ANN, { t: "act", action: { type: "TEAM_SWAP", playerId: "cat-000003" } });
    assert.equal(s.d.teams!["cat-000003"], 1);
    s.handle(ANN, { t: "act", action: { type: "TEAM_SWAP", playerId: "nobody-00000" } });
    s.handle(ANN, { t: "act", action: { type: "KICK", playerId: "cat-000003" } });
    assert.deepEqual(s.d.teams, { "ann-000001": 0, "bob-000002": 1 });
    // dealt again: still one each, and the dances won start again
    s.d.teamWins = [2, 1];
    s.handle(ANN, { t: "act", action: { type: "TEAMS_SHUFFLE" } });
    assert.deepEqual(Object.values(s.d.teams!).sort(), [0, 1]);
    assert.deepEqual(s.d.teamWins, [0, 0]);
    // off: nothing about teams any more
    s.handle(ANN, { t: "act", action: { type: "TEAMS", on: false } });
    assert.equal(s.d.teams, undefined);
    const off = last(s.flush().out, "state")!;
    assert.equal("teams" in off, false);
    assert.equal("teamWins" in off, false);
  });

  it("not in the middle of a dance; the TV's floor carries the two scores, the results say who won and keep the tally", () => {
    const { s, clock, room, start } = dancing();
    s.handle(ANN, { t: "act", action: { type: "TEAMS", on: true } });
    assert.equal(last(s.flush().out, "error")?.code, "bad_phase");
    // (as if it had been turned on in the lobby)
    s.d.teams = { "ann-000001": 0, "bob-000002": 1 };
    s.d.teamWins = [0, 0];
    clock.advance(room(start + 8 * BEAT) - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: [0, 0, 0, 0, 0, 0, 0, 0] });
    s.handle(BOB, { t: "beats", from: 0, offs: [0, 0, 0, 0, null, null, null, null] });
    assert.deepEqual(last(s.flush().out, "floor")?.teams, [100, 50]);
    clock.advance(room(start + 192 * BEAT + 1_000) - clock.now);
    s.handle(ANN, { t: "act", action: { type: "FINISH_NOW" } });
    assert.equal(s.d.state.phase, "results");
    const t = s.d.results!.teams!;
    assert.deepEqual([t.winner, t.by, t.scores, t.wins], [0, "score", [4, 2], [1, 0]]);
    assert.deepEqual(s.d.teamWins, [1, 0]);
    assert.deepEqual(last(s.flush().out, "state")!.teamWins, [1, 0]);
  });

  it("someone who leaves in the middle of a dance still counts for their team, with the beats they missed", () => {
    const { s, clock, room, start } = dancing();
    s.d.teams = { "ann-000001": 0, "bob-000002": 1 };
    s.d.teamWins = [0, 0];
    clock.advance(room(start + 8 * BEAT) - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: [0, 0, 0, 0, 0, 0, 0, 0] });
    s.handle(BOB, { t: "beats", from: 0, offs: [0, 0, 0, 0, 0, 0, 0, 0] });
    s.flush();
    // Bob goes, for good
    s.disconnect(BOB);
    clock.advance(PLAYER_GRACE_MS + 1);
    s.tick();
    assert.equal(s.d.state.players.some((p) => p.id === "bob-000002"), false);
    assert.deepEqual(s.d.teams, { "ann-000001": 0 }, "off the team list");
    assert.deepEqual(s.d.danceTeams, { "ann-000001": 0, "bob-000002": 1 }, "but kept for this dance's score");
    clock.advance(room(start + 192 * BEAT + 1_000) - clock.now);
    s.handle(ANN, { t: "act", action: { type: "FINISH_NOW" } });
    const t = s.d.results!.teams!;
    assert.deepEqual([t.of, t.scores, t.counted, t.by], [{ "ann-000001": 0, "bob-000002": 1 }, [4, 4], [1, 1], "draw"], "Bob counts, over the whole dance");
    assert.equal(s.d.danceTeams, undefined, "cleared once the dance is over");
  });

  it("a team its last dancer left gets someone from the other, between dances (not the host)", () => {
    const { s, clock } = ready();
    s.connect(CAT, "Cat");
    s.handle(ANN, { t: "act", action: { type: "TEAMS", on: true } });
    assert.deepEqual(s.d.teams, { "ann-000001": 0, "bob-000002": 1, "cat-000003": 0 });
    s.disconnect(BOB);
    clock.advance(PLAYER_GRACE_MS + 1);
    s.tick();
    assert.deepEqual(s.d.teams, { "ann-000001": 0, "cat-000003": 1 }, "Cat crosses over to Blue");
    // the host can't move the only one on a team across (nobody to play against)
    s.handle(ANN, { t: "act", action: { type: "TEAM_SWAP", playerId: "ann-000001" } });
    assert.equal(last(s.flush().out, "error")?.code, "team_empty");
    s.connect(DAN, "Dan");
    assert.deepEqual(s.d.teams, { "ann-000001": 0, "cat-000003": 1, "dan-000004": 0 });
  });

  it("back in the middle of a dance after their seat had gone: the same team, counted from when they first came in", () => {
    const { s, clock, room, start } = teamsDancing();
    assert.deepEqual({ ...s.d.teams }, { "ann-000001": 0, "bob-000002": 1, "cat-000003": 0 });
    assert.deepEqual({ ...s.d.danceArrive }, { "ann-000001": 0, "bob-000002": 0, "cat-000003": 0 }, "there from the start");
    clock.advance(room(start + 8 * BEAT) - clock.now);
    s.disconnect(CAT);
    clock.advance(PLAYER_GRACE_MS + 1);
    s.tick();
    // Dan comes in at beat 80 (to Red: level), then Cat is back: Red, as she danced, not the smaller Blue
    s.connect(DAN, "Dan");
    s.connect(CAT, "Cat");
    assert.equal(s.d.teams!["cat-000003"], 0);
    assert.equal(s.d.danceArrive!["cat-000003"], 0, "her first coming in");
    assert.equal(s.d.danceArrive!["dan-000004"], 80);
  });

  it("这一段再来 from the first 8-count: the TV's team bar starts again at once", () => {
    const { s, clock, room, start } = teamsDancing();
    clock.advance(room(start + 4.5 * BEAT) - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: [0, 0, 0, 0] });
    s.flush();
    s.handle(ANN, { t: "act", action: { type: "RESTART_SECTION" } });
    assert.equal(s.d.routine?.fromBeat, 0);
    assert.deepEqual(last(s.flush().out, "floor")?.teams, [null, null]);
  });

  it("not for the metronome (a timing test, not a dance): no teams' bar, nothing about them in its results", () => {
    const { s, clock } = ready();
    s.handle(ANN, { t: "act", action: { type: "TEAMS", on: true } });
    s.handle(ANN, { t: "act", action: { type: "START_LEARNING", routineId: METRONOME_ID } });
    s.handle(ANN, { t: "act", action: { type: "START_DANCING" } });
    const start = s.d.state.routineStartAt!;
    clock.advance(start + 8 * 500 + 995_000 - clock.now);
    s.handle(ANN, { t: "beats", from: 0, offs: [0, 0, 0, 0, 0, 0, 0, 0] });
    const floor = last(s.flush().out, "floor")!;
    assert.equal("teams" in floor, false);
    clock.advance(start + 240 * 500 + 500 + 995_000 - clock.now);
    s.tick();
    assert.equal(s.d.state.phase, "results");
    assert.equal(s.d.results!.teams, undefined);
    assert.deepEqual(s.d.teamWins, [0, 0]);
  });
});
