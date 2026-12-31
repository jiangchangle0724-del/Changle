// Sound comes back after a look at another app (client/sound.ts). iOS leaves the page's audio
// "interrupted", not "suspended", once another app has been in front, or says it runs while its clock
// stands still; a tap used to restart a "suspended" one only, so the game stayed silent until the next
// look away and back (Steve, 11-29). A fake audio engine, page and window stand in for the phone.
import assert from "node:assert/strict";
import { test } from "node:test";

type State = "suspended" | "running" | "interrupted" | "closed";

class FakeContext {
  static made: FakeContext[] = [];
  state: State = "running";
  asked = 0;
  /** What the phone says to a resume: yes, or no (without a tap). */
  allow = true;
  /** Running, and its clock standing still (WebKit bug 273511) until it's stopped and started again. */
  stuck = false;
  destination = {};
  private clock = 0;
  private since = Date.now();
  constructor() {
    FakeContext.made.push(this);
  }
  get currentTime() {
    return this.state === "running" && !this.stuck ? this.clock + (Date.now() - this.since) / 1000 : this.clock;
  }
  private hold() {
    this.clock = this.currentTime;
    this.since = Date.now();
  }
  suspend() {
    this.hold();
    this.state = "suspended";
    this.stuck = false;
    return Promise.resolve();
  }
  resume() {
    this.asked++;
    if (!this.allow) return Promise.reject(new Error("NotAllowedError"));
    this.hold();
    this.state = "running";
    return Promise.resolve();
  }
  createBuffer() {
    return {};
  }
  createBufferSource() {
    return { buffer: null, connect() {}, start() {} };
  }
}

let touch = true;
const page = Object.assign(new EventTarget(), { visibilityState: "visible" as "visible" | "hidden" });
const win = Object.assign(new EventTarget(), { AudioContext: FakeContext });
Object.assign(globalThis, { window: win, document: page, matchMedia: () => ({ matches: touch }) });
const sound = await import("../src/client/sound");
sound.installAudioUnlock();

const tap = () => win.dispatchEvent(new Event("touchend"));
const ctx = () => FakeContext.made[FakeContext.made.length - 1];
/** Past the check of the clock (400 ms) and a start again after it. */
const later = (ms = 500) => new Promise((r) => setTimeout(r, ms));
const away = () => {
  page.visibilityState = "hidden";
  page.dispatchEvent(new Event("visibilitychange"));
};
const back = () => {
  page.visibilityState = "visible";
  page.dispatchEvent(new Event("visibilitychange"));
};

test("the first tap makes the sound, and it plays", () => {
  tap();
  assert.equal(FakeContext.made.length, 1);
  assert.equal(sound.audioReady(), true);
});

test("back from another app, iOS left it interrupted: asked for at once, and if refused, the next tap brings it back", async () => {
  touch = false; // (not parked: as the phone left it)
  away();
  ctx().state = "interrupted";
  ctx().allow = false;
  back();
  await later();
  assert.equal(sound.audioReady(), false, "refused without a tap");
  ctx().allow = true;
  tap();
  await later();
  assert.equal(sound.audioReady(), true);
  assert.equal(FakeContext.made.length, 1, "the same sound, not a new one");
});

test("back, it says it runs but its clock stands still: stopped and started again", async () => {
  ctx().stuck = true;
  win.dispatchEvent(new Event("pageshow"));
  await later(1000);
  assert.equal(ctx().stuck, false);
  assert.equal(sound.audioReady(), true);
});

test("a phone's page going away parks its sound, and coming back starts it again", async () => {
  touch = true;
  away();
  await later(10);
  assert.equal(ctx().state, "suspended");
  assert.equal(sound.audioReady(), false);
  back();
  await later();
  assert.equal(sound.audioReady(), true);
});

test("hidden, nothing is asked; running, a tap asks nothing", async () => {
  touch = false;
  away();
  ctx().state = "interrupted";
  const before = ctx().asked;
  win.dispatchEvent(new Event("focus"));
  assert.equal(ctx().asked, before);
  back();
  await later();
  const after = ctx().asked;
  tap();
  assert.equal(ctx().asked, after, "already playing");
});

test("closed, a tap makes a new one", () => {
  ctx().state = "closed";
  tap();
  assert.equal(FakeContext.made.length, 2);
  assert.equal(sound.audioReady(), true);
});

// One room, one loudspeaker (Steve, 2026-12-26: 「联机大屏模式下，只应该大屏有声音」).
test("a big screen comes on: this phone goes quiet, whatever its switch says and however often it's tapped", async () => {
  assert.equal(sound.audioReady(), true);
  sound.setElsewhere(true);
  await later(10);
  assert.equal(ctx().state, "suspended");
  assert.equal(sound.audioReady(), false);
  assert.equal(sound.isMuted(), true, "the music asks this before it plays");
  sound.setMuted(false);
  const asked = ctx().asked;
  tap();
  away();
  back();
  await later();
  assert.equal(ctx().asked, asked, "nothing wakes it");
  assert.equal(sound.audioReady(), false);
  sound.setElsewhere(false);
  await later();
  assert.equal(sound.audioReady(), true, "gone again, the phone has its sound back");
  sound.setMuted(true);
  sound.setElsewhere(true);
  sound.setElsewhere(false);
  assert.equal(sound.isMuted(), true, "one its owner muted stays muted");
  sound.setMuted(false);
});

test("a phone that sat down beside a big screen: its taps count for when that has gone, and not a sound before", async () => {
  const late = (await import(`../src/client/sound.ts?${"late"}`)) as typeof sound;
  const made = FakeContext.made.length;
  late.setElsewhere(true);
  late.unlockAudio();
  await later(10);
  assert.equal(FakeContext.made.length, made + 1, "the tap makes its sound");
  assert.equal(ctx().state, "suspended", "and it waits");
  assert.equal(late.audioReady(), false);
  late.unlockAudio();
  await later(10);
  assert.equal(ctx().state, "suspended", "however often it is tapped");
  late.setElsewhere(false);
  await later();
  assert.equal(late.audioReady(), true, "the big screen has gone: it plays without another tap");
});
