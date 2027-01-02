// 空投 on a screen: where what falls is and what a finger reaches (world3d/fall.ts), how the page follows one from the
// plane to the money (ui/falling.ts), and what the 3D layer draws of it (world3d/rain.ts).
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { test } from "node:test";
import { BIG, DROP, fallOf, worthOf } from "../src/room/drop";
import type { RoomView, ServerMsg } from "../src/room/protocol";
import { HALF, RAIN, sizeOn, spotOf, under, type RainIn } from "../src/client/world3d/fall";

// (a canvas that takes whatever is drawn on it, for what is painted as the layer's things are made)
const ctx = new Proxy({} as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => undefined), set: (o, k, v) => ((o[k as string] = v), true) });
Object.assign(globalThis, {
  document: { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }), addEventListener() {} },
  Path2D: class {},
  window: globalThis,
});
const { Rain } = await import("../src/client/world3d/rain");
const falling = await import("../src/client/ui/falling");
const store = await import("../src/client/store");

const SCREENS: [string, number, number][] = [
  ["the smallest phone", 320, 568],
  ["a phone", 390, 760],
  ["a phone on its side", 844, 390],
  ["a tablet", 1024, 1366],
  ["a television", 1920, 1080],
];
const LOOKS = ["air", "red"] as const;

test("on every screen, whatever falls is big enough for a finger and in its reach for a second and a half at the least", () => {
  for (const [name, w, h] of SCREENS)
    for (const look of LOOKS)
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        const fall = fallOf(seed);
        fall.forEach((_, i) => {
          let seen = 0;
          for (let t = 0; t < DROP.fall; t += 40) {
            const p = spotOf(fall, i, t, w, h, look);
            if (!p) continue;
            const [hw, hh] = HALF[look];
            assert.ok(Math.min(2 * hw * p.s, 2 * hh * p.s) >= 33, `${name}: ${Math.round(2 * hw * p.s)} px wide`);
            // (with what a finger is forgiven all round it: never less than 44)
            assert.ok(2 * (hw * p.s + 13) >= 44);
            assert.ok(p.x > 12 && p.x < w - 12, `${name}: ${p.x} of ${w}`);
            if (p.y > 0.08 * h && p.y < h - 20) seen += 40;
          }
          assert.ok(seen >= 1500, `${name}: number ${i} can be had for ${seen} ms`);
        });
      }
  assert.ok(sizeOn(1920, 1080) > sizeOn(390, 844) && sizeOn(390, 844) >= 1 && sizeOn(320, 568) < 1);
});

test("a finger has the one it's on; of two, the one it's more in the middle of; one that's caught is out of its way; between them it has none", () => {
  const [w, h] = [390, 760];
  const fall = fallOf(7);
  const free = () => false;
  for (const look of LOOKS)
    for (let t = 300; t < DROP.fall; t += 170) {
      const up = fall.map((_, i) => ({ i, p: spotOf(fall, i, t, w, h, look) })).filter((x) => x.p);
      for (const { i, p } of up) {
        const got = under(fall, p!.x, p!.y, t, w, h, look, free);
        // (right in the middle of one: that one, unless a nearer one lies over it)
        if (got !== i) assert.ok(Math.hypot(p!.x - spotOf(fall, got, t, w, h, look)!.x, p!.y - spotOf(fall, got, t, w, h, look)!.y) < 150);
        assert.notEqual(under(fall, p!.x, p!.y, t, w, h, look, (x) => x === i), i);
        // (a little off it still counts)
        const alone = up.every((x) => x.i === i || Math.hypot(x.p!.x - p!.x, x.p!.y - p!.y) > 190);
        if (alone) assert.equal(under(fall, p!.x + HALF[look][0] * p!.s + 9, p!.y, t, w, h, look, free), i);
      }
      const far = [20, 195, 370].flatMap((x) => [60, 300, 700].map((y) => [x, y])).filter(([x, y]) => up.every((o) => Math.abs(o.p!.x - x) > 110 || Math.abs(o.p!.y - y) > 130));
      for (const [x, y] of far) assert.equal(under(fall, x, y, t, w, h, look, free), -1);
    }
});

test("with less motion they don't fall: each is in one place while it lasts, and a finger finds it there", () => {
  const fall = fallOf(9);
  const [w, h] = [390, 760];
  fall.forEach((f, i) => {
    const a = spotOf(fall, i, f.at + 100, w, h, "air", true)!;
    const b = spotOf(fall, i, f.at + f.dur - 100, w, h, "air", true)!;
    assert.deepEqual([a.x, a.y], [b.x, b.y]);
    assert.ok(under(fall, a.x, a.y, f.at + 100, w, h, "air", (x) => x !== i, true) === i);
  });
});

