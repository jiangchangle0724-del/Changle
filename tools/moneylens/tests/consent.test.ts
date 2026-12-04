/**
 * Agreeing before use (CON-1 to CON-6; assessment 1.22): the texts in legal/ against the hashes the server knows
 * (src/core/consent.ts), what the texts must and must not say, and the server's records (src/server/consent.ts,
 * account.ts `consent`, `consents`, and `vault/start` refused before them), through the device's own calls
 * (src/app/consent.ts, door.ts). Every id here is invented.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { agree, consents, textHash } from "../src/app/consent";
import { draft, keep, standing, type Ask } from "../src/app/door";
import { CONSENT_ITEMS, CONSENT_LANGS, CURRENT, HASHES, REQUIRED, type ConsentItem, type ConsentLang } from "../src/core/consent";
import { newId } from "../src/core/ids";
import { ACTIONS, act, proofsIn, signIn } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { sqlite } from "./sqlremote";

const A = "uinventedcons1";
const T0 = Date.UTC(2026, 10, 30, 6, 0, 0);
const asked = configOf({ ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A, CONSENT: "required" })!;
const text = (item: ConsentItem, lang: ConsentLang): string => readFileSync(`legal/${item}.${lang}.md`, "utf8");
const all = (lang: ConsentLang) => CONSENT_ITEMS.map((item) => ({ item, version: CURRENT[item], text: text(item, lang) }));

function server(cfg = asked) {
  const db = sqlite();
  let now = T0;
  const device = async (): Promise<Ask> => {
    const hash = (await hashOf(newToken()))!;
    assert.equal(signIn(db, { account: A, session: newId(), hash, label: "Safari on iPhone", owner: false }, now++, cfg.gate), "ok");
    return async (action, body = {}) => {
      const bytes = new TextEncoder().encode(JSON.stringify(body));
      const proofs = await proofsIn(action, bytes);
      const answer = proofs ? act(db, { account: A, hash, action, body: bytes, proofs }, now++, cfg) : { status: 400, json: { ok: false, why: "bad-request" } };
      return { status: answer.status, json: JSON.parse(JSON.stringify(answer.json ?? {})) as Record<string, unknown> };
    };
  };
  // (a request refused writes nothing, not even the table)
  const rows = (): { item: string; version: number; lang: string; account: string; app: string; choice: string; hash: string }[] =>
    db.raw.prepare(`SELECT name FROM sqlite_master WHERE name = 'consents'`).all().length === 0 ? [] : (db.raw.prepare(`SELECT item, version, lang, account, app, choice, hash FROM consents ORDER BY n`).all() as never);
  const lines = (): number => (db.raw.prepare(`SELECT COUNT(*) AS n FROM events WHERE kind = 'consent-given'`).all()[0] as { n: number }).n;
  return { db, device, rows, lines };
}

test("each text the app shows is the one whose hash the server knows, in both languages, at the version shown now", () => {
  for (const item of CONSENT_ITEMS)
    for (const lang of CONSENT_LANGS) {
      const bytes = readFileSync(`legal/${item}.${lang}.md`);
      const hash = createHash("sha256").update(bytes).digest("hex");
      assert.equal(HASHES[`${item}/${CURRENT[item]}/${lang}`]?.at(-1), hash, `${item}.${lang}.md changed: a change that matters raises its version (and REQUIRED), one that does not adds its hash to the version's`);
      // (the bytes are what is hashed: no byte-order mark, no carriage returns, as legal/.gitattributes keeps them)
      assert.ok(!bytes.includes(0x0d) && !(bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf), `${item}.${lang}.md`);
    }
  // every version there has been has a hash in each language, and every hash kept is of an item, a version and a language
  for (const item of CONSENT_ITEMS) for (let version = 1; version <= CURRENT[item]; version++) for (const lang of CONSENT_LANGS) assert.ok((HASHES[`${item}/${version}/${lang}`] ?? []).length > 0, `${item}/${version}/${lang}`);
  for (const [key, hashes] of Object.entries(HASHES)) {
    const [item, version, lang] = key.split("/");
    assert.ok(CONSENT_ITEMS.includes(item as ConsentItem) && Number(version) >= 1 && Number(version) <= CURRENT[item as ConsentItem] && CONSENT_LANGS.includes(lang as ConsentLang), key);
    assert.ok(hashes.length > 0 && hashes.every((hash) => /^[0-9a-f]{64}$/.test(hash)), key);
  }
  for (const item of CONSENT_ITEMS) assert.ok(REQUIRED[item] >= 1 && REQUIRED[item] <= CURRENT[item]);
});

test("what the documents say of themselves: drafts, English the authoritative text, and none of the claims PRIV-15 forbids", () => {
  for (const item of ["terms", "privacy", "disclaimers"] as const) {
    const [en, zh] = [text(item, "en"), text(item, "zh")];
    assert.match(en, /Draft for counsel's review, not reviewed by a lawyer\./);
    assert.match(en, /English is the authoritative text\./);
    assert.match(zh, /草稿，等律师审阅，还没有律师看过。/);
    assert.match(zh, /本中文译文仅供参考，以英文版为准。/);
    assert.match(en, /^# /);
    assert.match(zh, /^# /);
    for (const claim of [/\bcompliant\b/i, /\bcertified\b/i, /bank-level/i, /100% secure/i, /guaranteed accurate/i, /lawyer-approved/i, /zero.knowledge/i]) assert.doesNotMatch(en, claim, `${item}: ${claim}`);
    for (const claim of [/银行级/, /百分之百安全/, /零知识/, /保证准确/, /律师批准/, /合规认证/]) assert.doesNotMatch(zh, claim, `${item}: ${claim}`);
  }
  // the two that are one sentence each: who may import what (CON-6, joint accounts named), and who may use it (CON-5)
  assert.match(text("import", "en"), /joint account/);
  assert.match(text("import", "zh"), /联名账户/);
  assert.match(text("eligibility", "en"), /British Columbia.*19 or older/);
  assert.match(text("eligibility", "zh"), /不列颠哥伦比亚省.*19 岁/);
});

test("none of PRIV-15's claims in the app's own words either", () => {
  const words = readFileSync("web/app/i18n.ts", "utf8");
  for (const claim of [/\bcompliant\b/i, /\bcertified\b/i, /bank-level/i, /100% secure/i, /guaranteed accurate/i, /lawyer-approved/i, /zero.knowledge/i, /银行级/, /百分之百安全/, /零知识/, /保证准确/, /律师批准/]) assert.doesNotMatch(words, claim, String(claim));
});

test("the deployed server asks for agreement first: wrangler.jsonc says so", () => {
  const settings = readFileSync("wrangler.jsonc", "utf8");
  assert.match(settings, /^\s*"CONSENT": "required",$/m);
  assert.doesNotMatch(settings, /"CONSENT":\s*"off"/);
});

test("a vault is not made before everything is agreed to; then it is, and the record says what, which version, in which language", async () => {
  const s = server();
  const phone = await s.device();
  assert.deepEqual(await standing(phone), { at: "no-vault", consent: [...CONSENT_ITEMS], closing: null });
  const made = await draft("seven tidal marmots in a canoe");
  assert.ok(made.ok);
  assert.equal(await keep(phone, made.draft), "consent");
  assert.equal((await phone("vault"))?.json.vault, null);
  // two of the five, in English: the other three are still asked for
  const two = all("en").filter((one) => one.item === "terms" || one.item === "privacy");
  assert.deepEqual(await agree(phone, two, "en", "abc123def456"), { ok: true, needed: ["disclaimers", "import", "eligibility"] });
  assert.equal(await keep(phone, made.draft), "consent");
  // the rest, in Chinese
  assert.deepEqual(await agree(phone, all("zh").filter((one) => !two.some((was) => was.item === one.item)), "zh", "abc123def456"), { ok: true, needed: [] });
  assert.equal(await keep(phone, made.draft), "ok");
  const stands = await standing(phone);
  assert.ok(stands.at === "vault" && stands.consent.length === 0);
  // each line: the account, the item, the version, the hash of what was shown, the language, "agreed", the app's version
  assert.deepEqual(
    s.rows().map(({ item, lang, account, app, choice, version }) => [item, lang, account, app, choice, version]),
    [
      ["terms", "en", A, "abc123def456", "agreed", 2],
      ["privacy", "en", A, "abc123def456", "agreed", 3],
      ["disclaimers", "zh", A, "abc123def456", "agreed", 1],
      ["import", "zh", A, "abc123def456", "agreed", 1],
      ["eligibility", "zh", A, "abc123def456", "agreed", 1],
    ],
  );
  assert.equal(s.rows()[0]!.hash, await textHash(text("terms", "en")));
  // a line of the record for each time something new was agreed to (SEC-17)
  assert.equal(s.lines(), 2);
  const given = await consents(phone);
  assert.ok(given.ok);
  assert.deepEqual(
    given.given.map(({ item, version, lang }) => [item, version, lang]),
    [
      ["terms", 2, "en"],
      ["privacy", 3, "en"],
      ["disclaimers", 1, "zh"],
      ["import", 1, "zh"],
      ["eligibility", 1, "zh"],
    ],
  );
});

test("the same agreement again writes nothing; another language is a line of its own; the newest is what is shown", async () => {
  const s = server();
  const phone = await s.device();
  assert.ok((await agree(phone, all("en"), "en", "v1")).ok);
  assert.ok((await agree(phone, all("en"), "en", "v2")).ok);
  assert.equal(s.rows().length, 5);
  assert.equal(s.lines(), 1);
  assert.ok((await agree(phone, all("zh"), "zh", "v2")).ok);
  assert.equal(s.rows().length, 10);
  assert.equal(s.lines(), 2);
  const given = await consents(phone);
  assert.ok(given.ok && given.given.every((one) => one.lang === "zh"));
  // at most one line for each version of each item in each language, however often it is sent
  for (let i = 0; i < 20; i++) await agree(phone, all(i % 2 ? "en" : "zh"), i % 2 ? "en" : "zh", "v3");
  assert.equal(s.rows().length, 10);
});

test("only a text the app shows is taken, all of a request or none of it", async () => {
  const s = server();
  const phone = await s.device();
  const good = { item: "terms", version: 1, hash: HASHES["terms/1/en"]![0] };
  for (const body of [
    { items: [{ ...good, hash: "0".repeat(64) }], lang: "en", app: "v1" },
    { items: [{ ...good, hash: HASHES["terms/1/zh"]![0] }], lang: "en", app: "v1" },
    { items: [{ ...good, version: 2 }], lang: "en", app: "v1" },
    { items: [{ ...good, version: 0 }], lang: "en", app: "v1" },
    { items: [{ ...good, item: "cookies" }], lang: "en", app: "v1" },
    { items: [good, good], lang: "en", app: "v1" },
    { items: [good], lang: "fr", app: "v1" },
    { items: [good], lang: "en", app: "v 1" },
    { items: [good], lang: "en", app: "x".repeat(41) },
    { items: [good], lang: "en" },
    { items: [], lang: "en", app: "v1" },
    { items: [...CONSENT_ITEMS.map((item) => ({ item, version: 1, hash: HASHES[`${item}/1/en`]![0] })), good], lang: "en", app: "v1" },
    { items: [good, { item: "privacy", version: 1, hash: "nope" }], lang: "en", app: "v1" },
    { items: "terms", lang: "en", app: "v1" },
  ]) {
    const answer = await phone("consent", body);
    assert.deepEqual([answer?.status, answer?.json.why], [400, "bad-consent"], JSON.stringify(body));
  }
  assert.equal(s.rows().length, 0);
  assert.equal(s.lines(), 0);
  assert.deepEqual(await agree(phone, [{ item: "terms", version: 1, text: "Some other terms" }], "en", "v1"), { ok: false, why: "refused" });
  assert.ok(ACTIONS.includes("consent") && ACTIONS.includes("consents"));
});

test("erasing the vault leaves what was agreed to; a server set not to ask asks for nothing", async () => {
  const s = server();
  const phone = await s.device();
  assert.ok((await agree(phone, all("en"), "en", "v1")).ok);
  const made = await draft("seven tidal marmots in a canoe");
  assert.ok(made.ok && (await keep(phone, made.draft)) === "ok");
  assert.equal((await phone("vault/erase", { vault: made.draft.vault.id, confirm: "erase" }))?.status, 200);
  assert.deepEqual(await standing(phone), { at: "no-vault", consent: [], closing: null });
  assert.equal(s.rows().length, 5);
  // with CONSENT "off", nothing is asked and a vault is made at once; what is agreed to is still recorded
  const plain = server(configOf({ ORIGIN: "https://money.changle.test", GATE: "list", ALLOWED_ACCOUNTS: A, CONSENT: "off" })!);
  const laptop = await plain.device();
  assert.deepEqual(await standing(laptop), { at: "no-vault", consent: [], closing: null });
  const other = await draft("seven tidal marmots in a canoe");
  assert.ok(other.ok);
  assert.equal(await keep(laptop, other.draft), "ok");
  assert.ok((await agree(laptop, all("zh"), "zh", "v1")).ok);
  assert.equal(plain.rows().length, 5);
});
