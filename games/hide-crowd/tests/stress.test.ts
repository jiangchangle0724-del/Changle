import assert from "node:assert/strict";
import test from "node:test";
import { SIMULATION_STEP_MS } from "../src/engine";
import { Room } from "../src/room/room";
import { evening } from "./stress/evening";

function duel() {
  const room = Room.create("1234", 0, 1, {}, { duel: true });
  room.join("player-1", "A", "en", "player", 0);
  room.join("player-2", "B", "en", "player", 0);
  room.handle("player-1", { t: "start" }, 0);
  return room;
}

// A malformed stick packet could interrupt the room's message handler.
test("move tolerates a JSON object that cannot be converted to a number", () => {
  const room = duel();
  room.handle("player-1", JSON.parse('{"t":"move","x":{"toString":0},"y":0}'), 0);
  room.advance(50);
  assert.equal(room.view("player-2", "player", 50).phase, "playing");
});

// A punch the room has taken is thrown: a phone whose line drops as its fist goes out (150 ms) still
// lands it, as on every other screen (decided 2026-12-21: a blip of the line shouldn't rob a punch).
test("a punch the room has taken still lands if its phone drops out as it winds up", () => {
  const room = duel();
  room.handle("player-1", { t: "punch" }, 0);
  room.presence("player-1", false, 0);
  for (let tick = 1; tick <= 4; tick++) room.advance(tick * SIMULATION_STEP_MS);
  assert.equal(room.view("player-2", "player", 4 * SIMULATION_STEP_MS).players[0].score, 1);
});

// Nine phones; three with two TVs on the production clock; six in a full knockout; a table of fifteen; and five
// on the production clock, one of them by a light switch as the round counts down.
const fixed = [7, 9, 5, 4, 6];
const { STRESS_SEED, STRESS_ROUNDS } = process.env;
const seeds = STRESS_SEED !== undefined ? [Number(STRESS_SEED)]
  : STRESS_ROUNDS ? Array.from({ length: Number(STRESS_ROUNDS) }, (_, i) => i + 1) : fixed;
assert(seeds.length && seeds.every(Number.isSafeInteger));
for (const seed of seeds) {
  test(`room evening STRESS_SEED=${seed}`, () => {
    const expected = evening(seed, false);
    evening(seed, false, expected);
    evening(seed, true, expected);
  });
}
