// Who is signed in with a changle.ca account. The page sends the session the site keeps on the phone
// (`Authorization: Bearer …`, site/src/lib/api.ts), and this Worker asks the rooms server
// (site/worker) whose it is, Worker to Worker over the SITE binding, never over the public address:
// the same way as 两清 (tools/split/src/server/who.ts) and 温村好物 (tools/tuan/src/server/who.ts).
//
// A sign-in found is kept for five minutes under the session's fingerprint. One not found isn't
// kept: signing in again works at once.

/** A signed-in changle.ca account: its id and its name (as much of it as a seat shows). */
export type Account = { id: string; name: string };
export type Asked = { ok: true; who: Account } | { ok: false; error: "signin" | "down" };

const ACCOUNT_RE = /^u[a-z0-9]{6,20}$/;
/** A session as the site makes them (site/worker/hub.ts). */
const TOKEN_RE = /^[A-Za-z0-9_-]{20,80}$/;
const KEEP_SECONDS = 300;

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Where an answer is kept: an address nobody can ask for, named by the session's fingerprint (never the session itself). */
const keptAt = (fingerprint: string) => new Request(`https://who.suibian.invalid/${fingerprint}`);

/** The account the rooms server describes, as 随便 keeps it; null when it isn't one. */
function asAccount(user: unknown): Account | null {
  const u = (user && typeof user === "object" ? user : {}) as Record<string, unknown>;
  if (typeof u.id !== "string" || !ACCOUNT_RE.test(u.id)) return null;
  return { id: u.id, name: typeof u.name === "string" ? u.name.trim().slice(0, 16) : "" };
}

/** The site session a request carries; null when it carries none, or something that isn't one. */
export function sessionOf(req: Request): string | null {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  return TOKEN_RE.test(token) ? token : null;
}

/** Just enough of Cloudflare's cache for this (the tests pass their own). */
export type Kept = { match(key: Request): Promise<Response | undefined>; put(key: Request, res: Response): Promise<void> };

/** Whose session this is. "signin": nobody's (or it ran out, or the account is shut out). "down": the rooms server can't say right now. */
export async function whoIs(token: string, site: Pick<Fetcher, "fetch">, cache: Kept = (caches as unknown as { default: Kept }).default): Promise<Asked> {
  const key = keptAt(await sha256(`suibian:${token}`));
  // (keeping the answer is a saving, not something signing in depends on: a cache that fails is passed by)
  try {
    const kept = await cache.match(key);
    const who = kept ? asAccount(await kept.json()) : null;
    if (who) return { ok: true, who };
  } catch {
    // ask
  }
  let res: Response;
  try {
    res = (await site.fetch("https://rooms.changle.ca/api/me", { headers: { authorization: `Bearer ${token}` } })) as unknown as Response;
  } catch {
    return { ok: false, error: "down" };
  }
  // 401: no such session, or it ran out. 403: the account is shut out.
  if (res.status === 401 || res.status === 403) return { ok: false, error: "signin" };
  if (!res.ok) return { ok: false, error: "down" };
  const data = (await res.json().catch(() => null)) as { user?: unknown } | null;
  const who = asAccount(data?.user);
  if (!who) return { ok: false, error: data ? "signin" : "down" };
  await cache.put(key, new Response(JSON.stringify(who), { headers: { "content-type": "application/json", "cache-control": `max-age=${KEEP_SECONDS}` } })).catch(() => {});
  return { ok: true, who };
}

let door: { at: number; shut: boolean } | null = null;
/**
 * Does the front page ask for a sign-in (进门先登录 in changle.ca's back office)? Then nobody opens a table
 * without one either. The rooms server's answer is kept for a minute; without one, it's as it last was.
 */
export async function doorShut(site: Pick<Fetcher, "fetch"> | undefined, now = Date.now()): Promise<boolean> {
  if (!site || (door && now - door.at < 60_000)) return door?.shut ?? false;
  try {
    const res = (await site.fetch("https://rooms.changle.ca/api/doors")) as unknown as Response;
    if (res.ok) door = { at: now, shut: ((await res.json()) as { eat?: unknown }).eat === true };
  } catch {
    // as it last was
  }
  return door?.shut ?? false;
}
