// Where the teams stand (art/RoundBoard.tsx slots, standing; the 3D board's toys stand on the same spots):
// several on one space, or on spaces next to one another, and from wherever the table is seen every one of
// them shows its face.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TOKEN_R, TOKEN_SCALE, TOY_SCALE, angleOf, slots, standing, xy } from "../src/client/art/RoundBoard";
import { lineAt } from "../src/client/stride";

/** A toy as it's drawn, in its own lengths from the middle of its base: a big head under a hat or a lot of
 * hair, a little body; its face. (Measured on the six pictures: media/flat.) */
const LENGTH = 58;
const body = (x: number, y: number) => ((x / 0.95) ** 2 + ((y - 1.55) / 0.8) ** 2 < 1 && y > 0.8) || (Math.abs(x) < 0.42 && y > -0.1 && y <= 0.9);
const FACE = { y: 1.3, r: 0.42 };
const DOTS: [number, number][] = [];
for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) if (i * i + j * j <= 25) DOTS.push([(i / 5) * FACE.r, FACE.y + (j / 5) * FACE.r]);

/** How much of the least seen face shows of toys standing at (x, y), `k` as big, the table turned by `turn`
 * degrees and leaning back. */
function leastSeen(spots: { x: number; y: number; k: number }[], scale: number, turn: number, lean: number): number {
  const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
  const at = spots.map(({ x, y, k }) => ({ x: x * c - y * s, y: (x * s + y * c) * Math.cos((lean * Math.PI) / 180), unit: LENGTH * scale * k }));
  const seen = at.map((o, i) => {
    const front = at.filter((q, j) => j !== i && q.y > o.y);
    return DOTS.filter(([dx, dy]) => !front.some((q) => body((o.x + dx * o.unit - q.x) / q.unit, (dy * o.unit + q.y - o.y) / q.unit))).length / DOTS.length;
  });
  return Math.min(...seen);
}
/** At the worst turn of the table: how much, and which. */
function worst(spots: { x: number; y: number; k: number }[], scale: number, lean: number): [number, number] {
  let out: [number, number] = [1, 0];
  for (let turn = 0; turn < 360; turn += 5) {
    const seen = leastSeen(spots, scale, turn, lean);
    if (seen < out[0]) out = [seen, turn];
  }
  return out;
}
const SCREENS = [["a phone", TOKEN_SCALE.phone, 26], ["the big screen", TOKEN_SCALE.tv, 38]] as const;

test("up to six teams on one space: whichever way the table is turned, on a phone and on the big screen, each face shows", () => {
  for (const [where, scale, lean] of SCREENS)
    for (let n = 2; n <= 6; n++) {
      const spots = slots(n, scale).map((s) => {
        const [x, y] = xy(s.fan, s.ring);
        return { x, y, k: s.k };
      });
      const [least, turn] = worst(spots, scale, lean);
      assert.ok(least > 0.7, `${n} on ${where}: ${Math.round(least * 100)} % of a face at ${turn} degrees`);
    }
});

test("they stand on the ring or just inside it, clear of the islands' tray, no two on one spot; smaller the more there are, and the big screen's 3D toys a little more", () => {
  for (const scale of [TOKEN_SCALE.phone, TOKEN_SCALE.tv, TOY_SCALE.phone, TOY_SCALE.tv]) {
    let k = Infinity;
    for (let n = 1; n <= 6; n++) {
      const spots = slots(n, scale);
      assert.equal(spots.length, n);
      assert.ok(spots[0].k <= k && spots.every((s) => s.k === spots[0].k));
      k = spots[0].k;
      // (as far along the ring one way as the other)
      assert.ok(Math.abs(spots.reduce((sum, s) => sum + s.fan * s.ring, 0)) < 1e-6 * n * TOKEN_R);
      for (const [i, s] of spots.entries()) {
        assert.ok(s.ring <= TOKEN_R && s.ring >= 205, `${n} at ${scale}: ${s.ring.toFixed(0)} from the middle`);
        for (const t of spots.slice(i + 1)) {
          const [a, b] = [xy(s.fan, s.ring), xy(t.fan, t.ring)];
          assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.9 * 92 * scale * k, `${n} at ${scale}`);
        }
      }
    }
  }
  assert.equal(slots(1, 0.88)[0].k, 1);
  assert.ok(slots(6, TOY_SCALE.tv)[0].k < slots(6, TOY_SCALE.phone)[0].k);
});

test("teams on spaces next to one another stand aside for each other: each still shows its face, and still stands by its own space; one with nobody near stands in the middle of its space", () => {
  const on = (...at: number[]) => at.map((a, seat) => ({ seat, at: a }));
  for (const [where, scale, lean] of SCREENS)
    for (const [at, enough] of [[[8, 9], 0.9], [[8, 10], 0.9], [[8, 9, 10], 0.9], [[39, 0, 1], 0.9], [[20, 21, 22, 23], 0.9], [[5, 5, 6], 0.6], [[5, 5, 6, 6], 0.85], [[30, 31, 31, 32], 0.4]] as const) {
      const spots = [...standing(on(...at), scale).values()];
      const [least, turn] = worst(spots, scale, lean);
      assert.ok(least > enough, `${at.join(" ")} on ${where}: ${Math.round(least * 100)} % of a face at ${turn} degrees`);
    }
  for (const scale of [TOKEN_SCALE.phone, TOKEN_SCALE.tv, TOY_SCALE.phone, TOY_SCALE.tv]) {
    const list = on(8, 9, 10, 11, 25, 25);
    const spots = standing(list, scale);
    const alone = slots(1, scale)[0];
    for (const { seat, at } of list.slice(0, 4)) {
      const s = spots.get(seat)!;
      assert.ok(Math.abs(s.fan) <= 4.7, `${seat} stands ${s.fan.toFixed(1)} degrees from the middle of its space`);
      assert.ok(s.ring >= 205 && s.ring <= TOKEN_R && s.k === alone.k);
      const [x, y] = xy(angleOf(at) + s.fan, s.ring);
      assert.ok(Math.hypot(x - s.x, y - s.y) < 1e-6);
    }
    // (the same every time it's worked out, and nobody minds who isn't near)
    assert.deepEqual([...standing(list, scale)], [...spots]);
    const far = standing(on(3, 17, 30), scale);
    for (const s of far.values()) assert.deepEqual([+s.fan.toFixed(6), s.ring], [0, TOKEN_R]);
  }
});

