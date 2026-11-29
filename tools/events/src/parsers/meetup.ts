// A Meetup group's own calendar (iCal, meetup.com/<group>/events/ical/): its next ten events, the
// export Meetup gives anyone's phone calendar (its API is for paying organizers). It names no place
// (no LOCATION), so where an event is comes from what it says: a city in its title ("[19+] Langley
// Board Games…") or in its description's short first line ("Craving for a Game, Surrey Central
// Mall"), a venue after "@" or "at" in its title ("… @ Library Square Pub", "… at Craving for a
// Game"), a BC postal code in its description; else the group's own city. Online events say
// so in their titles (online, virtual, Zoom, Board Game Arena). Facts only: what to keep is the
// source's call (src/sources.ts).
import type { NormalizedEvent, Place } from "../types";
import { parseIcal } from "./ical";

/**
 * Meetup writes its times by the old Pacific rules (its VTIMEZONE: PST from November to March),
 * though BC has kept UTC-7 all year since March 2026: a 6 pm event in December is written 17:00.
 * Read by that VTIMEZONE, which the parser keeps for a zone the runtime doesn't know, each is the
 * right instant again, so the zone is renamed to one the runtime doesn't know.
 */
export function meetupZone(raw: string): string {
  return raw.replace(/TZID=America\/Vancouver/g, "TZID=Meetup-Pacific").replace(/^TZID:America\/Vancouver\s*$/m, "TZID:Meetup-Pacific");
}

/** The cities round Vancouver as a title names them, longest first, and the name the area map knows. */
const CITIES: [RegExp, string][] = [
  [/\bnorth van(couver)?\b|\bn\.? ?van\b|\blonsdale\b/i, "North Vancouver"],
  [/\bwest van(couver)?\b|\bdundarave\b|\bambleside\b/i, "West Vancouver"],
  [/\bnew west(minster)?\b|\banvil centre\b/i, "New Westminster"],
  [/\bport coquitlam\b|\bpoco\b/i, "Port Coquitlam"],
  [/\bport moody\b/i, "Port Moody"],
  [/\bmaple ridge\b/i, "Maple Ridge"],
  [/\bwhite rock\b/i, "White Rock"],
  [/\bburnaby\b|\bmetrotown\b|\bbrentwood\b/i, "Burnaby"],
  [/\brichmond\b/i, "Richmond"],
  [/\bsurrey\b/i, "Surrey"],
  [/\bcoquitlam\b/i, "Coquitlam"],
  [/\bdelta\b|\btsawwassen\b|\bladner\b/i, "Delta"],
  [/\blangley\b/i, "Langley"],
  [/\bvancouver\b|\bkitsilano\b|\bkits\b|\bdowntown\b|\byaletown\b|\bgastown\b/i, "Vancouver"],
];

const ONLINE = /\b(online|on-line|virtual|zoom|webinar|livestream|board game arena)\b/i;
const POSTAL = /\bV\d[A-Z] ?\d[A-Z]\d\b/;

/** Words that make what follows " - " in a title a place ("… - Metrotown Food Court"). */
const PLACE_WORD = /\b(food court|centre|center|library|caf[eé]|coffee|pub|bar|brewery|brewing|restaurant|kitchen|hall|park|mall|station|beach|plaza|square|lounge|cabaret|theatre|theater)\b/i;

/** A venue named in a title: after " @ " or " at " (capitalized), or after " - " when it names a kind of place. */
export function venueInTitle(title: string): string | null {
  const m = /(?:\s@\s*|\sat\s+(?:the\s+)?(?=[A-Z0-9]))([^()|\[\]–—]+?)\s*(?:[)\]|–—]|\s-\s|$)/.exec(title);
  const dash = /\s-\s([^()|\[\]–—-]+?)\s*$/.exec(title)?.[1];
  // ("… - Board Game Pub Social" names what it is, not where)
  const placeAfterDash = dash && PLACE_WORD.test(dash) && !/\b(social|games?|night|meetup|exchange|party|club|mixer)\b/i.test(dash);
  const venue = (m?.[1] ?? (placeAfterDash ? dash : undefined))?.replace(/^the\s+/i, "").replace(/[\s!.,]+$/, "").trim();
  return venue && venue.length > 2 && venue.length <= 60 ? venue : null;
}

/**
 * Where an event is, from what it says (see the top); `home`: the group's city. A description whose
 * first line is short is often its place ("Craving for a Game, Surrey Central Mall"): its city
 * counts after the title's.
 */
export function meetupPlace(title: string, description: string | null, home: string): Place {
  const first = (description ?? "").split("\n")[0] ?? "";
  const city = CITIES.find(([re]) => re.test(title))?.[1] ?? (first.length <= 80 ? CITIES.find(([re]) => re.test(first))?.[1] : undefined) ?? home;
  const postalCode = POSTAL.exec(description ?? "")?.[0] ?? null;
  return { name: venueInTitle(title) ?? city, address: null, city, postalCode };
}

/** The group's address on Meetup (its urlname), from the calendar's own link. */
export function meetupGroupOf(raw: string): string | null {
  return /^X-ORIGINAL-URL:https:\/\/www\.meetup\.com\/([^/\s]+)\/events\/ical\/?\s*$/m.exec(raw)?.[1] ?? null;
}

/** A group's events: at a place found as above, online when the title says so, by the group. */
export function parseMeetup(raw: string, opts: { source: string; fromMs: number; toMs: number; home: string }): NormalizedEvent[] {
  if (!/^PRODID:-\/\/Meetup\/\//m.test(raw)) throw new Error("not a Meetup calendar");
  const group = /^X-WR-CALNAME:(.*)$/m.exec(raw)?.[1]?.trim().replace(/\\([,;\\])/g, "$1") || null;
  return parseIcal(meetupZone(raw), { source: opts.source, fromMs: opts.fromMs, toMs: opts.toMs }).map((e) => {
    // the description starts with the group's name: the event's own words follow
    const description = e.description && group && e.description.startsWith(group) ? e.description.slice(group.length).trim() || null : e.description;
    const online = ONLINE.test(e.title);
    return {
      ...e,
      description,
      online,
      place: online ? null : meetupPlace(e.title, description ?? null, opts.home),
      organizer: group,
      status: /\bcancell?ed\b/i.test(e.title) ? "cancelled" : e.status,
    };
  });
}
