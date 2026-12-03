// The results' highlight (src/client/coach/clip.ts bestClip): the best eight beats danced with a camera.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bestClip, type Take } from "../src/client/coach/clip";

/** A take: frames every 80 ms for `secs`, and a rating every half second (`rate(k)` for the k-th beat). */
function take(secs: number, rate: (k: number) => number, gold = -1): Take {
  const frames = [];
  for (let at = 0; at < secs * 1000; at += 80) frames.push({ at, p: Array.from({ length: 30 }, () => 0) });
  const rated = [];
  for (let k = 0; (k + 2) * 500 < secs * 1000; k++) rated.push({ at: 1000 + k * 500, r: rate(k), gold: k === gold });
  return { frames, rated };
}

describe("the results' highlight", () => {
  it("the best eight beats in a row, of the best dancer, with their frames", () => {
    const takes = new Map<string, Take>([
      ["ann", take(30, (k) => (k >= 20 && k < 28 ? 4 : 2))],
      ["bob", take(30, () => 3)],
    ]);
    const c = bestClip(takes, 500)!;
    assert.equal(c.id, "ann");
    assert.equal(c.perfect, 8);
    assert.equal(c.beats, 8);
    assert.equal(c.rated[0]!.at, 1000 + 20 * 500);
    // (the frames about when those beats were danced: a rating comes ~0.7 s after)
    assert.ok(c.frames.length >= 40 && c.frames.every((f) => f.at >= c.from && f.at <= c.to));
    assert.ok(c.from < c.rated[0]!.at && c.to < c.rated[7]!.at);
  });

  it("a gold move got counts a little more", () => {
    const takes = new Map<string, Take>([
      ["ann", take(20, () => 3)],
      ["bob", take(20, () => 3, 12)],
    ]);
    assert.equal(bestClip(takes, 500)!.id, "bob");
  });

  it("no highlight without eight rated beats and the frames for them", () => {
    assert.equal(bestClip(new Map(), 500), null);
    assert.equal(bestClip(new Map([["ann", take(4, () => 4)]]), 500), null, "too short");
    assert.equal(bestClip(new Map([["ann", { frames: [], rated: take(30, () => 4).rated }]]), 500), null, "no frames");
  });
});
