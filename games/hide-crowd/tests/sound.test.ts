// One room, one loudspeaker (client/sound.ts, setElsewhere): with a big screen in the room the phones make no sound (Steve,
// 2026-12-26: 「联机大屏模式下，只应该大屏有声音」). A fake audio engine and page stand in for the phone.
import assert from "node:assert/strict";
import { test } from "node:test";

let started = 0;
const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
const node = () => {
  const it: Record<string, unknown> = { start: () => void started++, stop() {}, disconnect() {}, addEventListener() {}, buffer: null };
  it.connect = (to: unknown) => to;
  return new Proxy(it, { get: (own, key) => (key in own ? own[key as string] : (own[key as string] = param())), set: (own, key, value) => ((own[key as string] = value), true) });
};
class FakeContext extends EventTarget {
  static last: FakeContext;
  state = "running";
  currentTime = 1;
  sampleRate = 48_000;
  destination = {};
  constructor() {
    super();
    FakeContext.last = this;
  }
  suspend() {
    this.state = "suspended";
    return Promise.resolve();
  }
  resume() {
    this.state = "running";
    return Promise.resolve();
  }
  createGain = node;
  createDynamicsCompressor = node;
  createBufferSource = node;
  createOscillator = node;
  createBiquadFilter = node;
  createStereoPanner = node;
  createBuffer = (_: number, length: number) => ({ length, getChannelData: () => new Float32Array(length) });
}
const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
Object.assign(globalThis, { window: Object.assign(new EventTarget(), { AudioContext: FakeContext }), document: page });
const sound = await import("../src/client/sound");
sound.installAudioUnlock();
const tap = () => page.dispatchEvent(new Event("touchend"));
/** what the phone plays of a punch that lands */
const bonk = () => {
  const before = started;
  sound.sfx.bonk();
  return started - before;
};

test("no big screen: the first tap wakes the sound, and a punch is heard", () => {
  assert.equal(bonk(), 0, "not before a tap");
  tap();
  assert.equal(sound.audible(), true);
  assert.ok(bonk() > 0);
});

test("a big screen comes on: not a sound from this phone, however often it's tapped, and all of them once it's gone", () => {
  sound.setElsewhere(true);
  assert.equal(FakeContext.last.state, "suspended");
  assert.equal(bonk(), 0);
  tap();
  page.dispatchEvent(new Event("visibilitychange"));
  assert.equal(FakeContext.last.state, "suspended", "a tap doesn't wake it");
  // (even if the phone had it running by itself)
  FakeContext.last.state = "running";
  assert.equal(bonk(), 0);
  sound.setElsewhere(false);
  assert.equal(sound.audible(), true);
  assert.ok(bonk() > 0);
});

test("a phone whose owner turned its sound off stays silent when the big screen has gone", () => {
  sound.setSound(false);
  sound.setElsewhere(true);
  sound.setElsewhere(false);
  assert.equal(bonk(), 0);
  sound.setSound(true);
  assert.ok(bonk() > 0);
});

test("a phone that sat down beside a big screen: its first tap counts for when that has gone", async () => {
  const late = (await import(`../src/client/sound.ts?${"late"}`)) as typeof sound;
  late.setElsewhere(true);
  late.unlockAudio();
  assert.equal(FakeContext.last.state, "suspended", "not a sound meanwhile");
  assert.equal(late.audible(), false);
  late.setElsewhere(false);
  assert.equal(late.audible(), true, "and it plays without another tap");
});
