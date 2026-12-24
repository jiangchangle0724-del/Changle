// 商家的话，两种语言 (T82; the rules are src/engine/words.ts): what each shop wrote, said in the other language and
// kept. A shop that saves something is due; its texts that have no translation yet are asked of Claude a few at a
// time (src/server/claude.ts), right after the save, and every ten minutes for what's left. An answer to a buyer
// carries the translations of the texts in it (`saying`), and the page shows them (src/client/words.ts). A shop's own
// wording is kept over any translation.
import type { ShopWord } from "../api";
import { announcementIn } from "../engine/announce";
import { bookingPlanIn } from "../engine/booking";
import { customPlanIn } from "../engine/custom";
import { lookOf } from "../engine/look";
import { mealOf } from "../engine/meal";
import { codesIn } from "../engine/table";
import { vancouverDay } from "../engine/time";
import { DETAIL_START, questionsOf, startOf, textsIn, toSay, wantedIn, type ShopText, type WordKind } from "../engine/words";
import { translateWords } from "./claude";
import { takeAiUse } from "./store";

type Row = Record<string, unknown>;
const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** A group buy closed longer ago than this isn't read any more; its texts aren't translated. */
const OLD_MS = 45 * 86_400_000;
/** The most of a shop's goods, and of what's said between it and its buyers, looked at. */
const GOODS_MOST = 600;
const TALK_MOST = 30;
/** Questions asked at once, and the most in one go: the rest a little later. */
const ASK_AT_ONCE = 3;
const ASK_MOST = 4;
/** How long a shop's words are left alone after a question about them failed. */
const REST_MS = 30 * 60_000;
const BUSY_MS = 60_000;

