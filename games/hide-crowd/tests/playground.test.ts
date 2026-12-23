// The lobby's warm-up: whoever's in the lobby is in the crowd on the big screen, walks by their phone's
// stick, and knocks a friend into another body; the room only passes the sticks on.
import assert from "node:assert/strict";
import test from "node:test";
import { DROPPED_IN_MS, openPlayground, PLAYED_MS, WarmUp } from "../src/client/playground";
import { advanceMatch, createMatch, PUNCH_WINDUP_MS, SIMULATION_STEP_MS, STUN_MS } from "../src/engine";
import { Room } from "../src/room/room";
import { pageClock } from "./page";

const NOW = 1_000_000;

function run(warm: WarmUp, from: number, ms: number, each?: (now: number) => void): number {
  let now = from;
  for (; now < from + ms; now += SIMULATION_STEP_MS) {
    each?.(now);
    warm.step(now);
  }
  return now;
}

test("everyone in the lobby steps into someone in the crowd, and out of it when they leave", () => {
  const warm = new WarmUp("plaza", NOW, 7);
  const empty = warm.step(NOW);
  assert.ok(empty.avatars.length >= 14 && empty.avatars.every((avatar) => avatar.n === undefined));
  warm.gather([{ seat: 0, name: "Steve" }, { seat: 3, name: "小美" }], NOW);
  const two = warm.step(NOW + 50);
  assert.equal(two.avatars.length, empty.avatars.length, "nobody appears out of nowhere: they step into passers-by");
  assert.deepEqual(two.avatars.filter((avatar) => avatar.live).map((avatar) => [avatar.n, avatar.s]).sort(), [["Steve", 0], ["小美", 3]].sort());
  // (told the same again: nothing changes; a new name shows)
  const at = warm.body(0)!;
  warm.gather([{ seat: 0, name: "Steve J" }, { seat: 3, name: "小美" }], NOW + 50);
  assert.deepEqual(warm.body(0), at);
  assert.ok(warm.step(NOW + 100).avatars.some((avatar) => avatar.n === "Steve J"));
  warm.gather([{ seat: 3, name: "小美" }], NOW + 100);
  const one = warm.step(NOW + 150);
  assert.equal(one.avatars.filter((avatar) => avatar.live).length, 1);
  assert.equal(one.avatars.length, empty.avatars.length);
  assert.equal(warm.body(0), null);
});

test("a stick walks its player, and lets go of itself when the phone goes quiet", () => {
  const warm = new WarmUp("market", NOW, 11);
  warm.gather([{ seat: 1, name: "Mia" }], NOW);
  const from = warm.body(1)!;
  let now = run(warm, NOW, 900, (at) => warm.stick(1, 0, from.y > 29 ? -1 : 1, at));
  const moved = warm.body(1)!;
  assert.ok(Math.abs(moved.y - from.y) > 5, `${from.y} to ${moved.y}`);
  now = run(warm, now, 1_200);
  const stopped = warm.body(1)!;
  run(warm, now, 600);
  assert.ok(Math.hypot(warm.body(1)!.x - stopped.x, warm.body(1)!.y - stopped.y) < 2.5, "nothing heard: it stands (the crowd may nudge it)");
  // (nobody has that colour)
  warm.stick(5, 1, 0, now);
  warm.punch(5, now);
});

test("the big screen stays on the floor while somebody has just dropped in or is playing, then goes back to its title picture", () => {
  const warm = new WarmUp("gallery", NOW, 3);
  assert.equal(warm.step(NOW).playing, false, "nobody in yet");
  warm.gather([{ seat: 0, name: "Steve" }], NOW);
  assert.equal(warm.step(NOW + 50).playing, true, "they drop in");
  assert.equal(warm.step(NOW + DROPPED_IN_MS + 50).playing, false);
  // (told the same again: nobody new)
  warm.gather([{ seat: 0, name: "Steve" }], NOW + DROPPED_IN_MS + 60);
  assert.equal(warm.step(NOW + DROPPED_IN_MS + 100).playing, false);
  // a push brings it back, letting go doesn't keep it
  const later = NOW + 60_000;
  warm.stick(0, 0.5, 0, later);
  warm.stick(0, 0, 0, later + 1_000);
  assert.equal(warm.step(later + PLAYED_MS - 100).playing, true);
  assert.equal(warm.step(later + PLAYED_MS + 100).playing, false);
  warm.punch(0, later + 30_000);
  assert.equal(warm.step(later + 30_050).playing, true);
});

