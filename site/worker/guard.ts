/**
 * The guard at the door (Dec 22, 2026): how fast one network may ask, counted by Cloudflare where
 * its requests come in (the `ratelimits` bindings: free, nothing written down), before a table or
 * the hub is woken for it. The numbers in wrangler.jsonc are far above a room full of phones on one
 * Wi-Fi and far below a script. Plain functions, so tests/guard.test.ts runs them on their own.
 */

/** A `ratelimits` binding. There is none in the tests, where nobody is counted. */
export type Limiter = { limit(o: { key: string }): Promise<{ success: boolean }> };

/**
 * The network a request comes from, for counting: an IPv4 address as it is, an IPv6 one by its first
 * half. One home, or one phone, has the whole second half to itself, so a count by full addresses
 * would never count anybody twice.
 */
export function networkOf(ip: string | null | undefined): string {
  const a = (ip ?? "").trim().toLowerCase();
  if (!a.includes(":")) return a;
  // (its last 32 bits may be written as an IPv4 address: two groups like the others)
  const v4 = /:(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(a);
  const hex = (hi: string, lo: string) => (Number(hi) * 256 + Number(lo)).toString(16);
  const full = v4 ? `${a.slice(0, v4.index)}:${hex(v4[1], v4[2])}:${hex(v4[3], v4[4])}` : a;
  const [head, tail] = full.split("::");
  const front = head ? head.split(":") : [];
  const back = tail ? tail.split(":") : [];
  // (`::` stands for as many groups of zeros as are missing)
  const all = tail === undefined ? front : [...front, ...Array<string>(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back];
  const groups = all.map((x) => x.replace(/^0+(?=.)/, ""));
  // an IPv4 address dressed as an IPv6 one (::ffff:1.2.3.4) is that IPv4 address
  if (groups.length === 8 && groups.slice(0, 5).every((g) => g === "0") && groups[5] === "ffff") {
    return groups.slice(6).flatMap((g) => [parseInt(g, 16) >> 8, parseInt(g, 16) & 255]).join(".");
  }
  return `${groups.slice(0, 4).join(":")}::/64`;
}

/** Whether this one goes through. A guard that can't count lets everyone in: the party comes first. */
export async function mayPass(limiter: Limiter | undefined, key: string): Promise<boolean> {
  if (!limiter || !key) return true;
  try {
    return (await limiter.limit({ key })).success;
  } catch {
    return true;
  }
}

/** This server running on a computer by itself (`wrangler dev`): Cloudflare never says that of a request of its own. */
export const isLocal = (req: Request): boolean => ["127.0.0.1", "::1"].includes(req.headers.get("CF-Connecting-IP") ?? "");

/**
 * What every answer of this server says of itself to a browser: it is what it says it is, it is data
 * (nothing in it runs, no page shows it in a frame), and this address is only ever asked over https.
 */
export const ANSWER_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000",
};

/* ---------------- a seat's key ---------------- */

/** What a phone sends as its key (src/online/phone.ts makes it). */
const KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;

/** A key as the table keeps it: its fingerprint, never the key. Empty for a page from before keys. */
export async function keyPrint(key: unknown): Promise<string> {
  if (typeof key !== "string" || !KEY_RE.test(key)) return "";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`seat:${key}`));
  return [...new Uint8Array(digest).slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A new id for a phone that said it was someone it can't show it is. */
export function strangerId(): string {
  return `p${[...crypto.getRandomValues(new Uint8Array(10))].map((b) => (b % 36).toString(36)).join("")}`;
}