/** Everything a shop says to its buyers now: its page, its goods and group buys (no drafts), how they get to the buyer, its bookings, and the reviews and questions on it, the latest of them. */
async function textsOf(db: D1Database, shopId: string, now: number): Promise<{ name: string; kind: string; live: boolean; texts: ShopText[] } | null> {
  const shown = "f.shop_id = ?1 AND f.status != 'draft' AND (f.kind = 'store' OR f.closes_at > ?2)";
  const since = now - OLD_MS;
  const [shops, offers, items, points, rules, notes, reviews, questions, answers] = await db.batch<Row>([
    db.prepare("SELECT name, COALESCE(NULLIF(category, ''), kind) AS kind, status, tagline, about, contact, pay, permit, look, notice, away_say, booking, codes, custom FROM shops WHERE id = ?1").bind(shopId),
    db.prepare(`SELECT kind, title, note, arrived_note FROM offers f WHERE ${shown} ORDER BY created_at DESC LIMIT 60`).bind(shopId, since),
    db.prepare(`SELECT DISTINCT i.section, i.name, i.variant, i.pack, i.meal, i.detail, i.allergens FROM items i JOIN offers f ON f.id = i.offer_id WHERE ${shown} LIMIT ${GOODS_MOST}`).bind(shopId, since),
    db.prepare(`SELECT DISTINCT p.name, p.address, p.hours FROM pickup_points p JOIN offers f ON f.id = p.offer_id WHERE ${shown} LIMIT 100`).bind(shopId, since),
    db.prepare(`SELECT DISTINCT r.label, r.hours FROM delivery_rules r JOIN offers f ON f.id = r.offer_id WHERE ${shown} LIMIT 100`).bind(shopId, since),
    db.prepare("SELECT note FROM gifts WHERE shop_id = ?1 AND note != '' AND until > ?2 GROUP BY batch, note LIMIT 20").bind(shopId, now),
    db.prepare(`SELECT words, reply FROM reviews WHERE shop_id = ?1 AND hidden = 0 ORDER BY created_at DESC LIMIT ${TALK_MOST}`).bind(shopId),
    db.prepare(`SELECT q.words FROM questions q WHERE q.shop_id = ?1 AND q.hidden = 0 AND EXISTS (SELECT 1 FROM answers a WHERE a.question_id = q.id AND a.hidden = 0) ORDER BY q.created_at DESC LIMIT ${TALK_MOST}`).bind(shopId),
    db.prepare(`SELECT a.words FROM answers a JOIN questions q ON q.id = a.question_id WHERE q.shop_id = ?1 AND q.hidden = 0 AND a.hidden = 0 ORDER BY a.created_at DESC LIMIT ${TALK_MOST * 2}`).bind(shopId),
  ]);
  const shop = shops.results[0];
  if (!shop) return null;
  const texts: ShopText[] = [];
  const add = (kind: WordKind, value: unknown) => {
    const one = text(value);
    if (one.trim()) texts.push({ kind, text: one });
  };
  add("shop", shop.name);
  add("line", shop.tagline);
  add("about", shop.about);
  add("notice", announcementIn(shop.notice)?.text);
  add("notice", shop.away_say);
  add("open", lookOf(text(shop.look)).hours);
  add("contact", shop.contact);
  add("pay", shop.pay);
  add("permit", shop.permit);
  for (const row of offers.results) {
    if (row.kind !== "store") add("title", row.title);
    add("note", row.note);
    add("arrived", row.arrived_note);
  }
  for (const row of items.results) {
    add("section", row.section);
    add("good", row.name);
    add("option", row.variant);
    add("pack", row.pack);
    for (const line of mealOf(row.meal)) add("set", line.name);
    add("allergens", row.allergens);
    add("detail", row.detail);
  }
  for (const row of points.results) {
    add("place", row.name);
    add("address", row.address);
    add("when", row.hours);
  }
  for (const row of rules.results) {
    add("area", row.label);
    add("when", row.hours);
  }
  const plan = bookingPlanIn(shop.booking);
  if (plan?.on) {
    for (const kind of plan.kinds) {
      add("booking", kind.name);
      add("bookingnote", kind.note);
    }
    add("address", plan.address);
    add("bookingnote", plan.note);
  }
  // (桌码, T91: what its tables may ask for)
  const codes = codesIn(shop.codes);
  if (codes?.on) for (const one of codes.menu) add("good", one.name);
  const makes = customPlanIn(shop.custom);
  if (makes?.on) {
    for (const kind of makes.kinds) {
      add("custom", kind.name);
      add("customnote", kind.note);
      for (const ask of kind.asks) {
        add("customask", ask.name);
        for (const choice of ask.choices) add("customask", choice.name);
      }
    }
    add("address", makes.address);
    add("customnote", makes.note);
  }
  for (const row of notes.results) add("coupon", row.note);
  for (const row of reviews.results) {
    add("review", row.words);
    add("reply", row.reply);
  }
  for (const row of questions.results) add("question", row.words);
  for (const row of answers.results) add("answer", row.words);
  return { name: text(shop.name), kind: text(shop.kind), live: shop.status === "live", texts };
}

interface Said {
  kind: WordKind;
  src: string;
  /** "" where no translation can stand in its place */
  said: string;
}
/** With a long text, its start too: the shop's page asks for no more of a good's words. */
const withStart = (rows: readonly Said[]): Said[] => rows.flatMap((row) => (row.kind === "detail" && Array.from(row.src).length > DETAIL_START ? [row, { ...row, src: startOf(row.src), said: startOf(row.said, DETAIL_START * 2) }] : [row]));

const keep = (db: D1Database, shopId: string, rows: readonly Said[], own: 0 | 1, now: number) =>
  db
    .prepare(`INSERT INTO words (shop_id, src, said, kind, own, at)
      SELECT ?1, value->>'src', value->>'said', value->>'kind', ?3, ?4 FROM json_each(?2) WHERE true
      ON CONFLICT (shop_id, src) DO UPDATE SET said = excluded.said, kind = excluded.kind, own = excluded.own, at = excluded.at WHERE excluded.own = 1 OR words.own = 0`)
    .bind(shopId, JSON.stringify(withStart(rows)), own, now)
    .run();

/** The shop saved something: its words are due. */
export const wordsDue = (db: D1Database, shopId: string, now: number) =>
  db.prepare("INSERT INTO words_due (shop_id, at) VALUES (?, ?) ON CONFLICT (shop_id) DO UPDATE SET at = excluded.at, busy = min(busy, excluded.at + ?)").bind(shopId, now, BUSY_MS).run();

