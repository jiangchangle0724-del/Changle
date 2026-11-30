/**
 * Consent records (CON-4; assessment 1.22): for each item a person agreed to, the account, the item, its version, the
 * SHA-256 of the text as shown, the UTC time, the choice, the language and the version of the app. Kept in the
 * account's own database with the rest of what is about the account, not in the vault: erasing the vault leaves them.
 *
 * Only what the app could have shown is taken (`isKnownText`, src/core/consent.ts), and the same thing agreed to again
 * writes nothing: a session can make at most one line for each version of each item in each language, so no one signed
 * in can fill the table.
 *
 * Plain synchronous functions on a `Db`, like ways.ts. The table is newer than the databases made before it, so it is
 * made where it is needed.
 */
import { CONSENT_ITEMS, REQUIRED, isConsentItem, isConsentLang, isKnownText, type ConsentItem, type ConsentLang } from "../core/consent";
import type { Db } from "./chunks";

/** The app's version as it says it, kept with each line: a short word of letters, digits, dots and hyphens. */
const isAppVersion = (x: unknown): x is string => typeof x === "string" && /^[A-Za-z0-9.-]{1,40}$/.test(x);
const isTime = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;

function consentTable(db: Db): void {
  db.sql.exec(`CREATE TABLE IF NOT EXISTS consents (n INTEGER PRIMARY KEY, at INTEGER NOT NULL, account TEXT NOT NULL, item TEXT NOT NULL, version INTEGER NOT NULL, hash TEXT NOT NULL, lang TEXT NOT NULL, choice TEXT NOT NULL, app TEXT NOT NULL)`);
  db.sql.exec(`CREATE INDEX IF NOT EXISTS consents_by_item ON consents (item, version)`);
}

/** The newest version of each item agreed to, when, and in which language. */
export function consentsGiven(db: Db): { item: ConsentItem; version: number; at: number; lang: ConsentLang }[] {
  consentTable(db);
  return CONSENT_ITEMS.flatMap((item) => {
    const row = db.sql.exec(`SELECT version, at, lang FROM consents WHERE item = ? AND choice = 'agreed' ORDER BY version DESC, n DESC LIMIT 1`, item).toArray()[0];
    return row && isConsentLang(row.lang) ? [{ item, version: Number(row.version), at: Number(row.at), lang: row.lang }] : [];
  });
}

/** The items the account has still to agree to, at the version required now (CON-1; CON-4's "asks for consent again"). */
export function consentNeeded(db: Db): ConsentItem[] {
  const given = new Map(consentsGiven(db).map((one) => [one.item, one.version]));
  return CONSENT_ITEMS.filter((item) => (given.get(item) ?? 0) < REQUIRED[item]);
}

export type Agreed = { item: unknown; version: unknown; hash: unknown };

/**
 * Records what a person agreed to, all of it or nothing: each item a text the app shows (its version, its language,
 * the hash of its bytes), and the language and the app's version as the request says them. False, and nothing
 * written, when any of it is not. The number of lines written: none when everything was agreed to before, as it was.
 */
export function recordConsent(db: Db, account: string, items: unknown, lang: unknown, app: unknown, now: number): number | null {
  if (!isTime(now) || !Array.isArray(items) || items.length === 0 || items.length > CONSENT_ITEMS.length || !isConsentLang(lang) || !isAppVersion(app)) return null;
  const read: { item: ConsentItem; version: number; hash: string }[] = [];
  for (const one of items as Agreed[]) {
    if (typeof one !== "object" || one === null || !isConsentItem(one.item) || typeof one.version !== "number" || !Number.isSafeInteger(one.version) || one.version < 1) return null;
    if (!isKnownText(one.item, one.version, lang, one.hash) || read.some((was) => was.item === one.item)) return null;
    read.push({ item: one.item, version: one.version, hash: one.hash as string });
  }
  consentTable(db);
  let written = 0;
  for (const one of read) {
    const there = db.sql.exec(`SELECT 1 AS there FROM consents WHERE item = ? AND version = ? AND hash = ? AND lang = ? AND choice = 'agreed' LIMIT 1`, one.item, one.version, one.hash, lang).toArray().length > 0;
    if (there) continue;
    db.sql.exec(`INSERT INTO consents (at, account, item, version, hash, lang, choice, app) VALUES (?, ?, ?, ?, ?, ?, 'agreed', ?)`, now, account, one.item, one.version, one.hash, lang, app);
    written++;
  }
  return written;
}
