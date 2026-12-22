// A won round's ring (src/client/ui/party.ts): the winner in the middle with nobody between them and the
// camera, everyone else round them, on the floor and not in each other's way; the walk there goes round
// the middle, not across it. And what the results say next (ui/Result.tsx).
import assert from "node:assert/strict";
import test from "node:test";
import { ARENA } from "../src/engine";
import { PARTY_FROM_MS, partySpots, partyStep, partyWay, type PartySpot } from "../src/client/ui/party";

const SCENE = 0.175;
/** a crowd scattered over the whole floor, the same every time for a seed */
function crowd(count: number, seed: number) {
  let state = seed;
  const next = () => ((state = (state * 1_103_515_245 + 12_345) % 2_147_483_648) / 2_147_483_648);
  return Array.from({ length: count }, () => ({ x: (next() - 0.5) * (ARENA.width - ARENA.marginX * 2) * SCENE, z: (next() - 0.5) * (ARENA.height - ARENA.marginY * 2) * SCENE }));
}

test("the crowd makes a ring round the winner, open towards the camera, wherever they won", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const bodies: ({ x: number; z: number } | null)[] = crowd(12 + (seed % 15), seed);
    // (someone has walked off at the end of the round)
    if (seed % 3 === 0) bodies[2] = null;
    const winner = seed % 2 ? 0 : 5;
    const spots = partySpots(bodies, winner);
    const middle = spots[winner]!;
    assert.equal(middle.facing, 0, "the winner faces the camera");
    const others: PartySpot[] = [];
    spots.forEach((spot, index) => {
      if (!bodies[index]) assert.equal(spot, null, "nobody who's gone comes back");
      else assert.ok(spot, "everyone who's there has a place");
      if (spot && index !== winner) others.push(spot);
    });
    for (const spot of others) {
      const angle = Math.abs(Math.atan2(spot.x - middle.x, spot.z - middle.z));
      assert.ok(angle >= 0.59, `nobody stands in front of the winner (${angle.toFixed(2)})`);
      assert.ok(Math.hypot(spot.x - middle.x, spot.z - middle.z) >= 2, "or on their toes");
    }
    for (let a = 0; a < others.length; a++)
      for (let b = a + 1; b < others.length; b++) assert.ok(Math.hypot(others[a].x - others[b].x, others[a].z - others[b].z) > 0.8, "and they have room to dance");
  }
});

test("one other, or nobody: still a picture", () => {
  assert.deepEqual(partySpots([{ x: 1, z: 1 }], 0), [{ x: 1, z: 1, facing: 0 }]);
  const [winner, friend] = partySpots([{ x: 0, z: 0 }, { x: 0, z: 3 }], 0);
  assert.ok(friend!.z < winner!.z, "the one friend dances behind them");
  assert.deepEqual(partySpots([null, { x: 0, z: 0 }], 0), [null, null], "no winner on the floor: no ring");
});

test("the walk to the ring starts once the blow has landed, goes round the middle, and ends on the spot", () => {
  assert.equal(partyStep(PARTY_FROM_MS - 1, 0), 0);
  assert.equal(partyStep(PARTY_FROM_MS + 4_000, 1), 1);
  const middle = { x: 0, z: 0 };
  const from = { x: 0.2, z: 3 };
  const to = { x: 0.4, z: -2.2, facing: 0 };
  let nearest = Infinity;
  let last = from;
  for (let k = 0; k <= 1.0001; k += 0.02) {
    const at = partyWay(from, to, middle, Math.min(1, k));
    nearest = Math.min(nearest, Math.hypot(at.x, at.z));
    assert.ok(Math.hypot(at.x - last.x, at.z - last.z) < 0.35, "no jumps");
    last = at;
  }
  assert.ok(nearest > 2, `from the front to the back without walking through the winner (${nearest.toFixed(2)})`);
  assert.deepEqual({ x: last.x, z: last.z }, { x: to.x, z: to.z });
});
