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

test("a screen held to 30 frames a second (a phone saving power) keeps a clear picture: going softer gained nothing", () => {
  let state: RenderQualityState = { ...INITIAL_RENDER_QUALITY };
  const windows = (count: number, p95: number, average: number) => {
    for (let index = 0; index < count; index++) state = observeRenderQuality(state, p95, average);
  };
  // 33 ms a frame whatever is drawn: down to the bottom at first, as for a slow chip
  windows(1, 40, 33.3);
  assert.equal(state.level, "efficient");
  // no faster there: back up to the middle, and it stays
  windows(2, 40, 33.3);
  assert.deepEqual([state.level, Math.round(state.cap!)], ["balanced", 33]);
  windows(60, 40, 33.4);
  assert.equal(state.level, "balanced");
  // one hitch changes nothing; really slower than its own pace, it steps down
  windows(1, 90, 48);
  windows(5, 40, 33.3);
  assert.equal(state.level, "balanced");
  windows(2, 70, 50);
  assert.equal(state.level, "efficient");
  // (and that did help: it stays there)
  windows(10, 40, 33.3);
  assert.equal(state.level, "efficient");
  // the power saving over: 60 a second again, and it climbs as any screen does
  windows(5, 17, 16.7);
  assert.equal(state.level, "balanced");
  windows(5, 17, 16.7);
  assert.equal(state.level, "high");
});

test("a chip that really is slow stays down: the softer picture was faster", () => {
  let state: RenderQualityState = { ...INITIAL_RENDER_QUALITY };
  for (const [p95, average] of [[52, 45], [30, 24], [28, 22], [27, 21], [26, 21]] as const) state = observeRenderQuality(state, p95, average);
  assert.deepEqual([state.level, state.cap], ["efficient", undefined]);
  // a stall while a round opens isn't a slow chip either: it was faster right after, and climbs back
  state = { ...INITIAL_RENDER_QUALITY };
  state = observeRenderQuality(state, 180, 40);
  for (let index = 0; index < 12; index++) state = observeRenderQuality(state, 17, 16.7);
  assert.equal(state.level, "high");
});
