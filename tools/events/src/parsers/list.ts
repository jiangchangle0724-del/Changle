// A site's own list of events, read by a recipe: what each event's piece of the page starts with, and
// where in it are its name, its page, when and where. One recipe is a few lines (src/lists.ts), so a
// stage, a gallery or a city that has no feed can be read all the same. Facts only, in the site's own
// words; the hour comes from them too (src/parsers/when.ts). A page in which nothing is found any more
// is an error, not an empty day: a site that was rebuilt shows on the status page, and its events of
// yesterday stay up.
import { fromVan, vanIso, vanParts } from "../time";
import { calm } from "../title";
import type { Category, NormalizedEvent, Place } from "../types";
import { plainText } from "./ical";
import { decodeEntities } from "./jsonld";
import { readWhen } from "./when";

export interface Recipe {
  /** What each event's piece of the page starts with, as the page has it (a string: looking for a pattern through a whole page costs a step's CPU). */
  each: string;
  /** Only what comes after this piece of the page (a list under a menu or a carousel). */
  after?: string;
  /** Only what comes before this. */
  before?: string;
  /** Its own page's address (group 1). */
  link: RegExp;
  /** Its address out of what `link` finds, when that isn't one ("event1142" → "#event1142"). */
  page?: (found: string) => string;
  /** Its name (group 1). */
  title: RegExp;
  /** The words that say when: group 1 of every match, joined; or, of several, of each one's first. */
  when: RegExp | RegExp[];
  /** Where (group 1): a room of `home`, or a place in its city. */
  where?: RegExp;
  /** A sentence about it (group 1). */
  about?: RegExp;
  image?: RegExp;
  /** What it costs (group 1): "Tickets $26 Advance - $31 at the Door", "Free". */
  price?: RegExp;
  /** The site's own label for it (group 1): "Art Exhibition". */
  label?: RegExp;
  /** What isn't an event to go to, by its name or its place: holiday hours, a closed day, a show "On Tour". */
  not?: RegExp;
  /** The page says it has nothing on: no error then. */
  nothing?: RegExp;
}

export interface ListAt {
  source: string;
  /** The page read: addresses in it are worked out from it. */
  url: string;
  /** The day the run is for: "2026-12-23". */
  today: string;
  /** Where its events are: one building (`where` names its rooms), or a city (`where` names a place in it). */
  home: Place;
  /** `where` names places of its own, not rooms of `home`. */
  places?: boolean;
  /** A place the site only names, with its address (a branch, a second stage); null for the rest. */
  placeOf?: (where: string) => Place | null | undefined;
  /** Its events' kind, when it only has one, or as its label says. */
  category?: Category | ((label: string | null, title: string, start: string) => Category | null);
  organizer?: string;
}

const text = (html: string | undefined) => (html ? decodeEntities(plainText(html, 400) ?? "").replace(/\s+/g, " ").trim() : "");
const first = (re: RegExp, piece: string) => re.exec(piece)?.[1];

