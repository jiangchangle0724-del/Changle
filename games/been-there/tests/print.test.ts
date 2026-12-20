import assert from "node:assert/strict";
import { test } from "node:test";
import { atlasCell, labelAngle, paperUV } from "../src/client/world3d/print";

test("the face uses the full -500..500 viewBox, flipped into texture space", () => {
  // Departure at the bottom, left wedge, far rim, right edge of the disc.
  for (const [x, z, u, v] of [
    [0, 294, 0.5, 0.206],
    [-342, 0, 0.158, 0.5],
    [0, -498, 0.5, 0.998],
    [498.6, 0, 0.9986, 0.5],
  ]) {
    const actual = paperUV(x, z);
    assert.ok(Math.abs(actual[0] - u) < 1e-10);
    assert.ok(Math.abs(actual[1] - v) < 1e-10);
  }
});

test("a turn stands every label up, a ride just the near ones, including the boundary", () => {
  const near = { at: 270, span: 32 };
  for (const angle of [-742, -328, -69, 32, 115, 1080]) {
    for (let at = 0; at < 40; at++) {
      assert.equal(labelAngle(at, angle, angle), 0);
      // Rig.upright measures the angle from the label's actual board coordinates.
      const a = (180 + at * 9) * Math.PI / 180;
      const deg = Math.atan2(Math.sin(a), Math.cos(a)) * 180 / Math.PI;
      const d = Math.abs(((((deg + angle - near.at) % 360) + 540) % 360) - 180);
      assert.equal(labelAngle(at, angle, -18, near), d <= near.span ? 0 : angle + 18);
    }
  }
});

test("every glyph has clear paper to all four sides, including its neighbours", () => {
  const cells = Array.from({ length: 64 }, (_, i) => atlasCell(i));
  for (const [i, { x, y, size }] of cells.entries()) {
    assert.ok(size > 0 && x > 0 && y > 0 && x + size < 1024 && y + size < 1024);
    for (const b of cells.slice(i + 1)) {
      assert.ok(x + size < b.x || b.x + b.size < x || y + size < b.y || b.y + b.size < y);
    }
  }
  assert.throws(() => atlasCell(64));
});
