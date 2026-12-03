// Each dancer's stars (src/shared/stars.ts).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { starsOf } from "../src/shared/stars";

describe("stars", () => {
  it("0 to 5 from the score, a superstar near 100", () => {
    assert.deepEqual(starsOf(0), { stars: 0, superstar: false });
    assert.deepEqual(starsOf(14), { stars: 0, superstar: false });
    assert.deepEqual(starsOf(15), { stars: 1, superstar: false });
    assert.deepEqual(starsOf(54), { stars: 2, superstar: false });
    assert.deepEqual(starsOf(75), { stars: 4, superstar: false });
    assert.deepEqual(starsOf(90), { stars: 5, superstar: false });
    assert.deepEqual(starsOf(95), { stars: 5, superstar: true });
    assert.deepEqual(starsOf(100), { stars: 5, superstar: true });
  });
});
