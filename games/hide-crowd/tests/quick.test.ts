// How quickly a room answers a thumb (Steve, 2026-12-22: "多人联机玩起来还是会有延迟"): a punch is seen to
// begin at once and lands when it's due, not with the next step; and a phone's line is given back to it out
// of its own wind-up, so that the blow lands on its screen 160 ms after the press, near or far. The room is
// run here as the server runs it (worker.ts `step`, `plan`): a beat, and a timer for what comes between.
import assert from "node:assert/strict";
import test from "node:test";
import { DECOY_MS, PUNCH_COOLDOWN_MS, PUNCH_OUT_MS, PUNCH_WINDUP_MS, SIMULATION_STEP_MS as STEP, STOP_GRACE_MS, WINDUP_LEAST_MS, asFromAPhone, characterForOwner, momentAt, nextPunch, startDistract, startPunch } from "../src/engine";
import type { RoomView } from "../src/room/protocol";
import { Room } from "../src/room/room";

const A = "phone-aaaa";
const B = "phone-bbbb";
const START = 5_000_000;

/** Two phones face to face in a round of 混战, and the server's beat and its timers for what lands between. */
function duel(play: "classic" | "statues" = "classic", seed = 11) {
  const room = Room.create("1234", START, seed, { play }, { duel: true });
  assert.equal(room.join(A, "A", "zh", "player", START), "ok");
  assert.equal(room.join(B, "B", "zh", "player", START), "ok");
  room.claimHost(START);
  room.st.crew = [];
  room.handle(A, { t: "start" }, START);
  const server = {
    room,
    now: room.st.game!.startedAt,
    beatAt: 0,
    /** every frame sent: when, and what A's phone was sent */
    frames: [] as { at: number; view: RoomView }[],
    show() {
      server.frames.push({ at: server.now, view: room.view(A, "player", room.st.game!.lastTickAt) });
    },
    say(id: string, message: Parameters<Room["handle"]>[1]) {
      room.handle(id, message, server.now);
      if (room.takeNews()) server.show();
    },
    /** on to `until`: each beat, and whatever begins or lands between two of them at its own moment */
    run(until: number) {
      for (;;) {
        const beat = server.beatAt + STEP;
        const due = room.nextPunch();
        const next = due !== null && due < beat ? due : beat;
        if (next > until) break;
        server.now = next;
        if (next === beat) server.beatAt = beat;
        room.advance(next, next === beat);
        server.show();
      }
      server.now = until;
    }
  };
  server.beatAt = server.now;
  room.advance(server.now, true);
  return server;
}
const mine = (view: RoomView) => view.game!.avatars.find((avatar) => avatar.me)!;

test("a punch lands on the phone that threw it 160 ms after the press, whatever its line, and its next one is as soon ready", () => {
  for (const trip of [0, 30, 60, 90, 120]) {
    for (const after of [3, 17, 38]) {
      const server = duel();
      server.say(A, { t: "line", behind: trip, trip, late: 0, fps: 60 });
      server.run(server.now + 200);
      const pressed = server.now + after;
      // (a trip is half the way there and half the way back)
      server.run(pressed + trip / 2);
      server.frames.length = 0;
      server.say(A, { t: "punch" });
      assert.equal(server.frames.length, 1, "seen to begin at once");
      assert.equal(mine(server.frames[0].view).p, "windup");
      assert.equal(server.frames[0].view.game!.off, server.now - server.beatAt);
      const ready = server.frames[0].view.game!.me!.punchReadyAt;
      server.run(pressed + 600);
      const landed = server.frames.find((frame) => frame.view.game!.events.some((event) => event.t === "tag" && event.byYou));
      assert.ok(landed, "they're face to face");
      assert.equal(landed.at + trip / 2 - pressed, PUNCH_WINDUP_MS, `a trip of ${trip} ms`);
      assert.equal(ready + trip / 2 - pressed, PUNCH_COOLDOWN_MS);
    }
  }
});

