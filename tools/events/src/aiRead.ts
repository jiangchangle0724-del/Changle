// Events written for people, not for programs: a WordPress site's posts that have no dates in their
// fields, only in their words. Vancouver's North Shore Tourism is the first (1 December 2026): its
// events are EventON's, and EventON keeps the dates where the public API doesn't show them. The AI
// reads each post's words for when and where, as it reads a submission's (src/submit.ts), and what
// it reads goes on the list with no one checking it first (Steve, 1 December 2026: "不用我同意，你直接
// 放进去就行"). So a day is kept only when the words name it (its month and its day), a time only when
// they give it, a place, an address or "free" only when they say it. Each post is read once, then
// again only when it changes (ai_reads, migration 0012); one with no date in its words isn't asked.

import { ask, type RunModel } from "./ai";
import { decodeEntities } from "./parsers/jsonld";
import { fromVan, vanIso, vanParts } from "./time";
import { doorOf } from "./towns";
import type { NormalizedEvent, Place } from "./types";
import type { Parsed, Window } from "./sources";

/** What reading needs from the Worker: the database (what's been read) and the AI. */
export interface ReadEnv {
  DB: D1Database;
  AI?: { run: (model: never, input: never) => Promise<unknown> };
}

/** The instructions' version: a post read with older ones is read again. */
export const READ_VERSION = "r2";
/** Posts one AI request reads: small enough that one bad answer costs little. */
export const READ_BATCH = 6;
/** Posts a step reads at most (READ_BATCH a request, side by side); the rest, the next part. */
export const READ_PER_STEP = 18;
/** How much of a post's words the AI sees. */
const WORDS = 1600;
const DAY = 86_400_000;

/** A post as a WordPress site's REST API gives it, with the fields asked for (`_fields`). */
interface WpPost {
  id?: unknown;
  link?: unknown;
  modified_gmt?: unknown;
  title?: { rendered?: unknown } | null;
  content?: { rendered?: unknown } | null;
  yoast_head_json?: { og_image?: { url?: unknown }[] } | null;
}

/** A post, in plain words. */
export interface Post {
  id: string;
  url: string;
  modified: string;
  title: string;
  words: string;
  image: string | null;
}

/** When and where a post says its event is: Vancouver times, "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM". */
export interface Reading {
  /** (With `until`: the end's, until grounded() puts the day it's read.) */
  start: string;
  /** Its words name only the last day ("On now until January 10"): on from the day it's read. */
  until?: boolean;
  end: string | null;
  place: string | null;
  address: string | null;
  city: string | null;
  free: boolean | null;
  priceMin: number | null;
}

/** HTML into words: styles, scripts and comments out (Vancouver Opera's posts start with their CSS), tags out, character references decoded, whitespace tidied. */
export function wordsOf(html: string): string {
  const bare = html.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  return decodeEntities(bare.replace(/<(br\s*\/?|\/(p|li|div|h\d|tr))>/gi, "\n").replace(/<[^<>]*>/g, " "))
    .replace(/[^\S\n]+/g, " ")
    .replace(/\s*\n[\s\n]*/g, "\n")
    .trim();
}