/** What a shop's words still need, asked of Claude and kept, a few questions of them; the rest stays due. */
export async function sayWords(env: Env, shopId: string, now: number, translate: typeof translateWords = translateWords): Promise<void> {
  const db = env.DB;
  const key = env.ANTHROPIC_API_KEY;
  if (!key) return;
  // (one at a time: a save right after another, or the ten minutes' round, leaves this one to it)
  const claimed = await db.prepare("UPDATE words_due SET busy = ?2 WHERE shop_id = ?1 AND busy <= ?3 RETURNING at").bind(shopId, now + BUSY_MS, now).first<{ at: number }>();
  if (!claimed) return;
  const free = (rest = 0) => db.prepare("UPDATE words_due SET busy = ?2 WHERE shop_id = ?1").bind(shopId, rest).run();
  const shop = await textsOf(db, shopId, now);
  // (a shop still asking to open, or paused: when it opens)
  if (!shop?.live) return void (await free());
  const { results } = await db.prepare("SELECT src, said, kind FROM words WHERE shop_id = ?").bind(shopId).all<{ src: string; said: string; kind: WordKind }>();
  const names = new Map(results.filter((row) => row.said).map((row) => [row.src, row.said]));
  const had = new Set(results.map((row) => row.src));
  const questions = questionsOf(toSay(shop.texts).filter((one) => !had.has(one.text)));
  if (!questions.length) {
    // (unless it saved again meanwhile)
    const done = await db.prepare("DELETE FROM words_due WHERE shop_id = ? AND at = ?").bind(shopId, claimed.at).run();
    if (!done.meta.changes) await free();
    return;
  }
  const day = vancouverDay(now);
  let failed = false;
  const ask = async ({ to, texts }: (typeof questions)[number]): Promise<void> => {
    // (counted with the rest of what's asked of Claude, on the shop's own words' account: src/server/store.ts)
    if (!(await takeAiUse(db, day, `words:${shopId}`))) return void (failed = true);
    const known = Object.fromEntries([...names].filter(([src]) => src.length <= 40 && (wantedIn({ kind: "good", text: src }) ?? to) === to && texts.some((one) => one.text !== src && one.text.includes(src))).slice(0, 40));
    let said: (string | null)[];
    try {
      said = await translate(key, { name: shop.name, kind: shop.kind }, to, texts, known);
    } catch (e) {
      if (!(e instanceof Error) || !/invalid|JSON/i.test(e.message)) {
        failed = true;
        return;
      }
      // (an answer that doesn't line up: asked again in two halves, and one text that can't be answered for is left as it is)
      if (texts.length === 1) said = [null];
      else {
        const half = Math.ceil(texts.length / 2);
        await ask({ to, texts: texts.slice(0, half) });
        await ask({ to, texts: texts.slice(half) });
        return;
      }
    }
    const rows = texts.map((one, at): Said => ({ kind: one.kind, src: one.text, said: said[at] ?? "" }));
    for (const row of rows) if (row.said) names.set(row.src, row.said);
    await keep(db, shopId, rows, 0, now);
  };
  // the names first, so what's written about them calls them the same
  const [first, ...rest] = questions;
  await ask(first);
  const more = rest.slice(0, ASK_MOST - 1);
  for (let at = 0; at < more.length && !failed; at += ASK_AT_ONCE) await Promise.all(more.slice(at, at + ASK_AT_ONCE).map(ask));
  if (failed) return void (await free(now + REST_MS));
  if (rest.length > more.length) return void (await free());
  const done = await db.prepare("DELETE FROM words_due WHERE shop_id = ? AND at = ?").bind(shopId, claimed.at).run();
  if (!done.meta.changes) await free();
}