test("a quick turn and a punch hit as surely from far away as from near by: thrown from where the phone draws its own body", () => {
  const outcome = (trip: number, turnFirst: number) => {
    const server = duel();
    server.say(A, { t: "line", behind: trip, trip, late: 0, fps: 60 });
    // (behind A's back: B stands to the left, and A looks right)
    const place = () => {
      const [a, b] = [A, B].map((id) => characterForOwner(server.room.st.game!, id)!);
      Object.assign(a, { x: 50, y: 29, facing: 0, velocity: { x: 0, y: 0 } });
      Object.assign(b, { x: 44.5, y: 29, facing: 0, velocity: { x: 0, y: 0 } });
      for (const other of server.room.st.game!.characters) if (other !== a && other !== b) Object.assign(other, { x: 95, y: 52 });
    };
    server.run(server.now + 200);
    place();
    const turned = server.now + 7 + trip / 2;
    server.run(turned);
    server.say(A, { t: "move", x: -0.55, y: 0 });
    server.run(turned + turnFirst);
    server.say(A, { t: "punch" });
    server.say(A, { t: "move", x: -0.55, y: 0 });
    server.run(turned + turnFirst + 300);
    return server.room.st.game!.events.filter((event) => event.actor === A).map((event) => event.t).at(-1);
  };
  // (from right beside the room: too soon after the turn misses, a moment later hits)
  assert.equal(outcome(0, 10), "swing");
  assert.equal(outcome(0, 130), "tag");
  for (const trip of [40, 80, 120]) {
    assert.equal(outcome(trip, 130), "tag", `${trip} ms away`);
    assert.equal(outcome(trip, 10), "swing", `${trip} ms away: no better than near by`);
  }
});

test("a line further than the room can make up for still leaves everyone a wind-up to see, and nobody's word counts for more", () => {
  const server = duel();
  server.say(A, { t: "line", behind: 5_000, trip: -3, late: Number.NaN, fps: 1e9 });
  assert.deepEqual(server.room.roundLines(), [{ behind: 1_000, trip: 0, late: 0, fps: 240 }]);
  server.run(server.now + 200);
  server.say(A, { t: "punch" });
  const body = characterForOwner(server.room.st.game!, A)!;
  assert.equal(body.attackResolveAt! - body.attackFrom!, WINDUP_LEAST_MS);
  // (a big screen throws no punches: its word on its line is nobody's business)
  server.room.join("screen-1", "TV", "zh", "screen", server.now);
  server.room.handle("screen-1", { t: "line", behind: 90, trip: 90, late: 0, fps: 60 }, server.now);
  assert.equal(server.room.roundLines().length, 1);
});

test("the lines are the round's own: known from its first punch, whoever said it in the lobby or before", () => {
  const room = Room.create("1234", START, 5, { play: "classic" });
  room.join(A, "A", "zh", "player", START);
  room.join(B, "B", "zh", "player", START);
  room.claimHost(START);
  room.handle(A, { t: "line", behind: 70, trip: 60, late: 10, fps: 60 }, START);
  room.handle(A, { t: "start" }, START);
  assert.deepEqual(room.st.game!.behind, { [A]: 70 });
  room.handle(B, { t: "line", behind: 30, trip: 25, late: 5, fps: 60 }, START + 100);
  assert.deepEqual(room.st.game!.behind, { [A]: 70, [B]: 30 });
});

test("a punch the rules turn down is no news, and nothing but a punch is told before the next step", () => {
  const server = duel();
  server.run(server.now + 220);
  server.say(A, { t: "punch" });
  assert.equal(server.frames.pop()!.view.game!.off, 20);
  server.frames.length = 0;
  server.run(server.now + 7);
  // (still in its wait; and blending in shows with the crowd's own next step)
  server.say(A, { t: "punch" });
  server.say(B, { t: "blend" });
  assert.equal(server.frames.length, 0);
});

