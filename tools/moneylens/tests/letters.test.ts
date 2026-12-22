import assert from "node:assert/strict";
import { test } from "node:test";
import { lettersFor } from "../web/app/ui/letters";

// (an iPhone's body letters by its Text Size setting, from the least to the most of the accessibility sizes)
test("the page's letters grow with an iPhone's, never smaller than usual and never past what a phone's width can hold", () => {
  assert.deepEqual([14, 15, 16, 17].map(lettersFor), [1, 1, 1, 1]);
  assert.deepEqual([19, 21, 23, 28].map((px) => Math.round(lettersFor(px) * 100)), [112, 124, 135, 165]);
  assert.deepEqual([33, 40, 47, 53].map(lettersFor), [1.65, 1.65, 1.65, 1.65]);
  assert.equal(lettersFor(NaN), 1, "a browser that will not say leaves the page as it is");
});
