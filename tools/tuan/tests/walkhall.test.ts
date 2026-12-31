// A long walk at a hall (T204): people booking tables, coming, staying longer, moving, not coming, several at once.
import { env } from "cloudflare:workers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { TAIL_HEADER, type BoardPage, type BookingPage } from "../src/api";
import { ensureSchema } from "../src/server/schema";
import worker from "../src/server/worker";
import { SESSION } from "./accounts";
import { talliesHold } from "./holds";

beforeEach(async () => void (await ensureSchema(env.DB)));
afterAll(talliesHold);
const MIN = 60_000;
function dice(seed: number) {
  let h = seed | 0;
  const roll = () => { h = (h + 0x6d2b79f5) | 0; let x = Math.imul(h ^ (h >>> 15), 1 | h); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32; };
  return { roll, upTo: (n: number) => Math.floor(roll() * n), one: <T>(of: readonly T[]): T => of[Math.floor(roll() * of.length)], odds: (p: number) => roll() < p };
}
let nth = 0;
async function call<T>(method: string, path: string, { session, body, tail }: { session?: string; body?: unknown; tail?: string } = {}): Promise<{ status: number; data: T }> {
  const headers: Record<string, string> = { "cf-connecting-ip": `198.51.132.${1 + (++nth % 250)}`, ...(session ? { authorization: `Bearer ${session}` } : {}), ...(tail ? { [TAIL_HEADER]: tail } : {}), "content-type": "application/json" };
  const res = await worker.fetch(new Request(`https://changle.ca/tuan/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: res.status, data: (await res.json()) as T };
}
interface Seen { code: string; kind: string; place: number; at: number; end: number; status: string; source: string; amount: number | null; phone: string }
async function walk(seed: number, steps: number, plan: Record<string, unknown> = {}): Promise<string[]> {
  const { upTo, one, odds, roll } = dice(seed);
  const slug = `hallwalk-${crypto.randomUUID().slice(0, 6)}`;
  const wrong: string[] = [], log: string[] = [];
  expect((await call("POST", "/admin/shops", { session: SESSION.owner, body: { slug, name: "走一走台球", kind: "play", contact: "微信 hall", members: ["leader@example.com"] } })).status).toBe(200);
  const set = await call("POST", `/my/shops/${slug}/booking`, { session: SESSION.leader, body: {
    on: true, unit: "table", kinds: [{ id: "pool", name: "中八", note: "", count: 2, price: 1800, seats: 4, minutes: null }, { id: "snooker", name: "斯诺克", note: "", count: 1, price: 2500, seats: 4, minutes: null }],
    shared: 0, week: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), shut: [], step: 30, least: 60, most: 180, lead: 0, ahead: 7, hold: 15, gap: 0, ask: false, live: true, line: false, address: "", note: "", ...plan } });
  expect(set.status, JSON.stringify(set.data)).toBe(200);
  const known: { code: string; tail: string }[] = [];
  const key = () => crypto.randomUUID().replaceAll("-", "").slice(0, 24);
  const said = (what: string, got: { status: number; data: unknown }) => { const line = `${log.length} ${what} → ${got.status < 400 ? "ok" : `${got.status} ${(got.data as { error?: string }).error}`}`; log.push(line); if (got.status >= 500) wrong.push(`the server's fault: ${line}`); return got.status < 400; };
  const base = Math.ceil(Date.now() / (30 * MIN)) * 30 * MIN;
  const start = () => base + upTo(20) * 30 * MIN;
  const rows = async () => (await env.DB.prepare("SELECT code, kind, place, at, end_at AS end, status, source, amount, phone FROM bookings WHERE shop_id = (SELECT id FROM shops WHERE slug = ?)").bind(slug).all<Seen>()).results;
  const book = async () => {
    const tail = String(1000 + ++nth), kind = odds(0.7) ? "pool" : "snooker", at = start(), minutes = 60 + 30 * upTo(5);
    const got = await call<BookingPage>("POST", `/shops/${slug}/bookings`, { body: { key: key(), kind, at, minutes, people: 2, name: "客人", phone: `604 555 ${tail}` } });
    if (said(`book ${kind} +${(at - base) / MIN} ${minutes}`, got)) known.push({ code: got.data.booking.code, tail });
  };
  const flagged = new Set<string>();
  for (let step = 0; step < steps && wrong.length < 10; step++) {
    const it = known.length ? one(known) : null;
    const turn = roll();
    const shop = (code: string, body: object) => call("POST", `/my/bookings/${code}`, { session: SESSION.leader, body });
    const shopAt = (body: object) => call<{ booking: { code: string } }>("POST", `/my/shops/${slug}/bookings`, { session: SESSION.leader, body });
    if (!it || turn < 0.3) { if (odds(0.4)) await Promise.all([book(), book(), book(), book()]); else await book(); }
    else if (turn < 0.36) said(`${it.code} they call it off`, await call("POST", `/bookings/${it.code}`, { tail: it.tail, body: { do: "cancel" } }));
    else if (turn < 0.46) said(`${it.code} they move it`, await call("POST", `/bookings/${it.code}`, { tail: it.tail, body: { do: "move", kind: odds(0.7) ? "pool" : "snooker", at: start(), minutes: 60 + 30 * upTo(5), people: 2, name: "客人", phone: `604 555 ${it.tail}` } }));
    else if (turn < 0.54) { const got = await shopAt({ key: key(), kind: odds(0.7) ? "pool" : "snooker", place: 1 + upTo(2), walkin: true, minutes: odds(0.5) ? null : 60 }); if (said("somebody walks in", got)) known.push({ code: got.data.booking.code, tail: "" }); }
    else if (turn < 0.6) { const got = await shopAt({ key: key(), kind: odds(0.7) ? "pool" : "snooker", place: 1 + upTo(2), at: start(), minutes: 60 + 30 * upTo(4), name: "电话客人", phone: "" }); if (said("written down by the shop", got)) known.push({ code: got.data.booking.code, tail: "" }); }
    else {
      const move = one([{ do: "here" }, { do: "here", place: 1 + upTo(2) }, { do: "done" }, { do: "noshow" }, { do: "cancel" }, { do: "back" }, { do: "back" }, { do: "place", place: 1 + upTo(2) }, { do: "until", end: start() }, { do: "time", at: start(), minutes: 60 + 30 * upTo(4) }] as const);
      if (odds(0.25)) { const other = one([{ do: "cancel" }, { do: "here" }, { do: "back" }, { do: "place", place: 1 + upTo(2) }]); const got = await Promise.all([shop(it.code, move), shop(it.code, other)]); said(`${it.code} at once ${JSON.stringify(move)}`, got[0]); said(`${it.code} at once ${JSON.stringify(other)}`, got[1]); }
      else said(`${it.code} ${JSON.stringify(move)}`, await shop(it.code, move));
    }
    // nobody's promised a table somebody else is promised
    const all = (await rows()).filter((row) => row.status === "new" || row.status === "confirmed");
    for (const [n, a] of all.entries()) for (const b of all.slice(n + 1)) if (a.kind === b.kind && a.place === b.place && a.at < b.end && b.at < a.end) { const pair = `${a.code}+${b.code}`; if (!flagged.has(pair)) { flagged.add(pair); wrong.push(`${a.kind} ${a.place} promised twice: ${a.code} ${(a.at - base) / MIN}–${(a.end - base) / MIN}, ${b.code} ${(b.at - base) / MIN}–${(b.end - base) / MIN} [after ${log.at(-1)}]`); } }
    const board = await call<BoardPage>("GET", `/my/shops/${slug}/bookings`, { session: SESSION.leader });
    if (board.status !== 200) wrong.push(`the board: ${board.status} [after ${log.at(-1)}]`);
  }
  if (wrong.length) console.log(`LOG ${seed}\n${log.slice(-300).join("\n")}\nWRONG ${seed}\n${wrong.join("\n")}\nEND`);
  return wrong;
}
describe("a long walk at a hall", () => {
  it.each([1, 2])("nobody's table is somebody else's (%i)", async (seed) => expect(await walk(seed, 120)).toEqual([]), 240_000);
  it.each([21])("…nor where kinds share their tables (%i)", async (seed) => expect(await walk(seed, 120, { shared: 2, ask: true })).toEqual([]), 240_000);
});