test("a distraction's passer-by, and a computer's punch, are thrown as one of the phones here throws", () => {
  const server = duel();
  server.say(A, { t: "line", behind: 50, trip: 50, late: 0, fps: 60 });
  server.say(B, { t: "line", behind: 50, trip: 50, late: 0, fps: 60 });
  server.run(server.now + 200);
  const { now } = server;
  const game = startDistract(server.room.st.game!, A, now);
  const decoy = game.characters.find((body) => typeof body.decoyAt === "number")!;
  assert.equal(decoy.pose, "windup");
  assert.equal(nextPunch(game), now + PUNCH_WINDUP_MS - 50, "its fist is out as soon as theirs would be");
  server.room.st.game = game;
  server.frames.length = 0;
  server.run(now + DECOY_MS);
  const at = game.characters.indexOf(decoy);
  const poses = server.frames.map((frame) => [frame.at - now, frame.view.game!.avatars[at].p] as const);
  assert.equal(poses.find(([, pose]) => pose === "punch")![0], PUNCH_WINDUP_MS - 50);
  assert.ok(poses.filter(([, pose]) => pose === "punch").at(-1)![0] <= PUNCH_WINDUP_MS - 50 + PUNCH_OUT_MS);
  // (a computer's: somewhere after the step it thought in, never on it)
  const thrown = startPunch(server.room.st.game!, B, server.now, asFromAPhone(server.room.st.game!, server.now, () => 0.5));
  const body = characterForOwner(thrown, B)!;
  assert.ok(body.attackFrom! > server.now && body.attackFrom! < server.now + STEP && body.pose !== "windup");
  assert.equal(body.attackResolveAt! - body.attackFrom!, PUNCH_WINDUP_MS - 50);
});

test("on every other screen a punch looks the same whoever threw it: a thumb, a computer, a passer-by, a distraction's", () => {
  // three phones near and far, their thumbs at any moment, and two computers; what the big screen is sent of it
  const lines = { [A]: 35, [B]: 80, "phone-cccc": 115 } as Record<string, number>;
  const kinds = new Map<string, { offs: number[]; windups: number[] }>();
  let dice = 7;
  const chance = () => (dice = (dice * 48271) % 0x7fffffff) / 0x7fffffff;
  for (let round = 0; round < 10; round++) {
    const room = Room.create("1234", START, 100 + round, { play: "classic" });
    for (const [index, id] of Object.keys(lines).entries()) assert.equal(room.join(id, `P${index}`, "zh", "player", START), "ok");
    room.st.settings.match = false;
    room.st.crew = [1, 2];
    room.claimHost(START);
    for (const [id, behind] of Object.entries(lines)) room.handle(id, { t: "line", behind, trip: behind, late: 0, fps: 60 }, START);
    room.handle(room.st.hostId!, { t: "start" }, START);
    let beatAt = room.st.game!.startedAt;
    room.advance(beatAt, true);
    const presses = Object.fromEntries(Object.keys(lines).map((id) => [id, beatAt + 500 + chance() * 3_000]));
    const begun = new Map<number, { at: number; kind: string }>();
    const poses: string[] = [];
    const screen = (now: number) => {
      const game = room.view("tv-000001", "screen", now).game!;
      const drill = game.moment?.kind === "drill";
      game.avatars.forEach((avatar, index) => {
        const body = room.st.game!.characters[index];
        const before = poses[index];
        poses[index] = avatar.p;
        if (drill || before === undefined) begun.delete(index);
        else if (avatar.p === "windup" && before !== "windup") {
          const kind = body.kind !== "npc" ? (body.ownerId! in lines ? "thumb" : "computer") : typeof body.decoyAt === "number" ? "distraction" : "crowd";
          begun.set(index, { at: now, kind });
          const of = kinds.get(kind) ?? kinds.set(kind, { offs: [], windups: [] }).get(kind)!;
          of.offs.push(game.off ?? 0);
        } else if (before === "windup" && (avatar.p === "punch" || avatar.p === "stunned") && begun.has(index)) {
          // (landed, or stopped as it landed on a passer-by; knocked down on the way, it says nothing)
          const start = begun.get(index)!;
          if (avatar.p === "punch" || body.attackResolveAt === now) kinds.get(start.kind)!.windups.push(now - start.at);
          begun.delete(index);
        }
      });
    };
    while (room.st.game!.phase === "playing") {
      const next = Math.min(beatAt + STEP, room.nextPunch() ?? Infinity, ...Object.values(presses).map(Math.ceil));
      if (next === beatAt + STEP) beatAt = next;
      room.advance(next, next === beatAt);
      screen(next);
      for (const id of Object.keys(presses)) {
        if (Math.ceil(presses[id]) > next) continue;
        room.handle(id, chance() < 0.02 ? { t: "distract" } : { t: "punch" }, next);
        if (room.takeNews()) screen(next);
        presses[id] = next + 900 + chance() * 2_500;
      }
    }
  }
  const allowed = new Set(Object.values(lines).map((behind) => PUNCH_WINDUP_MS - behind));
  for (const kind of ["thumb", "computer", "crowd", "distraction"]) {
    const { offs, windups } = kinds.get(kind) ?? { offs: [], windups: [] };
    assert.ok(offs.length >= 8 && windups.length >= 5, `${kind}: ${offs.length} seen`);
    // it begins between two of the room's steps, anywhere between them, and winds up as long as one of the phones' own
    const onBeat = offs.filter((off) => off === 0).length / offs.length;
    assert.ok(onBeat <= 0.12, `${kind}: ${Math.round(onBeat * 100)}% on the beat`);
    const middle = offs.reduce((sum, off) => sum + off, 0) / offs.length;
    assert.ok(middle > 14 && middle < 36, `${kind}: begins ${middle.toFixed(1)} ms after a step`);
    for (const windup of windups) assert.ok(allowed.has(windup), `${kind}: ${windup} ms`);
  }
});

