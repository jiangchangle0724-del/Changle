// Where a video's 0:00 is, from a player whose clock is a copy that's refreshed now and then.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { VideoClock } from "../src/shared/videoclock";

/** A pretend player: its video's 0:00 at `zero`, its page's copy of the clock refreshed every `every` ms. */
function player(zero: number, every: number) {
  let copy = 0;
  let copied = -Infinity;
  return {
    zero,
    seconds(now: number) {
      if (now - copied >= every) {
        copied = now;
        copy = (now - this.zero) / 1000;
      }
      return copy;
    },
  };
}
/** Look every `step` ms from `from` to `to`; the first time the answer is there. */
function watch(c: VideoClock, p: ReturnType<typeof player>, from: number, to: number, step = 4): number | null {
  let first: number | null = null;
  for (let t = from; t <= to; t += step) {
    c.look(t, p.seconds(t));
    if (first === null && c.zero(1500) !== null) first = t;
  }
  return first;
}

describe("the video's clock", () => {
  for (const every of [16, 250, 420, 700]) {
    it(`finds 0:00 when the player's copy is refreshed every ${every} ms`, () => {
      const c = new VideoClock();
      const p = player(1000, every);
      const at = watch(c, p, 5000, 9000);
      assert.ok(at !== null && at <= 7300, `measured by ${at}`);
      assert.ok(Math.abs(c.zero(1500)! - 1000) <= 5, String(c.zero(1500)));
    });
  }

  it("finds it on a busy device: looks 90 ms apart, copies late", () => {
    const c = new VideoClock();
    const p = player(1000, 330);
    watch(c, p, 5000, 9000, 90);
    assert.ok(Math.abs(c.zero(1500)! - 1000) <= 90, String(c.zero(1500)));
  });

  it("says nothing before it has looked for long enough, and nothing after a reset", () => {
    const c = new VideoClock();
    const p = player(1000, 250);
    watch(c, p, 5000, 6400);
    assert.equal(c.zero(1500), null);
    assert.ok(c.zero(600) !== null);
    c.reset();
    assert.equal(c.zero(0), null);
  });

  it("follows a video that stopped for a moment without saying so", () => {
    const c = new VideoClock();
    const p = player(1000, 250);
    watch(c, p, 5000, 9000);
    p.zero = 1700; // 0.7 s behind where it was
    watch(c, p, 9004, 10600);
    assert.ok(Math.abs(c.zero(600)! - 1700) <= 5, String(c.zero(600)));
  });

  it("follows a video moved on, at once", () => {
    const c = new VideoClock();
    const p = player(9000, 250);
    watch(c, p, 10000, 13000);
    p.zero = 4000; // five seconds further in
    const at = watch(c, p, 13004, 15500);
    assert.ok(at !== null);
    assert.ok(Math.abs(c.zero(1500)! - 4000) <= 5, String(c.zero(1500)));
  });

  it("a small slip is followed within three seconds", () => {
    const c = new VideoClock();
    const p = player(1000, 250);
    watch(c, p, 5000, 9000);
    p.zero = 1120;
    watch(c, p, 9004, 12300);
    assert.ok(Math.abs(c.zero(1500)! - 1120) <= 5, String(c.zero(1500)));
  });
});
