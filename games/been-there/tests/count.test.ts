// Where a visit is said to have come from (src/client/count.ts): the link's own word first, then the
// site before this one, never its address.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sourceOf } from "../src/client/count";
import { REPORT_LINK } from "../src/client/ui/reportLink";

test("where people come from: the link's ?from=, else the page before", () => {
  const at = "https://changle.ca/trip/demo";
  assert.equal(sourceOf(`${at}?from=poster`, "https://www.google.com/"), "poster");
  assert.equal(sourceOf(`${at}?from=someone`, ""), "direct", "only the words we print");
  assert.equal(sourceOf(at, ""), "direct");
  assert.equal(sourceOf(at, "", "Mozilla/5.0 (iPhone) MicroMessenger/8.0.50"), "wx");
  assert.equal(sourceOf(at, "https://www.xiaohongshu.com/explore/abc"), "xhs");
  assert.equal(sourceOf(at, "https://changle.ca/#/g/trip"), "internal");
  assert.equal(sourceOf(at, "https://www.google.ca/"), "search");
  assert.equal(sourceOf(at, "https://notgoogle.example/"), "other");
  assert.equal(sourceOf(at, "not an address"), "other");
});

test("the poster's code leads to the one-phone game, and says it's a poster's", () => {
  const link = new URL(REPORT_LINK);
  assert.equal(link.origin + link.pathname, "https://changle.ca/trip/demo");
  assert.equal(sourceOf(REPORT_LINK, ""), "poster");
});