test("in the theatre's drill a punch waits for the beat, with the whole crowd's", () => {
  const server = duel();
  const game = server.room.st.game!;
  game.arena = "gallery";
  let at = game.startedAt;
  while (at < game.endsAt && momentAt(game, at)?.kind !== "drill") at += STEP;
  assert.ok(at < game.endsAt, "a round at the theatre has its drill");
  game.lastTickAt = at;
  server.beatAt = server.now = at;
  server.room.advance(at, true);
  server.frames.length = 0;
  server.now = at + 12;
  server.say(A, { t: "punch" });
  assert.equal(characterForOwner(server.room.st.game!, A)!.pose, "windup", "thrown all the same");
  assert.equal(server.frames.length, 0);
  assert.equal(server.room.nextPunch(), null);
});

test("木头人: a phone further away has as much longer to let go of its stick", () => {
  // (the rules' own beat: engine modes.ts; here only that the stare's grace knows the line)
  for (const [behind, longer] of [[0, 0], [80, 80], [900, PUNCH_WINDUP_MS - WINDUP_LEAST_MS]] as const) {
    const server = duel("statues", 21);
    server.say(A, { t: "line", behind, trip: behind, late: 0, fps: 60 });
    server.say(B, { t: "line", behind: 0, trip: 1, late: 0, fps: 60 });
    let stop = 0;
    let caught = 0;
    for (let now = server.now; now < server.now + 60_000 && !caught; now += 10) {
      const beat = server.room.view(A, "player", now).game?.beat;
      if (beat?.phase === "stop" && !stop) stop = now - beat.sinceMs;
      // (pushing on right through the stare)
      server.room.handle(A, { t: "move", x: 0.2, y: 0 }, now);
      server.room.advance(now);
      if (server.room.st.game!.statues!.caught[A]) caught = now;
    }
    assert.ok(stop && caught, "seen in the end");
    assert.ok(caught - stop >= STOP_GRACE_MS + longer && caught - stop <= STOP_GRACE_MS + longer + 20, `${caught - stop} ms into the stare, ${behind} ms away`);
  }
});
