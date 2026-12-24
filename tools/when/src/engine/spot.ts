// Where it is (去哪儿), once the host has said: a place in their own words, with its link on a map
// where they pasted one; or the table in 随便 (changle.ca/eat) where it's being chosen. Google doesn't
// let anyone keep what its map says of a restaurant, so what was chosen in 随便 isn't copied here: the
// ticket knows the table, and every phone asks the table for its answer (src/client/eat.ts).
import { cleanText } from "./text";

/** `link`: the place on a map, as it was pasted. */
export type Named = { name: string; link?: string };
/** `table`: its four digits. `born`: when it was opened, in milliseconds: once a table is gone, its digits are somebody else's. */
export type AtTable = { table: string; born: number };
export type Spot = Named | AtTable;

export const SPOT_MAX = 60;
/** Google's links to a place, with everything they say of it, run to a few hundred characters. */
const LINK_MAX = 1000;

export const isNamed = (spot: Spot): spot is Named => "name" in spot;

/** A link to a place on Google's or Apple's map, as it is to be opened; null for any other: a ticket opens nothing else. */
export function mapLink(input: unknown): string | null {
  if (typeof input !== "string" || input.length > LINK_MAX) return null;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const { hostname: host, pathname: path } = url;
  const onMap = /^\/maps(\/|$)/.test(path);
  const map =
    ["maps.app.goo.gl", "maps.apple.com", "maps.apple"].includes(host) ||
    (["goo.gl", "google.com", "www.google.com", "google.ca", "www.google.ca"].includes(host) && onMap) ||
    // (Google's older address: the map itself, not the ways out of it that Google has there too)
    (["maps.google.com", "maps.google.ca"].includes(host) && (path === "/" || onMap));
  return map ? url.toString() : null;
}

const LINKS = /https?:\/\/[^\s，。、；！？（）【】「」『』《》"'<>]+/gi;
/** Point, as "49.17,-123.13": no name. */
const POINT = /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/;

/** A line that's a telephone number: maps share that as well, and nobody finds a place by it. */
const PHONE = /^\+?[\d\s().-]{7,}$/;
/** What a map puts on lines of its own (the name, the address) on one line. */
function oneLine(text: string): string {
  const lines = text.split(/[\r\n]+/).flatMap((line) => line.trim() || []);
  const words = lines.filter((line) => !PHONE.test(line));
  return (words.length ? words : lines).reduce((one, line) => one + (!one ? "" : /[,，、:：;；|·–—-]$/.test(one) ? " " : /\p{Script=Han}$/u.test(one) ? "，" : ", ") + line, "");
}
/** A whole address can be longer than a ticket has room for: it loses its end (the country, the postcode), a part at a time and not in the middle of one. */
function fit(text: string): string {
  let said = text;
  while (Array.from(said).length > SPOT_MAX && /[,，]/.test(said)) said = said.replace(/\s*[,，][^,，]*$/, "");
  return said;
}

/** What a long map link calls the place itself: Google's ".../maps/place/Main+Street+Station/@49…", Apple's "?name=…". */
function nameIn(link: string): string | null {
  const url = new URL(link);
  const words = (text: string | null | undefined) => {
    if (!text) return null;
    let said = text.replace(/\+/g, " ");
    try {
      said = decodeURIComponent(said);
    } catch {
      return null;
    }
    return POINT.test(said.trim()) ? null : cleanText(fit(said), SPOT_MAX);
  };
  const place = /^\/maps\/(?:place|search)\/([^/@]+)/.exec(url.pathname)?.[1];
  // (what's after "?" has been decoded once already)
  const asked = ["name", "q", "query", "address"].map((key) => url.searchParams.get(key)).find((said) => said && !POINT.test(said.trim()));
  return words(place) ?? cleanText(asked && fit(asked), SPOT_MAX);
}

/**
 * What was typed or pasted, taken apart: the words, and the map's link that was among them (a phone's map
 * shares a place as its name, its address and a link, or as the link alone). `other`: there was a link that
 * isn't a map's, which is left out.
 */
export function readSpot(text: string): { name: string; link: string | null; other: boolean } {
  const links = text.match(LINKS) ?? [];
  const link = links.map(mapLink).find((found) => found !== null) ?? null;
  // (what led up to the link goes with it: "科学馆：…，周五见")
  const rest = oneLine(text.replace(LINKS, " ")).replace(/\s*[:：]\s+(?=[,，、。;；])/g, "").replace(/^[\s,，、:：|·\-–—]+|[\s,，、:：|·\-–—]+$/g, "");
  return { name: cleanText(fit(rest), SPOT_MAX) ?? (link && nameIn(link)) ?? "", link, other: !link && links.length > 0 };
}

/** A place as a host's phone sends it: null when it isn't one. */
export function cleanSpot(input: unknown): Spot | null {
  const { name, link, table, born } = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  if (table !== undefined) return typeof table === "string" && /^\d{4}$/.test(table) && Number.isSafeInteger(born) && (born as number) > 0 ? { table, born: born as number } : null;
  const said = cleanText(name, SPOT_MAX);
  if (!said) return null;
  if (link === undefined || link === null) return { name: said };
  const map = mapLink(link);
  return map ? { name: said, link: map } : null;
}

export const sameSpot = (a: Spot | null, b: Spot | null): boolean => JSON.stringify(a) === JSON.stringify(b);

const HOME = /^(我|咱)们?(家|那儿|那里|那边)|\b(my|our) (place|house|home|flat|apartment|condo)\b|['’]s (place|house|home|flat|apartment|condo)$/i;
const THEIRS = /^\s*(家|那儿|那里|那边|楼下)/;
/** Somebody's home, by the name its friends have for it: no map knows that. (With a number in it, it's an address.) */
const atHome = (name: string, people: readonly string[]): boolean => !/\d/.test(name) && (HOME.test(name) || people.some((who) => name.startsWith(who) && THEIRS.test(name.slice(who.length))));

const google = (what: "search" | "dir", words: Record<string, string>) => `https://www.google.com/maps/${what}/?${new URLSearchParams({ api: "1", ...words })}`;

/** The place on a map, and the way there from wherever the phone is (Google Maps' own links: any phone opens them); null for a home. `people`: who is asked along, by name. */
export function onMap({ name, link }: Named, people: readonly string[] = []): { map: string; way: string } | null {
  if (link) return { map: link, way: link };
  return atHome(name, people) ? null : { map: google("search", { query: name }), way: google("dir", { destination: name }) };
}

/** The same for a place Google knows by its own number, which is all of it that may be kept. */
export const onMapById = (name: string, id: string): { map: string; way: string } => ({
  map: google("search", { query: name, query_place_id: id }),
  way: google("dir", { destination: name, destination_place_id: id }),
});