/** A WordPress REST answer (a list of posts) as posts; anything else is an error. */
export function postsOf(raw: string): Post[] {
  const list = JSON.parse(raw) as unknown;
  if (!Array.isArray(list)) throw new Error("not a list of WordPress posts");
  const posts: Post[] = [];
  for (const p of list as WpPost[]) {
    const id = typeof p?.id === "number" || typeof p?.id === "string" ? String(p.id) : null;
    const url = typeof p?.link === "string" && /^https?:\/\//.test(p.link) ? p.link : null;
    const title = typeof p?.title?.rendered === "string" ? wordsOf(p.title.rendered).replace(/\s+/g, " ") : "";
    if (!id || !url || !title) continue;
    const image = p.yoast_head_json?.og_image?.[0]?.url;
    posts.push({
      id,
      url,
      modified: typeof p.modified_gmt === "string" ? p.modified_gmt : "",
      title,
      // (only the start matters: the AI sees WORDS of it, and a step's CPU is counted)
      words: typeof p.content?.rendered === "string" ? wordsOf(p.content.rendered.slice(0, 12_000)) : "",
      image: typeof image === "string" && /^https:\/\//.test(image) ? image : null,
    });
  }
  return posts;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH = "(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)\\.?";
/** A day of the month, not the hour of a time ("11:00") or part of a longer number. */
const D = "\\d{1,2}(?!\\d)(?:st|nd|rd|th)?(?![:.]\\d)";
const DAYS = `${D}(?:\\s*(?:,|and|&|–|—|-|to|or)\\s*${D})*`;
const MONTH_DAYS = new RegExp(`\\b${MONTH}\\s+(${DAYS})`, "g");
const DAYS_MONTH = new RegExp(`\\b(${DAYS})\\s+(?:of\\s+)?${MONTH}(?![a-z])`, "g");
const monthNo = (name: string) => {
  const k = name.replace(".", "");
  return MONTHS.findIndex((n) => n === k || n.slice(0, 3) === k || (k === "sept" && n === "september")) + 1;
};

/**
 * Every month and day the words name, as "12-5": "Dec 5", "December 21, 22 and 23", "Nov 27 –
 * Dec 24", "5th of December", "2026-12-05", "12/05/2026". An hour after a date ("December 24 –
 * 11:00") is not a day.
 */
export function datesIn(words: string): Set<string> {
  const found = new Set<string>();
  const t = words.toLowerCase();
  const add = (month: number, days: string) => {
    if (month < 1) return;
    for (const d of days.matchAll(/\d{1,2}/g)) if (+d[0] >= 1 && +d[0] <= 31) found.add(`${month}-${+d[0]}`);
  };
  for (const m of t.matchAll(MONTH_DAYS)) add(monthNo(m[1]), m[2]);
  for (const m of t.matchAll(DAYS_MONTH)) add(monthNo(m[2]), m[1]);
  for (const m of t.matchAll(/\b20\d\d-(\d{1,2})-(\d{1,2})\b/g)) found.add(`${+m[1]}-${+m[2]}`);
  for (const m of t.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(?:20)?\d\d\b/g)) found.add(`${+m[1]}-${+m[2]}`);
  return found;
}

/**
 * Whether the words give this time of day: "11:00", "21:00", "11am", "5 p.m.", "noon", or "6:30"
 * and "3" in "6:30 – 8:15pm" and "3 – 4:45pm" (am or pm said once, at the end of the range).
 */
export function timeIn(words: string, hh: number, mm: number): boolean {
  const t = words.toLowerCase();
  const h12 = hh % 12 || 12;
  const m2 = String(mm).padStart(2, "0");
  const ap = hh < 12 ? "a" : "p";
  if (new RegExp(`(?<![\\d:])0?${hh}:${m2}(?!\\d)`).test(t) || new RegExp(`(?<![\\d:])${h12}:${m2}(?!\\d)`).test(t)) return true;
  if (mm !== 0) return false;
  if (hh === 12 && /\bnoon\b/.test(t)) return true;
  return new RegExp(`(?<![\\d:])${h12}\\s*(?:${ap}\\.?\\s?m\\b|(?:–|—|-|to)\\s*\\d{1,2}(?::\\d\\d)?\\s*${ap}\\.?\\s?m\\b)`).test(t);
}

/**
 * A reading as far as the words say it (`now`: the run's day); null when they don't name its first
 * day, or it isn't within a year of `now`. A time the words don't give leaves the day; an end they
 * don't name is dropped; a place, an address, a city or "free" they don't say is left out (the AI is
 * told not to use what it knows itself, and may).
 */
export function grounded(r: Reading, words: string, now: number): Reading | null {
  if (r.until) return groundedUntil(r, words, now);
  r = yearFixed(r, words, now);
  const dates = datesIn(words);
  const dayOf = (s: string) => `${+s.slice(5, 7)}-${+s.slice(8, 10)}`;
  if (!dates.has(dayOf(r.start))) return null;
  const startMs = fromVan(r.start);
  if (!(startMs > now - 60 * DAY && startMs < now + 400 * DAY)) return null;
  const timeSaid = (s: string) => timeIn(words, +s.slice(11, 13), +s.slice(14, 16));
  let start = r.start.length > 10 && !timeSaid(r.start) ? r.start.slice(0, 10) : r.start;
  let end = r.end;
  if (end) {
    const sameDay = end.slice(0, 10) === start.slice(0, 10);
    if (!sameDay && !dates.has(dayOf(end))) end = null;
    else if (end.length > 10 && !timeSaid(end)) end = sameDay ? null : end.slice(0, 10);
  }
  if (end) {
    // a day with no time at one end: the whole of each day (an end of a day only would be its midnight)
    if (start.length === 10 && end.length > 10) end = end.slice(0, 10);
    if (start.length > 10 && end.length === 10) start = start.slice(0, 10);
    const span = fromVan(end) - fromVan(start);
    if (!(span >= 0 && span <= 120 * DAY) || end === start) end = null;
  }
  return { start, end, ...whereSaid(r, words) };
}

