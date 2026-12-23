// A new room is the nearest free one of a handful (server nearest.ts).
import assert from "node:assert/strict";
import test from "node:test";
import { nearest } from "../src/server/nearest";

interface Asked {
  here(): Promise<boolean>;
}
/** A room this far away, whose first answer waits for it to be made. */
function room(away: number, made = 0, taken = false): Asked {
  let asked = 0;
  return { here: () => new Promise<boolean>((answer) => setTimeout(() => answer(taken), away + (asked++ ? 0 : made))) };
}
const names = (found: { code: string }[]) => found.map((item) => item.code);

test("the nearest comes first, however long it took to be made; a taken one isn't offered", async () => {
  const found = await nearest([
    { code: "far", room: room(80) },
    { code: "taken", room: room(2, 0, true) },
    { code: "near", room: room(8, 45) },
    { code: "middle", room: room(30) }
  ]);
  assert.deepEqual(names(found).slice(0, 2), ["near", "middle"]);
  assert.ok(!names(found).includes("taken"));
  assert.ok(found[0].away >= 7 && found[0].away < 28, `${found[0].away} ms: its distance, not its making`);
});

test("nobody waits for one that never answers, or for one that fails", async () => {
  const from = Date.now();
  const found = await nearest<Asked>([
    { code: "lost", room: { here: () => new Promise<boolean>(() => undefined) } },
    { code: "broken", room: { here: () => Promise.reject(new Error("no")) } },
    { code: "here", room: room(10) }
  ]);
  assert.deepEqual(names(found), ["here"]);
  assert.ok(Date.now() - from < 400);
});

test("none free: none offered, and at once", async () => {
  assert.deepEqual(await nearest([]), []);
  assert.deepEqual(await nearest<Asked>([{ code: "a", room: room(3, 0, true) }, { code: "b", room: { here: () => Promise.reject(new Error("no")) } }]), []);
});