// ---------- the page ----------

/** A view with as much in it as the page's side of a drop looks at. */
function view(drop: object | null, feed: object[] = [], frozenAt: number | null = null): RoomView {
  return { feed, game: { drop, frozenAt } } as unknown as RoomView;
}
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const live = (id: number, more: object = {}) => ({ id, seed: 5, look: "air", at: Date.now() + 200, pace: 1, bots: [0, 0, 100], mine: [], ...more });

test("the page follows a drop: the plane, the fall, what's caught here and there, how it came out; then it's over", async () => {
  const sent: { t: string; id: number; got: number[]; done?: boolean }[] = [];
  store.setConn({ send: (m: never) => void sent.push(m), close() {} } as never);
  const d = falling.dropNow(view(live(1)))!;
  assert.ok(falling.dropTime(d) < -150 && falling.dropTime(d) > -260);
  assert.equal(falling.dropNow(view(live(1, { at: Date.now() + 190 }))), d, "the same one, however often the room is heard from");
  assert.equal(falling.dropShows(d), true);
  d.at = performance.now() - 4000;
  let told = 0;
  const off = falling.onDrop(() => told++);
  // Caught here: told to the room at once, and the next ones together, a moment later.
  falling.caughtHere(d, 3, 4000);
  falling.caughtHere(d, 4, 4010);
  falling.caughtHere(d, BIG, 4020);
  assert.deepEqual(sent, [{ t: "catch", id: 1, got: [3] }]);
  await sleep(320);
  assert.deepEqual(sent.at(-1), { t: "catch", id: 1, got: [3, 4, BIG] });
  assert.equal(sent.length, 2);
  assert.equal(falling.sumOf(d, 0, true), worthOf([3, 4, BIG]));
  // Caught on another phone: its column goes up; and a computer's by itself.
  store.onServer({ t: "caught", id: 1, seat: 1, sum: 25, got: [1, 2] } as ServerMsg);
  store.onServer({ t: "caught", id: 99, seat: 1, sum: 155, got: [1, 2] } as ServerMsg);
  assert.equal(falling.sumOf(d, 1, false), 25);
  assert.deepEqual(d.theirs.map((x) => [x.i, x.seat]), [[1, 1], [2, 1]]);
  const early = falling.sumOf(d, 2, false);
  assert.ok(early > 0 && early < 100 && early % DROP.each === 0, `${early}`);
  assert.equal(told, 4);
  // That's all: once.
  falling.report(d, true);
  falling.report(d, true);
  assert.deepEqual(sent.at(-1), { t: "catch", id: 1, got: [3, 4, BIG], done: true });
  assert.equal(sent.length, 3);
  // The room shares it out.
  const e = { t: "drop", got: [50, 25, 100], best: [2], more: 50 };
  const feed = [{ id: 7, at: Date.now(), t: "game", e }];
  const over = falling.dropNow(view(null, feed))!;
  assert.equal(over, d);
  assert.deepEqual([over.end!.got, over.end!.best], [[50, 25, 100], [2]]);
  assert.ok(Math.abs(over.end!.pays - Date.now() - falling.PAYS) < 60, "the money shows as the columns go");
  assert.equal(falling.sumOf(over, 2, false), 100);
  over.end!.at -= falling.PAYS + 10;
  assert.equal(falling.dropShows(over), false, "the table is back");
  assert.equal(falling.dropNow(view(null, feed)), over, "…and nobody is asked anything yet");
  over.end!.at -= DROP.show;
  assert.equal(falling.dropNow(view(null, feed)), null);
  off();
});