test("the warm-up walks on from the crowd the demo was showing: every body where it stood, its players passers-by now", () => {
  const players = [0, 1, 2, 3].map((index) => ({ id: `computer-${index}`, name: `C${index}` }));
  const round = advanceMatch(createMatch(players, NOW, 9, "market"), NOW + 50, {});
  const warm = new WarmUp("market", NOW + 60, 1, undefined, round);
  const frame = warm.step(NOW + 60);
  assert.equal(frame.avatars.length, round.characters.length);
  assert.ok(frame.avatars.every((avatar, index) => Math.hypot(avatar.x - round.characters[index].x, avatar.y - round.characters[index].y) < 1 && avatar.n === undefined));
  // (another place, or a round that's over: a crowd of its own)
  assert.ok(new WarmUp("plaza", NOW, 1, undefined, round).step(NOW).avatars.length >= 14);
  assert.ok(new WarmUp("market", NOW, 1, undefined, { ...round, phase: "over" }).step(NOW).avatars.length >= 14);
});

test("a punch that finds a friend knocks them into another body, and says so; nothing ends it", () => {
  const bonks: [number, number][] = [];
  const warm = new WarmUp("plaza", NOW, 5, (by, who) => bonks.push([by, who]));
  warm.gather([{ seat: 0, name: "Steve" }, { seat: 1, name: "Mia" }], NOW);
  let now = NOW;
  // walk up to them and swing until it lands (whoever else is in the way goes down first)
  for (let tries = 0; tries < 1_200 && !bonks.length; tries++, now += SIMULATION_STEP_MS) {
    const me = warm.body(0)!;
    const them = warm.body(1)!;
    const away = Math.hypot(them.x - me.x, them.y - me.y) || 1;
    warm.stick(0, (them.x - me.x) / away, (them.y - me.y) / away, now);
    if (away < 7) warm.punch(0, now);
    warm.step(now);
  }
  assert.deepEqual(bonks[0], [0, 1]);
  const fell = warm.body(1)!;
  now = run(warm, now, STUN_MS + 200);
  const up = warm.body(1)!;
  assert.ok(Math.hypot(up.x - fell.x, up.y - fell.y) > 10, "up again in another body, away from the blow");
  // half an hour on, it's still going
  const later = warm.step(now + 30 * 60_000);
  assert.equal(later.avatars.filter((avatar) => avatar.live).length, 2);
});

