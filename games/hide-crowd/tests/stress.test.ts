import assert from "node:assert/strict";
import test from "node:test";
import { Room } from "../src/room/room";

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