/** Every ten minutes: a few of the shops with words due, the ones that waited longest first. */
export async function sayDue(env: Env, now: number, most = 3): Promise<void> {
  if (!env.ANTHROPIC_API_KEY) return;
  const { results } = await env.DB.prepare("SELECT d.shop_id FROM words_due d JOIN shops s ON s.id = d.shop_id AND s.status = 'live' WHERE d.busy <= ? ORDER BY d.at LIMIT ?").bind(now, most).all<{ shop_id: string }>();
  for (const { shop_id } of results) await sayWords(env, shop_id, now);
}

// ---------- on an answer ----------

/** The addresses of the shops an answer is about. */
function slugsIn(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const one of value) slugsIn(one, found);
  else if (value && typeof value === "object")
    for (const [key, one] of Object.entries(value)) {
      if (key === "slug" && typeof one === "string") found.add(one);
      else if (one && typeof one === "object") slugsIn(one, found);
    }
  return found;
}

/** The translations of an answer's texts, by text; null: none of them has one. */
export async function wordsOn(db: D1Database, answer: unknown): Promise<Record<string, string> | null> {
  const texts = textsIn(answer);
  if (!texts.length) return null;
  const { results } = await db
    .prepare("SELECT w.src, w.said, w.own, s.slug FROM words w JOIN shops s ON s.id = w.shop_id WHERE w.src IN (SELECT value FROM json_each(?)) AND w.said != ''")
    .bind(JSON.stringify(texts))
    .all<{ src: string; said: string; own: number; slug: string }>();
  if (!results.length) return null;
  // (two shops may say the same thing: the one this is about has its say, and between two of them, or where it isn't said
  // whose it is, the plain translation)
  const slugs = slugsIn(answer);
  const best = new Map<string, { said: string; rank: number }>();
  for (const { src, said, own, slug } of results) {
    const rank = (slugs.has(slug) ? 2 : 0) + (slugs.size === 1 ? own : 1 - own);
    if (slugs.size && !slugs.has(slug) && own) continue;
    const had = best.get(src);
    if (said !== src && (!had || rank > had.rank)) best.set(src, { said, rank });
  }
  return best.size ? Object.fromEntries([...best].map(([src, { said }]) => [src, said])) : null;
}

/** What a shop's goods are called in the other language, for its own search (T127): their names, options and parts of the list (a set's line or a pack, where that's what a name was first). */
export async function goodWords(db: D1Database, shopId: string): Promise<Map<string, string>> {
  const { results } = await db.prepare("SELECT src, said FROM words WHERE shop_id = ? AND kind IN ('good', 'option', 'section', 'set', 'pack') AND said != ''").bind(shopId).all<{ src: string; said: string }>();
  return new Map(results.map(({ src, said }) => [src, said]));
}

// ---------- the shop's own list of them ----------

/** What a shop wrote and what's shown in its place, for the shop to read through. */
export async function shopWords(db: D1Database, shopId: string, now: number): Promise<ShopWord[]> {
  const [shop, { results }] = await Promise.all([textsOf(db, shopId, now), db.prepare("SELECT src, said, own FROM words WHERE shop_id = ?").bind(shopId).all<{ src: string; said: string; own: number }>()]);
  if (!shop) return [];
  const had = new Map(results.map((row) => [row.src, row]));
  // (what buyers wrote isn't the shop's to put into other words)
  return toSay(shop.texts.filter((one) => one.kind !== "review" && one.kind !== "question")).map(({ kind, text: src }) => {
    const row = had.get(src);
    return { kind, text: src, said: row?.said ?? "", own: row?.own === 1, waits: !row };
  });
}

/** The shop's own wording for one of its texts, or ("") back to a translation. False: it has no such text. */
export async function keepOwnWord(db: D1Database, shopId: string, src: string, said: string, now: number): Promise<boolean> {
  const shop = await textsOf(db, shopId, now);
  const one = shop && toSay(shop.texts).find((each) => each.text === src);
  if (!one) return false;
  if (said) await keep(db, shopId, [{ kind: one.kind, src, said }], 1, now);
  else {
    await db.prepare("DELETE FROM words WHERE shop_id = ?1 AND src IN (?2, ?3)").bind(shopId, src, startOf(src)).run();
    await wordsDue(db, shopId, now);
  }
  return true;
}