test("the room passes sticks, punches and knock-outs on, only in the lobby, only to a big screen with a warm-up", () => {
  const room = Room.create("1234", NOW, 1);
  room.join("player-one-1", "Steve", "zh", "player", NOW);
  room.join("player-two-2", "Mia", "en", "player", NOW + 1);
  room.join("screen-one-1", "TV", "zh", "screen", NOW + 2);
  room.join("screen-two-2", "TV", "zh", "screen", NOW + 3);
  const said = () => room.takeRelays();
  // no warm-up up yet: nothing is said on
  room.handle("player-one-1", { t: "warm", x: 1, y: 0 }, NOW + 10);
  assert.deepEqual(said(), []);
  assert.equal(room.view("player-one-1", "player", NOW + 10).stage, false);
  // (a phone can't say it has one)
  room.handle("player-one-1", { t: "stage", on: true }, NOW + 11);
  assert.equal(room.view("player-one-1", "player", NOW + 11).stage, false);
  room.handle("screen-one-1", { t: "stage", on: true }, NOW + 12);
  assert.equal(room.view("player-one-1", "player", NOW + 12).stage, true);
  room.takeDirty();
  room.handle("player-one-1", { t: "warm", x: 3, y: 0 }, NOW + 60);
  assert.deepEqual(said(), [{ to: ["screen-one-1"], message: { t: "warm", seat: 0, x: 1, y: 0 } }]);
  // (too soon after the last, unless it's letting go)
  room.handle("player-one-1", { t: "warm", x: 0, y: 1 }, NOW + 70);
  room.handle("player-one-1", { t: "warm", x: 0, y: 0 }, NOW + 71);
  assert.deepEqual(said().map((relay) => relay.message), [{ t: "warm", seat: 0, x: 0, y: 0 }]);
  room.handle("player-two-2", { t: "warmPunch" }, NOW + 80);
  assert.deepEqual(said(), [{ to: ["screen-one-1"], message: { t: "warmPunch", seat: 1 } }]);
  // a knock-out goes to the two it's about, each with the other's name
  room.handle("screen-one-1", { t: "bonk", by: 1, who: 0 }, NOW + 90);
  assert.deepEqual(said(), [
    { to: ["player-two-2"], message: { t: "bonk", down: false, name: "Steve", seat: 0 } },
    { to: ["player-one-1"], message: { t: "bonk", down: true, name: "Mia", seat: 1 } }
  ]);
  // (a phone can't say one, nor a second screen, with a crowd of its own, and nobody knocks themselves out)
  room.handle("screen-two-2", { t: "stage", on: true }, NOW + 91);
  room.takeDirty();
  room.handle("screen-two-2", { t: "bonk", by: 1, who: 0 }, NOW + 91);
  room.handle("player-one-1", { t: "bonk", by: 0, who: 1 }, NOW + 91);
  room.handle("screen-one-1", { t: "bonk", by: 1, who: 1 }, NOW + 92);
  room.handle("player-one-1", { t: "warm", x: { a: 1 } as unknown as number, y: 0 }, NOW + 200);
  assert.deepEqual(said(), []);
  assert.equal(room.takeDirty(), false, "none of it is worth storing");
  // once a round is on, it's over
  room.handle("player-one-1", { t: "start" }, NOW + 300);
  assert.equal(room.playing, true);
  room.handle("player-one-1", { t: "warm", x: 1, y: 0 }, NOW + 400);
  assert.deepEqual(said(), []);
});

test("the big screen answers a phone's push, turn and punch at once, and the punch lands when it's due", () => {
  const page = pageClock(NOW);
  const real = Date.now;
  const world = globalThis as { window?: unknown; document?: unknown };
  world.window = page.window;
  world.document = { hidden: false };
  Date.now = () => page.now;
  try {
    const frames: { at: number; poses: string[]; swings: number }[] = [];
    const opened = openPlayground({
      arena: "plaza",
      onFrame: (frame) => frames.push({ at: page.now, poses: frame.avatars.filter((avatar) => avatar.live).map((avatar) => avatar.p), swings: frame.impact.id }),
      onBonk: () => undefined
    });
    opened.gather([{ seat: 2, name: "Mia" }]);
    const beats = (count: number) => {
      for (let beat = 0; beat < count; beat++) {
        page.pass(SIMULATION_STEP_MS);
        page.beat();
      }
    };
    beats(4);
    const count = () => frames.length;
    // a push: shown as it comes, 23 ms after a step, not 27 ms later with the next
    page.pass(23);
    let before = count();
    opened.stick(2, 0.55, 0);
    assert.equal(count(), before + 1);
    // (and the thumb wandering on goes with the steps; a turn hard on its heels waits for one too)
    opened.stick(2, 0.55, 0.1);
    opened.stick(2, -0.55, 0);
    assert.equal(count(), before + 1);
    page.pass(27);
    page.beat();
    // a punch: wound up at once, and out 160 ms after the thumb
    page.pass(31);
    before = count();
    const thrown = page.now;
    opened.punch(2);
    assert.equal(count(), before + 1);
    assert.deepEqual(frames.at(-1)!.poses, ["windup"]);
    page.pass(19);
    page.beat();
    beats(5);
    assert.equal(frames.find((frame) => frame.at > thrown && frame.poses[0] !== "windup")!.at, thrown + PUNCH_WINDUP_MS);
    // (a punch in the wait after it is nothing to show)
    page.pass(30);
    before = count();
    opened.punch(2);
    assert.equal(count(), before);
    opened.close();
  } finally {
    Date.now = real;
    delete world.window;
    delete world.document;
  }
});
