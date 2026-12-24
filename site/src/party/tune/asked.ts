/** 一人一首's questions this phone has asked lately, the latest last: they come round again after all the others. */
const KEY = "changle.tune.asked";

export function readAsked(): string[] {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(x) ? x.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}

export function keepAsked(id: string): string[] {
  const ids = [...readAsked().filter((x) => x !== id), id].slice(-40);
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* private mode: it just isn't kept */
  }
  return ids;
}
