// Only the paths are indexed. The answers themselves can be large (orders, reports).
// This module also runs in the Workers test runtime, without browser globals.
declare const sessionStorage: {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const prefix = "tuan.kept.";
const index = "tuan.kept-keys";
const memory = new Map<string, unknown>();

function keys(): string[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(index) ?? "[]");
    if (Array.isArray(saved)) return saved.filter((key) => typeof key === "string");
  } catch {
    // Private browsing or a damaged index.
  }
  return [];
}

function remove(key: string) {
  memory.delete(key);
  try {
    sessionStorage.removeItem(prefix + key);
  } catch {
    // Storage may be disabled.
  }
}

export function keep<T>(key: string, value: T) {
  memory.delete(key);
  memory.set(key, value);

  const order = keys().filter((other) => other !== key);
  order.push(key);
  while (order.length > 30) remove(order.shift()!);
  if (memory.size > 30) memory.delete(memory.keys().next().value!);
  try {
    sessionStorage.removeItem(prefix + key);
    sessionStorage.setItem(index, JSON.stringify(order));
    sessionStorage.setItem(prefix + key, JSON.stringify(value));
  } catch {
    // Out of room: the in-memory answer still works.
  }
}

export function kept<T>(key: string): T | null {
  if (memory.has(key)) return memory.get(key) as T;
  try {
    const raw = sessionStorage.getItem(prefix + key);
    if (raw !== null) {
      const value = JSON.parse(raw) as T;
      memory.set(key, value);
      return value;
    }
  } catch {
    // A miss.
  }
  return null;
}

export function forget(start: string) {
  for (const key of memory.keys()) if (key.startsWith(start)) memory.delete(key);
  const left = keys().filter((key) => {
    if (!key.startsWith(start)) return true;
    remove(key);
    return false;
  });
  try {
    sessionStorage.setItem(index, JSON.stringify(left));
  } catch {
    // Memory only.
  }
}
