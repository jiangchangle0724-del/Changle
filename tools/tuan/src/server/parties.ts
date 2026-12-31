// 一起点 (T169), kept: the orders several people are filling (migrations/0101_parties.sql, the rules are src/engine/party.ts). All
// of one is a row: its page is looked at again and again while it's open, and asks for that row alone.
import { PARTY_KEPT, PARTY_NAMES, type Part, type PartyOf } from "../engine/party";
import { refusedByTable } from "./store";

type Row = Record<string, unknown>;
const when = (v: unknown): number | null => (typeof v === "number" ? v : null);

export interface Party {
  token: string;
  /** the key of the phone that started it */
  key: string;
  offerId: string;
  parts: Part[];
  /** goes up with every change to it */
  rev: number;
  /** the order it became, and that one's own count of changes */
  orderCode: string | null;
  orderRev: number | null;
  createdAt: number;
  overAt: number | null;
}
const partyOf = (row: Row): Party => ({
  token: String(row.token), key: String(row.host_key), offerId: String(row.offer_id), parts: JSON.parse(String(row.parts)) as Part[], rev: Number(row.rev),
  orderCode: row.order_code ? String(row.order_code) : null, orderRev: when(row.order_rev), createdAt: when(row.created_at) ?? 0, overAt: when(row.over_at),
});
const one = async (db: D1Database, where: "token" | "host_key", bind: string): Promise<Party | null> => {
  const row = await db.prepare(`SELECT p.*, o.rev AS order_rev FROM parties p LEFT JOIN orders o ON o.code = p.order_code WHERE p.${where} = ?`).bind(bind).first<Row>();
  return row && partyOf(row);
};
export const partyAt = (db: D1Database, token: string): Promise<Party | null> => one(db, "token", token);
export const partyByKey = (db: D1Database, key: string): Promise<Party | null> => one(db, "host_key", key);

/** False when the same one was sent twice at once: the first is there. */
export async function insertParty(db: D1Database, { token, key, offerId, parts }: Pick<Party, "token" | "key" | "offerId" | "parts">, now: number): Promise<boolean> {
  try {
    await db.prepare("INSERT INTO parties (token, host_key, offer_id, parts, created_at) VALUES (?, ?, ?, ?, ?)").bind(token, key, offerId, JSON.stringify(parts), now).run();
    return true;
  } catch (e) {
    return refusedByTable(e);
  }
}

/** Its parts as they are now, in place of what was read (`rev`). False when somebody was quicker: it's to be read again. (`open`: only while it's still being filled.) */
export async function keepParts(db: D1Database, { token, rev }: Pick<Party, "token" | "rev">, parts: readonly Part[], open = true): Promise<boolean> {
  const done = await db
    .prepare(`UPDATE parties SET parts = ?3, rev = rev + 1 WHERE token = ?1 AND rev = ?2${open ? " AND order_code IS NULL AND over_at IS NULL" : ""}`)
    .bind(token, rev, JSON.stringify(parts))
    .run();
  return done.meta.changes > 0;
}

/** Called off by whoever started it, unless it's an order by now. */
export async function callOff(db: D1Database, token: string, now: number): Promise<boolean> {
  return (await db.prepare("UPDATE parties SET over_at = ?2, rev = rev + 1 WHERE token = ?1 AND order_code IS NULL AND over_at IS NULL").bind(token, now).run()).meta.changes > 0;
}
/** Who had what, as its order keeps it (src/server/store.ts insertOrder, which says in the same breath that it's an order now). */
export const partyKept = ({ token, rev, parts }: Party): PartyOf & { rev: number } => ({ token, rev, parts: parts.map(({ id, name, lines }) => ({ id, name, lines })) });

/** Those that never became an order, some weeks on; those whose order is gone (示例店's visits go after a week), and a visitor's at an example shop with them; and after some weeks more, everybody's names, in what's left. */
export async function clearParties(db: D1Database, now: number): Promise<void> {
  await db.batch([
    db
      .prepare(
        `DELETE FROM parties WHERE created_at < ?1
           OR (order_code IS NULL AND created_at < ?2)
           OR (order_code IS NOT NULL AND NOT EXISTS (SELECT 1 FROM orders WHERE code = parties.order_code))
           OR (order_code IS NULL AND created_at < ?3 AND offer_id IN (SELECT f.id FROM offers f JOIN shops s ON s.id = f.shop_id WHERE s.demo = 1))`,
      )
      .bind(now - PARTY_NAMES, now - PARTY_KEPT, now - 7 * 86_400_000),
    db.prepare("UPDATE orders SET party = NULL WHERE party IS NOT NULL AND created_at < ?1").bind(now - PARTY_NAMES),
  ]);
}
