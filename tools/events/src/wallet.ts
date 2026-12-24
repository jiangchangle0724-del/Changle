// 收藏跟着账号 (Steve, 2026-12-22: 玩什么先逛，收藏时登录): the wallet of someone signed in to changle.ca, the same on every
// phone they sign in on. The phone keeps its list as before (src/client/saved.ts) and tells this one what changed; the
// answer is the account's whole list. An event is kept as the phone has it (its id, its day and last day, when, its name,
// where, its organiser's page), so it can still be shown once the list has moved on, and goes a month after its last day.
// Whose a session is, the rooms server says (as for the owner's page, src/owner.ts).
import { tokenOf } from "./owner";
import { ensureSchema } from "./schema";
import { vanParts } from "./time";

export interface Kept {
  id: string;
  /** the day it was kept for, and its last */
  d: string;
  e: string;
  w: string;
  t: string;
  v: string;
  u: string;
}
/** What an account keeps at the most, and what one asking may bring. */
export const WALLET_MAX = 300;
const ADD_MAX = 100;
const LONG: Record<"id" | "w" | "t" | "v" | "u", number> = { id: 200, w: 60, t: 300, v: 200, u: 600 };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const AFTER_DAYS = 30;

/** One as a phone sends it, or null when it isn't one. */
export function asKept(sent: unknown): Kept | null {
  const x = (sent && typeof sent === "object" ? sent : {}) as Record<string, unknown>;
  const words = (k: keyof typeof LONG) => (typeof x[k] === "string" ? (x[k] as string).slice(0, LONG[k]) : "");
  const day = (k: "d" | "e") => (typeof x[k] === "string" && DAY.test(x[k] as string) ? (x[k] as string) : "");
  const id = words("id");
  const d = day("d");
  if (!id || id !== x.id || !d) return null;
  const e = day("e");
  // (its organiser's page is a link on the phone: a web page, or none)
  const u = words("u");
  return { id, d, e: e > d ? e : d, w: words("w"), t: words("t"), v: words("v"), u: /^https?:\/\//.test(u) ? u : "" };
}

/** The account a session is, or why there's none: 401 not signed in, 503 the rooms server can't say. */
async function accountOf(req: Request, env: Pick<Env, "ROOMS">): Promise<string | 401 | 503> {
  const token = tokenOf(req);
  if (!token) return 401;
  let res: Response;
  try {
    res = await env.ROOMS.fetch("https://rooms.changle.ca/api/me", { headers: { authorization: `Bearer ${token}` } });
  } catch {
    return 503;
  }
  if (res.status === 401 || res.status === 403) return 401;
  if (!res.ok) return 503;
  const id = ((await res.json().catch(() => null)) as { user?: { id?: unknown } } | null)?.user?.id;
  return typeof id === "string" && id ? id : 401;
}

/** An account deleted at changle.ca: what it kept goes. Returns how many there were. */
export async function forgetWallet(db: D1Database, account: unknown): Promise<number> {
  if (typeof account !== "string" || !/^[A-Za-z0-9_-]{4,40}$/.test(account)) return 0;
  await ensureSchema(db);
  return (await db.prepare("DELETE FROM saved WHERE account = ?1").bind(account).run()).meta.changes;
}

/** POST /go/api/saved { add: Kept[], remove: ids }: what changed on this phone, answered with the account's list, the soonest first. */
export async function wallet(req: Request, env: Pick<Env, "ROOMS" | "DB">, body: Record<string, unknown> | null, now = Date.now()): Promise<{ status: number; body: unknown }> {
  if (!body) return { status: 400, body: { error: "json" } };
  const who = await accountOf(req, env);
  if (typeof who === "number") return { status: who, body: { error: who === 401 ? "signin" : "down" } };
  await ensureSchema(env.DB);
  const add = (Array.isArray(body.add) ? body.add : []).slice(0, ADD_MAX).flatMap((one) => asKept(one) ?? []);
  const remove = (Array.isArray(body.remove) ? body.remove : []).slice(0, WALLET_MAX).filter((id): id is string => typeof id === "string" && id.length <= LONG.id);
  const over = vanParts(now - AFTER_DAYS * 86_400_000).date;
  const db = env.DB;
  const changes = [
    db.prepare("DELETE FROM saved WHERE until < ?1").bind(over),
    ...(remove.length ? [db.prepare("DELETE FROM saved WHERE account = ?1 AND id IN (SELECT value FROM json_each(?2))").bind(who, JSON.stringify(remove))] : []),
    ...(add.length
      ? [
          db
            .prepare("INSERT INTO saved (account, id, kept, until, at) SELECT ?1, json_extract(value, '$.id'), value, json_extract(value, '$.e'), ?3 FROM json_each(?2) WHERE true ON CONFLICT(account, id) DO UPDATE SET kept = excluded.kept, until = excluded.until")
            .bind(who, JSON.stringify(add), now),
          // (the latest kept stay)
          db.prepare("DELETE FROM saved WHERE account = ?1 AND id NOT IN (SELECT id FROM saved WHERE account = ?1 ORDER BY at DESC, id LIMIT ?2)").bind(who, WALLET_MAX),
        ]
      : []),
  ];
  const done = await db.batch<{ kept: string }>([...changes, db.prepare("SELECT kept FROM saved WHERE account = ?1 AND until >= ?2 ORDER BY json_extract(kept, '$.d'), id").bind(who, vanParts(now).date)]);
  return { status: 200, body: { list: done[done.length - 1].results.map((row) => JSON.parse(row.kept) as Kept) } };
}
