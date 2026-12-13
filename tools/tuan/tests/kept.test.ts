import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { forget, keep, kept } from "../src/client/kept";

const storage = new Map<string, string>();
beforeEach(() => {
  storage.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});
afterEach(() => {
  forget("");
  vi.unstubAllGlobals();
});

it("reads a tab answer, then uses memory first", () => {
  storage.set("tuan.kept./my", '{"shops":[]}');
  expect(kept("/my")).toEqual({ shops: [] });
  keep("/my", { shops: ["tea"] });
  expect(storage.get("tuan.kept./my")).toBe('{"shops":["tea"]}');
  storage.clear();
  expect(kept("/my")).toEqual({ shops: ["tea"] });
});

it("evicts the oldest answer from both stores", () => {
  for (let i = 0; i <= 30; i++) keep(String(i), i);
  expect(kept("0")).toBeNull();
  expect(storage.has("tuan.kept.0")).toBe(false);
  expect(kept("1")).toBe(1);
  expect(kept("30")).toBe(30);
});

it("forgets all periods with the given prefix", () => {
  keep("/my/report?week", 1);
  keep("/my/report?day", 2);
  keep("/my", 3);
  forget("/my/report");
  expect(kept("/my/report?week")).toBeNull();
  expect(kept("/my/report?day")).toBeNull();
  expect(kept("/my")).toBe(3);
});

it("works in memory when storage throws", () => {
  vi.stubGlobal("sessionStorage", new Proxy({}, { get() { throw Error("blocked"); } }));
  expect(kept("missing")).toBeNull();
  keep("home", 1);
  expect(kept("home")).toBe(1);
  forget("home");
  expect(kept("home")).toBeNull();
});