/** A reading's place, address, city, "free" and price, as far as the words say them. */
function whereSaid(r: Reading, words: string): Pick<Reading, "place" | "address" | "city" | "free" | "priceMin"> {
  const lower = words.toLowerCase();
  const said = (s: string | null) => (s && lower.includes(s.toLowerCase()) ? s : null);
  return {
    place: said(r.place),
    address: r.address && lower.includes(r.address.toLowerCase().slice(0, 14)) ? r.address : null,
    city: said(r.city),
    free: r.free === true ? (/\bfree\b/i.test(words) ? true : null) : r.free,
    priceMin: r.priceMin !== null && new RegExp(`\\$\\s?${Math.floor(r.priceMin)}(?!\\d)`).test(words) ? r.priceMin : null,
  };
}

/** Words that say something runs to a day: "On now until January 10, 2027", "through March 1". */
const UNTIL = /\b(until|till|through|thru)\b/i;

/**
 * A reading whose words name only its last day ("On now until January 10, 2027", Canyon Lights):
 * on from the day it's read (`now`) to that day, which the words must name after "until" or
 * "through", at most 400 days ahead. Its end is a day, with no time.
 */
function groundedUntil(r: Reading, words: string, now: number): Reading | null {
  const end = r.end?.slice(0, 10);
  if (!end || !UNTIL.test(words) || !datesIn(words).has(`${+end.slice(5, 7)}-${+end.slice(8, 10)}`)) return null;
  const today = vanParts(now).date;
  const span = fromVan(end) - fromVan(today);
  if (!(span > 0 && span <= 400 * DAY)) return null;
  return { start: today, end, ...whereSaid(r, words) };
}

/**
 * A day the words give without its year, put in the year ahead ("November 27", read on 1 December
 * for a market that opened four days before): a year earlier, when the words don't name the year
 * and a year earlier is at most 60 days back. The end goes back with it, unless the words name its year.
 */
function yearFixed(r: Reading, words: string, now: number): Reading {
  if (fromVan(r.start) - now <= 180 * DAY || words.includes(r.start.slice(0, 4))) return r;
  const back = (s: string) => `${+s.slice(0, 4) - 1}${s.slice(4)}`;
  const start = back(r.start);
  if (!(fromVan(start) >= now - 60 * DAY)) return r;
  return { ...r, start, end: r.end && !words.includes(r.end.slice(0, 4)) ? back(r.end) : r.end };
}

const WHEN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
const when = (v: unknown) => {
  const s = typeof v === "string" ? v.trim().replace(" ", "T").slice(0, 16) : "";
  return WHEN.test(s) && Number.isFinite(fromVan(s)) ? s : null;
};
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const price = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 10_000 ? v : null);

/** The AI's answer: each post's reading by id (null: it found no date). An answer with no list is an error. */
export function readingsOf(answer: string): Map<string, Reading | null> {
  const found = /\[[\s\S]*\]/.exec(answer.replace(/<think>[\s\S]*?(<\/think>|$)/g, ""));
  if (!found) throw new Error(`no list in the AI's answer: ${answer.slice(0, 120)}`);
  const list = JSON.parse(found[0]) as unknown;
  if (!Array.isArray(list)) throw new Error("the AI's answer is not a list");
  const out = new Map<string, Reading | null>();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const id = typeof r.id === "string" || typeof r.id === "number" ? String(r.id) : null;
    if (!id) continue;
    const start = when(r.start);
    const end = when(r.end);
    const where = { place: text(r.place, 200), address: text(r.address, 200), city: text(r.city, 80), free: typeof r.free === "boolean" ? r.free : null, priceMin: price(r.price_min) };
    // (only an end: "On now until January 10")
    out.set(id, start ? { start, end, ...where } : end ? { start: end, end, until: true, ...where } : null);
  }
  return out;
}