test("a page loaded again in the middle of one goes on from what it had; one that stands still keeps its time; one that's called off is gone", () => {
  const d = falling.dropNow(view(live(2, { mine: [0, 1, BIG] })))!;
  assert.deepEqual(d.got.map((x) => x.i), [0, 1, BIG]);
  assert.equal(d.knocks.n, DROP.knocks);
  const at = Date.now() - 3000;
  falling.dropNow(view(live(2, { at }), [], at + 1500));
  assert.equal(falling.dropTime(d), 1500);
  falling.dropNow(view(live(2, { at })));
  assert.ok(Math.abs(falling.dropTime(d) - 3000) < 50, "and on, by the room's clock");
  // (a test's may go by quicker)
  const quick = falling.dropNow(view(live(3, { at: Date.now() - 1000, pace: 0.25 })))!;
  assert.ok(Math.abs(falling.dropTime(quick) - 4000) < 200);
  assert.equal(falling.dropNow(view(null)), null, "the game is over, or another one began");
  assert.equal(falling.dropNow(view(null, [{ id: 9, at: Date.now() - 60_000, t: "game", e: { t: "drop", got: [1], best: [0], more: 50 } }])), null, "old news isn't shown");
});

// ---------- the 3D layer ----------

const [W, H] = [390, 760];
const rainIn = (more: Partial<RainIn> = {}): RainIn => ({ key: 1, fall: fallOf(7), look: "air", t: 0, leaving: null, knocks: { n: 0, t: 0 }, bursts: [], ...more });

test("the layer draws what there is where the page's fingers look for it, in under 60,000 triangles, and nothing when there's no drop", () => {
  const rain = new Rain();
  assert.equal(rain.update(null, W, H), false);
  for (const look of LOOKS) {
    let most = 0;
    for (let t = -DROP.fly; t < DROP.fall; t += 150) {
      const f = rainIn({ look, t });
      assert.equal(rain.update(f, W, H), true);
      const d = rain.debug();
      most = Math.max(most, d.triangles);
      const up = f.fall.flatMap((_, i) => (spotOf(f.fall, i, t, W, H, look) ? [i] : []));
      assert.equal(d.up.reduce((a, b) => a + b, 0), up.filter((i) => i !== BIG).length, `${look} at ${t}`);
      assert.equal(d.big, up.includes(BIG));
      assert.equal(d.plane, t > -RAIN.plane[0] && t < -RAIN.plane[1]);
    }
    assert.ok(most < 60_000, `${look}: ${most} triangles`);
  }
});

test("one that's caught swells and is gone, its coins leave for the count; caught on another phone it falls on; the big one gives way at the third knock", () => {
  const rain = new Rain();
  const fall = fallOf(7);
  const t = 2600;
  const i = fall.findIndex((_, i) => i !== BIG && (spotOf(fall, i, t, W, H, "air")?.k ?? 0) > 0.3);
  const count = (more: Partial<RainIn>) => {
    rain.update(rainIn({ t, ...more }), W, H);
    const d = rain.debug();
    return { up: d.up.reduce((a, b) => a + b, 0), coins: d.coins, big: d.big };
  };
  const all = count({}).up;
  const to = { x: 195, y: 30 };
  assert.deepEqual(count({ bursts: [{ i, t: t - 60, to }] }), { up: all, coins: 2, big: false });
  assert.deepEqual(count({ bursts: [{ i, t: t - RAIN.pop - 40, to }] }), { up: all - 1, coins: RAIN.coins, big: false });
  assert.equal(count({ bursts: [{ i, t: t - 2000, to }] }).coins, 0, "they're there by then");
  assert.equal(count({ bursts: [{ i, t: t - RAIN.pop - 40, to, stays: true }] }).up, all);
  // (a page loaded again: what it had is gone, without a sound)
  assert.deepEqual(count({ bursts: [{ i, t: -1e6, to: { x: 0, y: 0 } }] }), { up: all - 1, coins: 0, big: false });
  const b = fall[BIG].at + 1500;
  assert.equal(count({ t: b, knocks: { n: 2, t: b - 50 } }).big, true);
  assert.equal(count({ t: b, knocks: { n: 3, t: b - 400 }, bursts: [{ i: BIG, t: b - 400, to }] }).big, false);
  assert.ok(count({ t: b, knocks: { n: 3, t: b - 400 }, bursts: [{ i: BIG, t: b - 400, to }] }).coins >= 10);
});

test("without the layer there's a picture of each thing, all of them under 150 KB", () => {
  const names = [...[0, 1, 2, 3].flatMap((i) => [`parcel-${i}`, `envelope-${i}`]), "crate-0", "crate-1", "crate-2", "plane-air", "plane-red", "clouds"];
  let sum = 0;
  for (const n of names) {
    const f = new URL(`../src/client/media/flat/${n}.webp`, import.meta.url);
    assert.ok(existsSync(f), n);
    sum += statSync(f).size;
  }
  assert.ok(sum < 150 * 1024, `${Math.round(sum / 1024)} KB`);
});
