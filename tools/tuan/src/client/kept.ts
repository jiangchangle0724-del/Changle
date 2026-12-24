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

/** What this document has in hand is let go: the next asking takes it from the tab's storage, where other documents of this tab write too (back.ts). */
export const forgetMemory = () => memory.clear();

export function forget(start: string) {
  // prepareMerchant clears all cached answers on sign-out and on writes. Only
  // a sign-out should cost a packer their ticks.
  if (!start) {
    try { if (!localStorage.getItem("changle.session")) clearPacking(); } catch { /* No storage. */ }
  }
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

// Packing ticks must outlive the tab but never contain a copy of a merchant answer.
// A code's presence is its tick; its value is the revision the packer saw.
declare const localStorage: typeof sessionStorage;
const packingKey = "tuan.packed";
const week = 7 * 86_400_000;
type Ticks = Record<string, number>;
type Packing = { signIn: string; shop: string; offers: Record<string, { expires: number; ticks: Ticks }> };
let visit: Packing | null = null;

function readPacking(): Packing | null {
  if (visit) return visit;
  try {
    const saved = JSON.parse(localStorage.getItem(packingKey) ?? "null");
    if (saved?.offers && typeof saved.offers === "object") return saved;
  } catch {
    // A damaged record or storage disabled.
  }
  return null;
}

export function clearPacking(unlessShop?: string) {
  if (unlessShop && readPacking()?.shop === unlessShop) return;
  visit = null;
  try {
    localStorage.removeItem(packingKey);
  } catch {
    // Storage disabled.
  }
}

function savePacking(data: Packing) {
  try {
    if (data.signIn && Object.keys(data.offers).length) localStorage.setItem(packingKey, JSON.stringify(data));
    else localStorage.removeItem(packingKey);
    if (data.signIn) {
      visit = null;
      return;
    }
  } catch {
    // A full phone must not bring stale ticks back on the next visit.
    try { localStorage.removeItem(packingKey); } catch { /* Storage disabled. */ }
  }
  visit = data;
}

/** Use prepareMerchant's sign-in fingerprint, never the bearer token. */
export function packingFor(shop: string, offer: { id: string; closesAt: number; kind: string; status: string }, now: number, toggle?: { code: string; rev: number }) {
  let signIn = "";
  try { signIn = sessionStorage.getItem("tuan.sign-in") ?? ""; } catch { /* Memory only. */ }
  const saved = readPacking();
  const data: Packing = saved?.shop === shop && saved.signIn === signIn ? saved : { signIn, shop, offers: {} };
  let changed = saved !== null && data !== saved;
  for (const [id, entry] of Object.entries(data.offers)) {
    if (!entry?.ticks || !(entry.expires > now)) {
      delete data.offers[id];
      changed = true;
    }
  }
  const prior = data.offers[offer.id];
  // The API has no timestamp for an early close. Count from when we first saw it closed.
  // A store never closes: its ticks last a week after the last one, so they don't pile up for good.
  const expires = offer.kind === "store"
    ? toggle ? now + week : prior?.expires ?? now + week
    : offer.status === "closed"
      ? Math.min(prior?.expires ?? Infinity, Math.min(now, offer.closesAt) + week)
      : offer.closesAt + week;
  const ticks = { ...prior?.ticks };
  if (toggle && expires > now) {
    if (ticks[toggle.code] === toggle.rev) delete ticks[toggle.code];
    else ticks[toggle.code] = toggle.rev;
    changed = true;
  }
  if (prior?.expires !== expires && prior) changed = true;
  if (expires > now && Object.keys(ticks).length) data.offers[offer.id] = { expires, ticks };
  else delete data.offers[offer.id];
  if (changed) savePacking(data);
  return { ticks: data.offers[offer.id]?.ticks ?? {}, temporary: !!visit || !signIn, expired: expires <= now };
}
