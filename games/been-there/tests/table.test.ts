// A phone in the game follows its changle.ca table out when the table's host ends the game there
// (src/client/table.ts): what a table's answer means, and how the table is asked.
import assert from "node:assert/strict";
import { test } from "node:test";
import { followTable, followsTable, tableMovedOn } from "../src/client/table";

test("跟哪张桌子：从桌子开的局，大厅里和游戏中都跟；结局那一屏不跟（战报留着看、留着存）；不是从桌子开的不跟", () => {
  assert.equal(followsTable({ table: "ABCD", phase: "lobby" }), "ABCD");
  assert.equal(followsTable({ table: "ABCD", phase: "playing" }), "ABCD");
  assert.equal(followsTable({ table: "ABCD", phase: "over" }), null);
  assert.equal(followsTable({ table: null, phase: "playing" }), null);
  assert.equal(followsTable(null), null);
  assert.equal(followsTable(undefined), null);
});

test("桌子的回答怎么读：还在这局不动，回大厅或换了游戏就跟出去，桌子没了或答得不像话不动", () => {
  assert.equal(tableMovedOn({ exists: true, game: "trip", seated: 4, online: 0, host: "甲", full: false }), false);
  assert.equal(tableMovedOn({ exists: true, game: null, seated: 4, online: 1, host: "甲", full: false }), true);
  assert.equal(tableMovedOn({ exists: true, game: "wheel" }), true);
  // (a table nobody sits at any more: there is nowhere to follow it to)
  assert.equal(tableMovedOn({ exists: false, game: null }), false);
  for (const odd of [null, undefined, "", "trip", 0, [], {}, { game: null }, { exists: "yes", game: null }]) assert.equal(tableMovedOn(odd), false, JSON.stringify(odd));
});

/** A page to ask from: its storage, whether it is showing, and a table server that answers `say()`. */
function page(say: () => unknown, tables: string | null = "http://tables.test") {
  const g = globalThis as Record<string, unknown>;
  const kept = { document: g.document, localStorage: g.localStorage, fetch: g.fetch };
  const asked: string[] = [];
  const heard = new Set<() => void>();
  const doc = {
    visibilityState: "visible" as "visible" | "hidden",
    addEventListener: (_: string, f: () => void) => void heard.add(f),
    removeEventListener: (_: string, f: () => void) => void heard.delete(f),
  };
  g.document = doc;
  g.localStorage = { getItem: (k: string) => (k === "bt.tables" ? tables : null) };
  g.fetch = async (url: string) => {
    asked.push(url);
    const answer = say();
    if (answer instanceof Error) throw answer;
    return { ok: true, json: async () => answer };
  };
  return {
    asked,
    show(on: boolean) {
      doc.visibilityState = on ? "visible" : "hidden";
      for (const f of heard) f();
    },
    listening: () => heard.size,
    restore() {
      Object.assign(g, kept);
    },
  };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("问桌子：一进来就问，之后隔一会儿问一次；桌子回大厅了只说一次，然后不再问", async () => {
  let game: string | null = "trip";
  const p = page(() => ({ exists: true, game }));
  let gone = 0;
  const stop = followTable("ABCD", () => gone++, 20);
  try {
    await wait(70);
    assert.ok(p.asked.length >= 3, `asked ${p.asked.length} times`);
    assert.equal(p.asked[0], "http://tables.test/room/ABCD/info");
    assert.equal(gone, 0);
    game = null;
    await wait(60);
    assert.equal(gone, 1);
    const after = p.asked.length;
    await wait(60);
    assert.equal(p.asked.length, after);
    assert.equal(gone, 1);
  } finally {
    stop();
    p.restore();
  }
});

test("问桌子：屏幕关着不问，一亮就问；问不通就等下一次；停了以后不再问也不再听", async () => {
  let answer: unknown = new Error("offline");
  const p = page(() => answer);
  let gone = 0;
  const stop = followTable("ABCD", () => gone++, 20);
  try {
    await wait(50);
    assert.ok(p.asked.length >= 2);
    assert.equal(gone, 0);
    p.show(false);
    await wait(10);
    const hidden = p.asked.length;
    await wait(70);
    assert.equal(p.asked.length, hidden);
    // (the table went back to its lobby while the phone was in a pocket)
    answer = { exists: true, game: null };
    p.show(true);
    await wait(10);
    assert.equal(gone, 1);
  } finally {
    stop();
    assert.equal(p.listening(), 0);
    const stopped = p.asked.length;
    await wait(50);
    assert.equal(p.asked.length, stopped);
    p.restore();
  }
});

test("问桌子：不在 changle.ca 上、也没说桌子在哪，就不问", async () => {
  const p = page(() => ({ exists: true, game: null }), null);
  let gone = 0;
  const stop = followTable("ABCD", () => gone++, 20);
  try {
    await wait(60);
    assert.equal(p.asked.length, 0);
    assert.equal(gone, 0);
  } finally {
    stop();
    p.restore();
  }
});
