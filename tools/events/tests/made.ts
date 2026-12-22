// Hand-made events for the pages' tests, and what's read back from a page.
import type { PublicEvent } from "../src/types";

const base: PublicEvent = {
  id: "x",
  title: "",
  titleZh: null,
  summaryZh: null,
  summaryEn: null,
  start: "2026-11-14T10:00:00-07:00",
  end: null,
  allDay: false,
  timeTBD: false,
  status: "scheduled",
  venue: null,
  address: null,
  area: null,
  areaCheck: false,
  category: null,
  tags: [],
  priceMin: null,
  isFree: null,
  lang: "en",
  url: "https://example.com/e",
  imageUrl: null,
  sourceName: "Ticketmaster",
  featured: false,
  updatedAt: "2026-11-14T13:01:00Z",
};
export const ev = (e: Partial<PublicEvent>): PublicEvent => ({ ...base, ...e });

/** One part of a page: from a tag to another. */
const between = (html: string, from: string, to: string) => {
  const a = html.indexOf(from);
  const b = html.indexOf(to, a);
  return a < 0 ? "" : html.slice(a, b < 0 ? undefined : b);
};
export const deckOf = (html: string) => between(html, '<section class="deck"', "</section>");
export const listOf = (html: string) => between(html, '<section class="list wrap"', "<footer>");
export const sheetOf = (html: string) => between(html, "<dialog open", "</dialog>");

const words = (s: string) => s.replace(/<[^>]+>/g, "");
export const names = (html: string) => [...html.matchAll(/<span class="ev-name"[^>]*>(.*?)<\/span>/g)].map((m) => m[1]);
export const tickets = (html: string) => [...deckOf(html).matchAll(/<span class="tk-name"[^>]*>(.*?)<\/span>/g)].map((m) => m[1]);
/** The list as its headings and the names under each: what's in a fold under the fold's own words. */
export const outline = (html: string): [string, string[]][] =>
  listOf(html)
    .split(/(?=<section class="part">|<details class="fold")/)
    .slice(1)
    .map((s) => [words((s.match(/<h3>(.*?)<\/h3>/) ?? s.match(/<b>(.*?)<\/b>/))![1]), names(s)]);
/** How many the page says there are. */
export const countOf = (html: string) => +(listOf(html).match(/>(?:[^<>]* · )?(\d+) (?:个活动|events?)</)?.[1] ?? NaN);
/** The kinds offered, with how many each. */
export const kinds = (html: string) => [...html.matchAll(/<a class="want-a [^"]*" href="[^"]*" data-k="(\w+)"[^>]*>.*?<small>(\d+)/g)].map((m) => `${m[1]} ${m[2]}`);