function address(href: string | undefined, base: string): string | null {
  if (!href) return null;
  try {
    const url = new URL(decodeEntities(href.trim()), base);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** How much of the page is one event's at most (the last one's piece runs on to the page's foot). */
const PIECE = 20_000;

/** "2027-01-16T19:30" as the contract's time, "2027-01-16" as it is. */
const contractTime = (t: string) => (t.length > 10 ? vanIso(fromVan(t)) : t);

/** Every event of a page the recipe can read, with a name, a page of its own and a day. */
export function readList(html: string, r: Recipe, at: ListAt): NormalizedEvent[] {
  let list = html;
  if (r.after) list = list.slice(Math.max(0, list.indexOf(r.after)));
  if (r.before) list = list.slice(0, list.includes(r.before) ? list.indexOf(r.before) : undefined);
  const pieces = list.split(r.each).slice(1);
  if (!pieces.length && !r.nothing?.test(list)) throw new Error("no event found on the page: has the site changed?");
  const { when: at1 } = r;
  const every = Array.isArray(at1) ? null : new RegExp(at1.source, at1.flags.includes("g") ? at1.flags : `${at1.flags}g`);
  const wordsOf = (piece: string) => (every ? [...piece.matchAll(every)].map((m) => m[1]) : (at1 as RegExp[]).map((re) => first(re, piece))).map(text).join(" ");
  const out: NormalizedEvent[] = [];
  const seen = new Set<string>();
  let named = 0;
  for (const whole of pieces) {
    const piece = whole.length > PIECE ? whole.slice(0, PIECE) : whole;
    const title = calm(text(first(r.title, piece)).replace(/[\s:–—-]+$/, ""));
    const found = first(r.link, piece);
    const url = address(found && r.page ? r.page(found) : found, at.url);
    if (!title || !url) continue;
    named++;
    const where = r.where ? calm(text(first(r.where, piece))) : "";
    if (r.not?.test(title) || r.not?.test(where)) continue;
    const words = wordsOf(piece);
    const when = readWhen(words, at.today);
    if (!when) continue;
    // on over several days, it's one event; a day of a series is one of several at the same address
    const { pathname, search, hash } = new URL(url);
    const page = pathname + search + hash;
    const id = when.allDay && when.end ? page : `${page}@${when.start}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const label = r.label ? text(first(r.label, piece)) || null : null;
    const place = at.placeOf?.(where) ?? (!where || where === at.home.name ? at.home : at.places ? { name: where, city: at.home.city ?? null } : { ...at.home, name: `${at.home.name} · ${where}` });
    const about = r.about ? text(first(r.about, piece)) : "";
    const picture = r.image ? address(first(r.image, piece), at.url) : null;
    const price = r.price ? priceOf(text(first(r.price, piece))) : { isFree: null };
    out.push({
      source: at.source,
      sourceEventId: decodeURIComponentSafe(id),
      url,
      title,
      description: about && about !== title ? about : null,
      start: contractTime(when.start),
      end: when.end ? contractTime(when.end) : null,
      allDay: when.allDay,
      // (its words, not a class or a hidden button's name)
      status: /\bcancell?ed\b/i.test(`${title} ${words}`) ? "cancelled" : />[^<>]*\bsold out\b/i.test(piece) ? "soldout" : "scheduled",
      place,
      online: false,
      ...price,
      ...(price.isFree === null && /\bfree\b/i.test(title) ? { isFree: true } : {}),
      category: typeof at.category === "function" ? at.category(label, title, when.start) : (at.category ?? null),
      sourceCategories: label ? [label] : [],
      imageUrl: picture,
      organizer: at.organizer ?? null,
    });
  }
  if (!named && pieces.length > 2) throw new Error(`none of the ${pieces.length} events on the page has a name the reader finds`);
  // names and no day in any of them: the dates have moved or are written another way
  if (named > 2 && !out.length && pieces.length > 2 && !pieces.some((p) => r.not?.test(text(first(r.title, p))))) throw new Error(`none of the ${named} events on the page has a day the reader knows`);
  return out;
}

/** "Tickets $26 Advance - $31 at the Door" → 26 to 31; "Free" → free; "By Donation" → not known. */
export function priceOf(words: string): Pick<NormalizedEvent, "isFree" | "priceMin" | "priceMax"> {
  const sums = [...words.matchAll(/\$\s?(\d+(?:,\d{3})*(?:\.\d\d)?)/g)].map((m) => Number(m[1].replace(/,/g, "")));
  if (sums.length) return { isFree: Math.max(...sums) === 0, priceMin: Math.min(...sums), priceMax: Math.max(...sums) };
  return /\bfree\b/i.test(words) ? { isFree: true, priceMin: 0, priceMax: 0 } : { isFree: null };
}

function decodeURIComponentSafe(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** The day a window opens, as the readers want it. */
export const dayOf = (ms: number) => vanParts(ms).date;