export const READ_PROMPT = (today: string) =>
  `你是温哥华活动网站「玩什么」的编辑。下面是一个旅游网站上的几篇活动介绍（多是英文），每篇有编号 id、标题 title 和正文 words。只根据每篇自己的文字，找出活动什么时候、在哪里，输出一个 JSON 数组，每篇一项，不要输出别的：
[{"id": "编号", "start": 开始, "end": 结束, "place": 场地名, "address": 街道地址, "city": 城市（英文，如 North Vancouver、West Vancouver）, "free": 是否免费（true/false）, "price_min": 最低票价（加元数字）}]
今天是 ${today}（温哥华）。时间写成 YYYY-MM-DDTHH:MM（24 小时制，温哥华时间）；只知道日期就写 YYYY-MM-DD；文字没写年份的，用活动还没结束的那一年（正在进行的市集、展览，开始那天可能已经过了）。连着好几天、天天开的（市集、灯展），start 是第一天开门的时间，end 是最后一天关门的时间；分开的几场，start 是第一场开始，end 是最后一场结束。只写了到哪天为止、没写从哪天开始的（On now until January 10），start 填 null，end 填那一天。文字里没有日期的，start 和 end 填 null。别的没有的也一律填 null：不要猜，不要编，不要用你自己知道的地址。`;

async function askAbout(ai: NonNullable<ReadEnv["AI"]>, posts: Post[], today: string): Promise<Map<string, Reading | null>> {
  const run: RunModel = (model, input) => ai.run(model as never, input as never);
  const { text: answer } = await ask(run, {
    messages: [
      { role: "system", content: READ_PROMPT(today) },
      { role: "user", content: JSON.stringify(posts.map((p) => ({ id: p.id, title: p.title, words: p.words.slice(0, WORDS) }))) },
    ],
    max_tokens: 120 + 140 * posts.length,
    temperature: 0.1,
  });
  return readingsOf(answer);
}

/**
 * Words after a colon that say something, not where: "Zoo Lights 2026: The Magic Returns to Greater Vancouver Zoo!"
 * (24 December 2026), "NWSS Dance: “Descendance” & “Into the Runway”" (the names of the two shows; 31 December).
 */