test("as one of them leaves or another comes, nobody changes sides: the places are the same whatever went before, each team has the one nearest where it stood, and a newcomer comes in on the side it walks from", () => {
  const near = (m: Map<number, { x: number; y: number; k: number }>) => [...m.values()].map((s) => `${s.x.toFixed(3)} ${s.y.toFixed(3)} ${s.k.toFixed(4)}`).sort();
  const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const scale of [TOKEN_SCALE.phone, TOKEN_SCALE.tv, TOY_SCALE.phone, TOY_SCALE.tv])
    for (let n = 2; n <= 6; n++) {
      const all = Array.from({ length: n }, (_, seat) => ({ seat, at: 0 }));
      const before = standing(all, scale);
      const wide = 92 * scale * before.get(0)!.k;
      for (const gone of all) {
        const rest = all.filter((t) => t !== gone);
        const next = standing(rest, scale, before);
        assert.deepEqual(near(next), near(standing(rest, scale)));
        for (const { seat } of rest) assert.ok(far(before.get(seat)!, next.get(seat)!) < 1.6 * wide, `${n} at ${scale}, ${gone.seat} leaves: ${seat} steps ${(far(before.get(seat)!, next.get(seat)!) / wide).toFixed(2)} of its width`);
        // (two of them trading places would never have had less to walk)
        const walk = (a: number, b: number) => far(before.get(a)!, next.get(b)!) ** 2;
        for (const { seat: a } of rest) for (const { seat: b } of rest) assert.ok(walk(a, a) + walk(b, b) <= walk(a, b) + walk(b, a) + 1e-6);
        assert.deepEqual([...standing(rest, scale, next)], [...next], "worked out again, the same");
      }
      for (const from of [35, 5]) {
        const list = [...all.slice(0, -1), { seat: n - 1, at: from }];
        const was = standing(list, scale);
        const now = standing(all, scale, was);
        assert.deepEqual(near(now), near(before));
        for (const { seat } of all.slice(0, -1)) assert.ok(far(was.get(seat)!, now.get(seat)!) < 0.6 * 92 * scale * now.get(seat)!.k, `${n} at ${scale}: ${seat} makes room`);
        const { fan } = now.get(n - 1)!;
        assert.ok(from === 35 ? fan < 0.1 : fan > -0.1, `${n} at ${scale}: from ${from} it comes in at ${fan.toFixed(1)} degrees`);
      }
    }
});

test("one that will stand in the back row goes along the ring beside the spaces, and aside to its place only over its last two spaces; out of the group and into the next it never steps back", () => {
  const back = slots(4, TOY_SCALE.phone)[3];
  assert.ok(back.ring < TOKEN_R - 60 && Math.abs(back.fan) > 3);
  for (const delta of [7, 2, 1, -4]) {
    const walk = { delta, mid: TOKEN_R, fan: back.fan, ring: back.ring };
    const steps = Math.abs(delta);
    let last = lineAt(walk, 0);
    assert.deepEqual(last, { fan: 0, ring: TOKEN_R, near: 0, left: 1 });
    for (let done = 0; done <= steps + 0.2; done += 0.05) {
      const at = lineAt(walk, done);
      if (done <= steps - 2) assert.deepEqual([Math.abs(at.fan), at.ring], [0, TOKEN_R], `${done} of ${steps}`);
      if (done >= 2) assert.equal(at.left, 0);
      assert.ok(at.ring <= last.ring && at.near >= last.near && at.left <= last.left && last.ring - at.ring < 10, "without a jerk");
      last = at;
    }
    assert.deepEqual(last, { fan: back.fan, ring: back.ring, near: 1, left: 0 });
  }
  // From any place of a group to any place of another, on a phone (six teams in all): along the ring it goes on
  // from the first step to the last (three degrees at most the other way, a third of a space: for one that stood
  // a space and a half ahead of the middle, as in a group of six).
  for (const scale of [TOKEN_SCALE.phone, TOY_SCALE.phone])
    for (let n = 1; n <= 6; n++)
      for (let m = 1; m <= 7 - n; m++)
        for (const a of slots(n, scale))
          for (const b of slots(m, scale))
            for (const steps of [4, 7, 12]) {
              const [x0, y0] = xy(a.fan, a.ring);
              let was = a.fan;
              for (let done = 0; done <= steps; done += 0.1) {
                const l = lineAt({ delta: steps, mid: TOKEN_R, fan: b.fan, ring: b.ring }, done);
                const [x, y] = xy(done * 9 + l.fan, l.ring);
                const at = (Math.atan2(x + x0 * l.left, -(y + (y0 + TOKEN_R) * l.left)) * 180) / Math.PI;
                assert.ok(at > was - 3, `${n} to ${m} at ${scale}: from ${a.fan.toFixed(0)} to ${b.fan.toFixed(0)} degrees, ${steps} spaces: ${was.toFixed(1)} then ${at.toFixed(1)}`);
                was = Math.max(was, at);
              }
            }
});
