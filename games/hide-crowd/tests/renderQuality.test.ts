import assert from "node:assert/strict";
import test from "node:test";
import {
  INITIAL_RENDER_QUALITY,
  observeRenderQuality,
  percentile95,
  pixelRatioForQuality,
  type RenderQualityState
} from "../src/client/renderQuality";

test("P95 frame time ignores invalid samples and picks the upper tail", () => {
  assert.equal(percentile95([10, 11, 12, 13, 100, Number.NaN]), 100);
  assert.equal(percentile95([]), 0);
});

test("render quality drops one tier after two slow windows", () => {
  const first = observeRenderQuality(INITIAL_RENDER_QUALITY, 25);
  assert.equal(first.level, "high");
  assert.equal(first.slowWindows, 1);

  const second = observeRenderQuality(first, 26);
  assert.equal(second.level, "balanced");
  assert.equal(second.slowWindows, 0);
});

test("severe frame stalls enter efficient mode immediately", () => {
  const state = observeRenderQuality(INITIAL_RENDER_QUALITY, 36);
  assert.equal(state.level, "efficient");
  assert.equal(state.slowWindows, 0);
});

test("quality recovers only after five fast windows and never jumps two tiers", () => {
  let state: RenderQualityState = { level: "efficient", slowWindows: 0, fastWindows: 0 };
  for (let index = 0; index < 4; index++) state = observeRenderQuality(state, 16);
  assert.equal(state.level, "efficient");
  state = observeRenderQuality(state, 17);
  assert.equal(state.level, "balanced");
  assert.equal(state.fastWindows, 0);
});

test("pixel density respects device resolution and each quality budget", () => {
  assert.equal(pixelRatioForQuality(3, "high"), 2.25);
  assert.equal(pixelRatioForQuality(3, "efficient"), 1.15);
  assert.equal(pixelRatioForQuality(1.2, "balanced"), 1.2);
  assert.equal(pixelRatioForQuality(0, "high"), 1);
});

test("a big picture is drawn within the quality's pixel budget, and scaled up: a phone's and a 1080p television's are left as they are", () => {
  // phones (CSS pixels, held sideways): the density cap is what counts, as before
  assert.equal(pixelRatioForQuality(3, "high", 932, 430), 2.25);
  assert.equal(pixelRatioForQuality(3, "balanced", 844, 390), 1.6);
  assert.equal(pixelRatioForQuality(3, "efficient", 844, 390), 1.15);
  // a 1080p television at the top quality: its own pixels
  assert.equal(pixelRatioForQuality(1, "high", 1920, 1080), 1);
  // and smaller as the quality drops (a density cap alone never did this: its density is 1)
  const drawn = (ratio: number, width: number, height: number) => Math.round(width * ratio) * Math.round(height * ratio);
  assert.ok(drawn(pixelRatioForQuality(1, "balanced", 1920, 1080), 1920, 1080) <= 1_510_000);
  assert.ok(drawn(pixelRatioForQuality(1, "efficient", 1920, 1080), 1920, 1080) <= 1_010_000);
  // a 4K television and an ultrawide monitor never draw more than a 1080p picture's pixels
  for (const [dpr, width, height] of [[1, 3840, 2160], [2, 1920, 1080], [1.25, 2752, 1152]] as const) {
    const high = pixelRatioForQuality(dpr, "high", width, height);
    assert.ok(drawn(high, width, height) <= 2_210_000, `${width}x${height} at ${dpr}: ${drawn(high, width, height)}`);
    assert.ok(drawn(pixelRatioForQuality(dpr, "efficient", width, height), width, height) <= 1_010_000);
  }
  // no size given (before the canvas is laid out): the density cap alone
  assert.equal(pixelRatioForQuality(3, "high", 0, 0), 2.25);
});

test("a step up that has to be taken straight back waits twice as long before the next try", () => {
  let state: RenderQualityState = { ...INITIAL_RENDER_QUALITY };
  const windows = (count: number, p95: number) => {
    for (let index = 0; index < count; index++) state = observeRenderQuality(state, p95);
  };
  // too slow at the top: down to the bottom (the first way down is no setback)
  windows(1, 40);
  assert.deepEqual([state.level, state.setbacks], ["efficient", 0]);
  // fast there: up after five windows
  windows(5, 12);
  assert.equal(state.level, "balanced");
  // too slow again at once: back down, and that is a setback
  windows(2, 30);
  assert.deepEqual([state.level, state.setbacks], ["efficient", 1]);
  // the next step up waits ten fast windows, not five
  windows(9, 12);
  assert.equal(state.level, "efficient");
  windows(1, 12);
  assert.equal(state.level, "balanced");
  // it holds this time: a hitch a long while later is not held against it
  windows(20, 20);
  windows(1, 60);
  assert.deepEqual([state.level, state.setbacks], ["efficient", 1]);
  // the wait never grows past sixteen times
  state = { level: "efficient", slowWindows: 0, fastWindows: 0, setbacks: 9, sinceClimb: Infinity };
  windows(79, 12);
  assert.equal(state.level, "efficient");
  windows(1, 12);
  assert.equal(state.level, "balanced");
});