const A_SENTENCE = /[!?]$|["“”«»]|\b(returns?|comes?|coming|is|are|your|our|with)\b/i;

/** "Shipyards Christmas Market: The Shipyards": the event's name, and the place named after the last colon. */
export function splitTitle(title: string): { name: string; place: string | null } {
  const m = /^(.{3,}?)\s*:\s+([^:]{3,60})$/.exec(title.trim());
  return m && !A_SENTENCE.test(m[2]) ? { name: m[1].trim(), place: m[2].trim() } : { name: title.trim(), place: null };
}

/** A room of the building the posts are of, not a place of its own: Gateway Theatre's "Mainstage" and "Studio B". */
const ROOM = /^(the )?((main|upper|lower|east|west|north|south) ?)?(stage|studios?|theatre|lobby|hall|ballroom|building|level|floor|gallery|auditorium|room|lounge|foyer)( [a-z\d]{1,3})?$/i;

/** "999 Canada Place", "999 Canada Pl" → "canada": the street without its number. */
const street = (address: string | null) => doorOf(address)?.replace(/^\d+ /, "") ?? null;

/** It names a room of `home`: with no address of its own, or one on the same street (the Convention Centre's East Building). */
const roomOf = (home: Place, said: string, address: string | null) =>
  ROOM.test(said) && (!address || (street(address) !== null && street(address) === street(home.address ?? null)));

/**
 * The event a post makes: its page, its name, its picture, and when and where its words say. `home`:
 * a single place's posts (an attraction's), where an event is that names no place of its own.
 */
export function eventOf(source: string, p: Post, r: Reading, city: string, home?: Place): NormalizedEvent {
  const { name, place } = splitTitle(p.title);
  const said = place ?? r.place;
  const allDay = r.start.length === 10;
  const startMs = fromVan(r.start);
  const endMs = r.end ? fromVan(r.end) : NaN;
  return {
    source,
    sourceEventId: p.id,
    url: p.url,
    title: name,
    description: p.words.slice(0, 600) || null,
    start: allDay ? r.start : vanIso(startMs),
    end: r.end && endMs > startMs ? (r.end.length === 10 ? r.end : vanIso(endMs)) : null,
    allDay,
    timeTBD: false,
    status: "scheduled",
    place:
      home && (!said || roomOf(home, said, r.address))
        ? { ...home, name: said ? `${home.name} · ${said}` : home.name, address: r.address ?? home.address }
        : { name: said ?? r.address ?? city, address: r.address, city: r.city ?? city },
    online: false,
    priceMin: r.free ? 0 : r.priceMin,
    priceMax: r.free ? 0 : null,
    isFree: r.free,
    category: null,
    sourceCategories: [],
    tags: r.free ? ["free"] : [],
    lang: "en",
    imageUrl: p.image,
    organizer: null,
  };
}

/** How a step of a source read by the AI went: its events, and the posts it read, set aside and failed. */
export interface ReadResult extends Parsed {
  read: number;
  setAside: number;
  failed: number;
}

/**
 * A WordPress site's posts as events (`city`: where an event that names none is). What was read
 * before comes from ai_reads; posts new or changed since are read now, READ_PER_STEP at most, the
 * rest by the next part (`more`). A post with no date in its words is set aside without asking, and
 * so is one whose date the words don't say. A request the AI doesn't answer leaves its posts for the
 * next time; when none is answered, the step fails, and publish keeps the source's events from before.
 */
export async function readPosts(env: ReadEnv | undefined, source: string, raw: string, w: Window, city: string, now = Date.now(), home?: Place): Promise<ReadResult> {
  if (!env?.DB) throw new Error("reading needs the database");
  const posts = postsOf(raw);
  const { results } = await env.DB.prepare("SELECT item_id, modified, version, reading FROM ai_reads WHERE source = ?1")
    .bind(source)
    .all<{ item_id: string; modified: string; version: string; reading: string | null }>();
  const known = new Map(results.map((r) => [r.item_id, r]));
  const readings = new Map<string, Reading>();
  const toRead: Post[] = [];
  const noDate: Post[] = [];
  for (const p of posts) {
    const k = known.get(p.id);
    if (k && k.modified === p.modified && k.version === READ_VERSION) {
      if (k.reading) readings.set(p.id, JSON.parse(k.reading) as Reading);
    } else if (datesIn(`${p.title}\n${p.words}`).size) toRead.push(p);
    else noDate.push(p);
  }
  const now_ = new Date(now).toISOString();
  const writes: D1PreparedStatement[] = [];
  const keep = (p: Post, r: Reading | null, why: string | null) =>
    writes.push(
      env.DB.prepare(
        `INSERT INTO ai_reads (source, item_id, modified, version, read_at, reading, why) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
           ON CONFLICT(source, item_id) DO UPDATE SET modified = excluded.modified, version = excluded.version,
             read_at = excluded.read_at, reading = excluded.reading, why = excluded.why`,
      ).bind(source, p.id, p.modified, READ_VERSION, now_, r ? JSON.stringify(r) : null, why),
    );
  for (const p of noDate) keep(p, null, "no date in the words");
  const asking = toRead.slice(0, READ_PER_STEP);
  const batches: Post[][] = [];
  for (let i = 0; i < asking.length; i += READ_BATCH) batches.push(asking.slice(i, i + READ_BATCH));
  if (batches.length && !env.AI) throw new Error("reading needs the AI");
  const today = vanParts(w.fromMs).date;
  const answers = await Promise.allSettled(batches.map((b) => askAbout(env.AI!, b, today)));
  let read = 0;
  let setAside = noDate.length;
  let failed = 0;
  answers.forEach((a, i) => {
    for (const p of batches[i]) {
      const r = a.status === "fulfilled" ? a.value.get(p.id) : undefined;
      // not answered for: asked again next time
      if (r === undefined) {
        failed++;
        continue;
      }
      const kept = r ? grounded(r, `${p.title}\n${p.words}`, w.fromMs) : null;
      keep(p, kept, kept ? null : r ? "a date the words don't say" : "no date the AI could find");
      read++;
      if (kept) readings.set(p.id, kept);
      else setAside++;
    }
  });
  if (writes.length) await env.DB.batch(writes);
  if (batches.length && answers.every((a) => a.status === "rejected")) {
    const why = (answers[0] as PromiseRejectedResult).reason;
    throw new Error(`the AI didn't answer: ${(why instanceof Error ? why.message : String(why)).slice(0, 160)}`);
  }
  // one event posted twice (New Westminster's "NWFM's Holiday Market" and "…-2"): the latest post
  const seen = new Set<string>();
  const events = posts.flatMap((p) => {
    const r = readings.get(p.id);
    const e = r ? eventOf(source, p, r, city, home) : null;
    const key = e ? `${e.title.toLowerCase()}|${e.start}` : "";
    if (!e || seen.has(key)) return [];
    seen.add(key);
    return [e];
  });
  return { events, more: toRead.length > asking.length, read, setAside, failed };
}
