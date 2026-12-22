import { strict as assert } from "node:assert";
import { beforeEach, describe, it } from "node:test";

/** The page's storage, for a module that reads it once. */
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };

const fresh = async () => (await import(`../src/client/phone/best.ts?${Math.random()}`)) as typeof import("../src/client/phone/best");

describe("a song's best on this phone", () => {
  beforeEach(() => store.clear());
  it("is the highest it has been, and stays after the page closes", async () => {
    const a = await fresh();
    assert.equal(a.bestStars("song-ymca"), 0);
    a.keepBest("song-ymca", 58);
    a.keepBest("song-ymca", 40);
    assert.equal(a.bestScore("song-ymca"), 58);
    assert.equal(a.bestStars("song-ymca"), 3);
    const b = await fresh();
    assert.equal(b.bestScore("song-ymca"), 58);
    b.keepBest("song-apt", 92);
    assert.equal(b.starsInAll(["song-ymca", "song-apt", "song-macarena"]), 8);
  });
  it("leaves out what makes no sense in the storage", async () => {
    store.set("party:best", '{"song-ymca":"lots","song-apt":400,"song-macarena":77}');
    const a = await fresh();
    assert.equal(a.starsInAll(["song-ymca", "song-apt", "song-macarena"]), 4);
    store.set("party:best", "not even json");
    assert.equal((await fresh()).bestScore("song-macarena"), 0);
  });
});
