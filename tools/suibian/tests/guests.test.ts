// Trying the tool without signing in (先用后登录, 2026-12): a few tables a day, for everyone together.
import assert from "node:assert/strict";
import { test } from "node:test";
import { GUEST_NET, GUEST_PHONE, oneMore, type GuestDay } from "../src/server/guests";

const who = (phone: string, net = phone, day = "2026-12-21") => ({ day, phone, net });

test("the site's share is counted for the day, and starts again the next", () => {
  let d: GuestDay | null = null;
  for (let i = 0; i < 3; i++) {
    d = oneMore(d ?? undefined, who(`p${i}`), 3);
    assert.ok(d, `table ${i + 1}`);
  }
  assert.equal(d!.n, 3);
  assert.equal(oneMore(d!, who("p9"), 3), null, "the fourth one signs in");
  const next = oneMore(d!, who("p9", "p9", "2026-12-22"), 3);
  assert.deepEqual(next, { day: "2026-12-22", n: 1, phones: { p9: 1 }, nets: { p9: 1 } }, "nothing of yesterday is kept");
});

test("one phone, and one network, can't take them all", () => {
  let d: GuestDay | undefined;
  for (let i = 0; i < GUEST_PHONE; i++) d = oneMore(d, who("same", `net${i}`), 100)!;
  assert.equal(oneMore(d, who("same", "another"), 100), null);
  let n: GuestDay | undefined;
  for (let i = 0; i < GUEST_NET; i++) n = oneMore(n, who(`p${i}`, "cafe"), 100)!;
  assert.equal(oneMore(n, who("one-more", "cafe"), 100), null);
  assert.ok(oneMore(n, who("one-more", "home"), 100));
});

test("with none set aside, nobody opens one without signing in", () => {
  assert.equal(oneMore(undefined, who("p"), 0), null);
});
