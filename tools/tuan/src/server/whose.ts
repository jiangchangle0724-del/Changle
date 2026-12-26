// 店认人，不认邮箱 (T170). A shop's people, and whoever asked to open one, are given by the email of their changle.ca
// account. An account may move to another email, and an address may be somebody else's later. So each row also says whose
// account it is (shop_members.uid, applications.uid), from when that account is first here, and as an account comes in:
//   - what is its own comes along to the email it has now;
//   - what another account had under this email is put aside, under a name no account can have, till that one is back.
// (An account that's deleted leaves its shop put aside for good: the site's owner gives it to somebody, as any shop.)

import { ASIDE } from "../engine/helpers";

/** How a row put aside is named (src/engine/helpers.ts, wasEmail). */
const PUT_ASIDE = `'${ASIDE}' || email || ' ' || uid`;

/** An account looked at in the last few minutes isn't looked at again (each Worker remembers for itself). */
const KEPT_MS = 5 * 60_000;
const lately = new Map<string, number>();

/** An account has come in: what is its own, and only that, is under its email from here on. (One small question, and nothing written, nearly always.) */
export async function settleAccount(db: D1Database, { id, email }: { id: string; email: string }, now: number): Promise<void> {
  const key = `${id} ${email}`;
  if ((lately.get(key) ?? 0) > now) return;
  const off = await db
    .prepare(
      `SELECT EXISTS (SELECT 1 FROM shop_members WHERE email = ?2 AND uid != ?1) OR EXISTS (SELECT 1 FROM shop_members WHERE uid = ?1 AND email != ?2)
           OR EXISTS (SELECT 1 FROM applications WHERE email = ?2 AND uid != ?1) OR EXISTS (SELECT 1 FROM applications WHERE uid = ?1 AND email != ?2) AS off`,
    )
    .bind(id, email)
    .first<number>("off");
  if (off) {
    const run = (sql: string) => db.prepare(sql).bind(id, email);
    await db.batch([
      // somebody else's, put aside; and their phones hear nothing more meant for this address
      run("DELETE FROM push_subs WHERE kind = 'merchant' AND ref = ?2 AND EXISTS (SELECT 1 FROM shop_members WHERE email = ?2 AND uid NOT IN ('', ?1))"),
      run(`UPDATE shop_members SET email = ${PUT_ASIDE} WHERE email = ?2 AND uid NOT IN ('', ?1)`),
      run(`UPDATE applications SET email = ${PUT_ASIDE} WHERE email = ?2 AND uid NOT IN ('', ?1)`),
      // nobody's yet: this account's
      run("UPDATE shop_members SET uid = ?1 WHERE email = ?2 AND uid = ''"),
      run("UPDATE applications SET uid = ?1 WHERE email = ?2 AND uid = ''"),
      // its own, from the email it had: along to this one (and its phones; at a shop that has it under both, the one that may do more)
      run("UPDATE OR IGNORE push_subs SET ref = ?2 WHERE kind = 'merchant' AND ref IN (SELECT email FROM shop_members WHERE uid = ?1 AND email != ?2)"),
      run("UPDATE shop_members SET role = 'full' WHERE email = ?2 AND shop_id IN (SELECT shop_id FROM shop_members WHERE uid = ?1 AND email != ?2 AND role = 'full')"),
      run("UPDATE OR IGNORE shop_members SET email = ?2 WHERE uid = ?1 AND email != ?2"),
      run("DELETE FROM shop_members WHERE uid = ?1 AND email != ?2"),
      run("UPDATE applications SET email = ?2 WHERE uid = ?1 AND email != ?2"),
    ]);
  }
  if (lately.size > 500) lately.clear();
  lately.set(key, now + KEPT_MS);
}
