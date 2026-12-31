// A page's line to its room (src/client/common.ts RoomSocket), with a pretend socket and the clock in the test's
// hands: an attempt to connect that hangs never says so, and a phone at the edge of its Wi-Fi used to sit at
// 「正在重连」 for as long as the browser took to give up (told by 藏在人群里's chat, 2026-12-24). Run: npm test
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import "../scripts/page-stub";

class FakeSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 0;
  closed = false;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  close() {
    this.closed = true;
    this.readyState = 3;
  }
  // (the test's side)
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  lose() {
    this.readyState = 3;
    this.onclose?.();
  }
  say(m: object) {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
}
(globalThis as Record<string, unknown>).WebSocket = FakeSocket;
// (a page's module, whose types are the browser's: the tests' own type check mustn't follow it there)
const page: string = "../src/client/common";
const { KNOCK_MS, RoomSocket } = (await import(page)) as {
  KNOCK_MS: number[];
  RoomSocket: new (url: () => string, onMsg: (m: unknown) => void, onStatus: (open: boolean) => void) => unknown;
};
const last = () => FakeSocket.all.at(-1)!;

describe("a page's line to its room", () => {
  let status: boolean[] = [];
  beforeEach(() => {
    FakeSocket.all = [];
    status = [];
    mock.timers.enable({ apis: ["setTimeout"] });
  });
  afterEach(() => mock.timers.reset());
  const line = () => new RoomSocket(() => "ws://room.test", () => {}, (open) => status.push(open));

  it("an attempt that hangs is given up and begun again; the next ones in a row have longer", () => {
    line();
    assert.equal(FakeSocket.all.length, 1);
    mock.timers.tick(KNOCK_MS[0]! - 1);
    assert.equal(FakeSocket.all.length, 1, "it has its time");
    mock.timers.tick(1);
    assert.equal(FakeSocket.all.length, 2);
    assert.ok(FakeSocket.all[0]!.closed, "the first is let go of");
    mock.timers.tick(KNOCK_MS[0]!);
    assert.equal(FakeSocket.all.length, 2, "the second has longer");
    mock.timers.tick(KNOCK_MS[1]! - KNOCK_MS[0]!);
    assert.equal(FakeSocket.all.length, 3);
    mock.timers.tick(KNOCK_MS[2]!);
    assert.equal(FakeSocket.all.length, 4);
    // (one that was given up says it's closed only now: nobody listens)
    FakeSocket.all[0]!.lose();
    assert.deepEqual([FakeSocket.all.length, status], [4, []]);
    // through at last: from here on it's a line like any other, and the next hang starts from the shortest
    last().open();
    assert.deepEqual(status, [true]);
    mock.timers.tick(60_000);
    assert.equal(FakeSocket.all.length, 4, "an open line is left alone");
    last().lose();
    assert.deepEqual(status, [true, false]);
    mock.timers.tick(400);
    assert.equal(FakeSocket.all.length, 5);
    mock.timers.tick(KNOCK_MS[0]!);
    assert.equal(FakeSocket.all.length, 6);
  });

  it("one that's refused at once waits a little longer each time, as before; a room that's over isn't knocked at again", () => {
    line();
    for (const wait of [400, 800, 1600]) {
      const n = FakeSocket.all.length;
      last().lose();
      mock.timers.tick(wait - 1);
      assert.equal(FakeSocket.all.length, n);
      mock.timers.tick(1);
      assert.equal(FakeSocket.all.length, n + 1);
    }
    last().open();
    last().say({ t: "fatal", key: "ended" });
    last().lose();
    const n = FakeSocket.all.length;
    mock.timers.tick(120_000);
    assert.equal(FakeSocket.all.length, n);
  });
});
