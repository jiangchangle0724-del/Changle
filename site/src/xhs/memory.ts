/**
 * Storage for the 小红书 mini-tool builds (xhs.vite.config.ts maps `localStorage` here). The mini-tool
 * container wants its own storage API, not localStorage, so these builds keep nothing between visits:
 * this lives in memory for one visit. `seed` sets what a key starts with.
 */
export function keepInMemory(seed: Record<string, string> = {}) {
  const items = new Map(Object.entries(seed));
  (globalThis as unknown as { __xhsMemory: Pick<Storage, "getItem" | "setItem" | "removeItem"> }).__xhsMemory = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, String(value)),
    removeItem: (key) => void items.delete(key),
  };
}
