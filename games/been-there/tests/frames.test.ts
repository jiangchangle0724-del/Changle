// How smoothly the 3D board ran, counted and summed up (ui/frames.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { FrameLog } from "../src/client/ui/frames";
import { keepReport, readReport, reportSummary, signature, type ReportEntry, type ReportStore } from "../src/server/reports";

/**
 * `n` frames of a visit, each `gap(i, drew)` ms after the one before, which was drawn or, every
 * `heldEvery`th (0: never), held back; `ride`: on a move.
 */
function play(log: FrameLog, n: number, gap: (i: number, drew: boolean) => number, o: { ride?: boolean; heldEvery?: number; ms?: number } = {}) {
  for (let i = 0; i < n; i++) {
    const drew = !(o.heldEvery && i % o.heldEvery === 0);
    log.add(o.ride ? "ride" : "else", gap(i, drew), drew, o.ms ?? 4);
  }
}

test("一部顺的手机：60 帧的屏，走棋和平时都是一帧一帧来的", () => {
  const log = new FrameLog();
  assert.equal(log.summary({ q: 0, canvas: "722x722" }), null);
  play(log, 600, () => 16.7, { heldEvery: 2 });
  play(log, 300, (i) => (i % 50 === 0 ? 33.4 : 16.7), { ride: true });
  assert.equal(log.pace(), 60);
  const s = log.summary({ q: 0, canvas: "722x722" })!;
  assert.equal(s.msg, "3D 60Hz q0: ride 17/17 ms, late 2%; else 17/17 ms, late 0%; script 4 ms");
  assert.equal(s.worst, 33);
  assert.equal(s.detail.split("\n").length, 4);
  assert.match(s.detail, /^ride n=300 p50 16\.7 p95 16\.7 max 33 late 2\.0% bins 0,294,0,6,0,0,0,0\n/);
  assert.match(s.detail, /canvas 722x722; quality 0$/);
});

test("省电模式的手机：浏览器一秒只给 30 帧，看得出是浏览器的步子，不算画得慢", () => {
  const log = new FrameLog();
  // (at rest every frame is drawn now, so none is held back: the pace is read off the quickest frames)
  play(log, 400, () => 33.3);
  play(log, 300, () => 33.3, { ride: true });
  assert.equal(log.pace(), 30);
  assert.equal(log.summary({ q: 0, canvas: "722x722" })!.msg, "3D 30Hz q0: ride 33/33 ms, late 0%; else 33/33 ms, late 0%; script 4 ms");
});

test("画不动的手机：屏是 60 帧的（停一帧就看得出），走棋的时候一帧要等两三帧的工夫", () => {
  const log = new FrameLog();
  // (a frame after one held back comes at the screen's pace; after a drawn one, a frame late)
  play(log, 600, (_, drew) => (drew ? 33.3 : 16.7), { heldEvery: 2, ms: 9 });
  play(log, 300, (i) => (i % 4 === 0 ? 66.7 : 50), { ride: true, ms: 14 });
  assert.equal(log.pace(), 60);
  const s = log.summary({ q: 1, canvas: "542x542" })!;
  assert.equal(s.msg, "3D 60Hz q1: ride 50/67 ms, late 90%; else 33/33 ms, late 90%; script 12 ms");
  assert.equal(s.worst, 67);
});

test("棋盘是谁画的也写在这句话里：3D 那层自己画、页面画，还是想自己画没画成（哪一步）", () => {
  const log = new FrameLog();
  play(log, 300, () => 16.7, { heldEvery: 2 });
  const on = log.summary({ q: 0, canvas: "722x722", print: "on" })!;
  assert.equal(on.msg, "3D 60Hz q0 printed: ride -; else 17/17 ms, late 0%; script 4 ms");
  assert.match(on.detail, /quality 0; print on$/);
  assert.equal(log.summary({ q: 0, canvas: "722x722", print: "off" })!.msg, "3D 60Hz q0 page board: ride -; else 17/17 ms, late 0%; script 4 ms");
  const failed = log.summary({ q: 1, canvas: "722x722", print: "failed draw: Error: empty board image" })!;
  assert.equal(failed.msg, "3D 60Hz q1 print failed: ride -; else 17/17 ms, late 0%; script 4 ms");
  assert.match(failed.detail, /print failed draw: Error: empty board image$/);
});

test("没走过棋也说得出平时的；数得太少就什么都不说", () => {
  const log = new FrameLog();
  play(log, 100, () => 16.7);
  assert.equal(log.summary({ q: 0, canvas: "1x1" }), null);
  play(log, 100, () => 16.7);
  assert.equal(log.summary({ q: 2, canvas: "361x361" })!.msg, "3D 60Hz q2: ride -; else 17/17 ms, late 0%; script 4 ms");
  // (junk in: not counted)
  log.add("ride", NaN, true, 1);
  log.add("ride", -5, true, 1);
  assert.equal(log.rides, 0);
});

test("服务器把这种报告单独记：同一句话算一条（数字也算），最多留 40 条，不挤掉出错的", async () => {
  const kept = new Map<string, unknown>();
  const store: ReportStore = {
    get: async <T>(k: string) => kept.get(k) as T | undefined,
    put: async (k, v) => void kept.set(k, v),
    delete: async (k) => kept.delete(k),
    list: async <T>({ prefix }: { prefix: string }) => new Map([...kept].filter(([k]) => k.startsWith(prefix)) as [string, T][]),
  };
  const frames = (msg: string) => readReport({ kind: "frames", msg, stack: "ride n=300 p50 16.7\nelse n=600", ms: 67, screen: "phone", phase: "playing", build: "abc1234" })!;
  const a = frames("3D 60Hz q0: ride 17/17 ms, late 2%; else 17/17 ms, late 0%; script 4 ms");
  const b = frames("3D 30Hz q0: ride 33/33 ms, late 0%; else 33/33 ms, late 0%; script 4 ms");
  assert.equal(a.kind, "frames");
  assert.notEqual(signature(a), signature(b));
  await keepReport(store, a, "iOS 18 Safari 18", 1000);
  await keepReport(store, a, "iOS 18 Safari 18", 2000);
  await keepReport(store, b, "iOS 17 Safari 17", 3000);
  const sum = await reportSummary(store, 4000);
  assert.equal(sum.problems.length, 2);
  const first = sum.problems.find((p) => p.msg.includes("60Hz"))!;
  assert.equal(first.count, 2);
  assert.equal(first.longest, 67);
  assert.equal(first.where, "ride n=300 p50 16.7");
  assert.deepEqual(first.browsers, { "iOS 18 Safari 18": 2 });
  // a real problem, then a flood of different frame lines: the problem stays, the oldest lines go
  await keepReport(store, readReport({ kind: "error", msg: "boom", stack: "at f (/trip/app.js:1:2)", screen: "phone" })!, "iOS 18 Safari 18", 5000);
  for (let i = 0; i < 60; i++) await keepReport(store, frames(`3D 60Hz q0: ride ${i + 100}/17 ms`), "iOS 18 Safari 18", 6000 + i);
  const all = [...kept.entries()].filter(([k]) => k.startsWith("sig:")).map(([, v]) => v as ReportEntry);
  assert.equal(all.filter((e) => e.kind === "frames").length, 40);
  assert.equal(all.filter((e) => e.kind === "error").length, 1);
  assert.ok(!all.some((e) => e.msg.includes("30Hz")));
});
