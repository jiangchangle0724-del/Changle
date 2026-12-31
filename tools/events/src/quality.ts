// The last look before publishing (3 December 2026): what a source lists that isn't an event to go
// to (a pass, a company's own party), or that can't be right, is held back, and the log says how many of each (src/publish.ts). An
// end before its start is dropped, the event kept. Nothing is guessed: a name is never made up, a
// time never moved.
import { doorOf, onlyTown } from "./towns";
import type { PublicEvent } from "./types";

/** A pack of tickets, a season's package, a pass or a subscription: sold, not gone to ("6 Ticket Flex Pack - 2026-2027 Season", "ALL SPORTS PASS 2026-27", "Ballet Vancouver's 2026/27 Season"). */
const SOLD_NOT_GONE = /\b(pass(es)?|packs?|packages?|subscriptions?|memberships?|flex|\d{4}\s*[/–-]\s*\d{2,4}\s+season)\b/i;
/**
 * A company's own party, sold through a ticket seller to its people ("BP Holiday Mixer 2026 (TEAM)"
 * and "(GUESTS)" on TicketWeb, 4 December 2026): not for everyone, so not listed.
 */
const OWN_PEOPLE = /\((team|staff|employees?|guests|members only|invite only|invitation only|private( event)?)\)\s*$|\b(staff|employee) (party|appreciation)\b/i;
/** A sex, fetish or strip night. The list is for everyone, children and the weekly pictures included. ("Kinky Boots" is a musical.) */
export const NOT_FOR_EVERYONE = /\b(fetish|bdsm|swingers?|play part(y|ies)|kinky?(?! boots)|(?<!comic )strip (night|show|club)s?|strippers?)\b/i;
/** A ticket seller trying out its own system: Ticketmaster's "Samantha Test prepub vis edit 09-Apr", on New Year's Eve 2026 at the ANNEX. */
const A_TRIAL = /\b(pre-?pub|vis edit|test (event|listing|only)|do not (buy|book|purchase))\b/i;
/** On a screen, not at a place: the list is of what to go out to ("Virtual event" as Showpass's venue, "Online" as a library's). */
const ONLINE = /^(online|virtual( event)?|zoom|webinar)$/i;
/** The same said in its name, whatever place is given: North Vancouver's library's "English Corner (virtual)" (not "Stay Safe Online"). */
const ONLINE_NAME = /\((online|virtual|(on|via) zoom)\)/i;
/** A venue or an address that names no place. */
const NO_PLACE = /^(tba|tbd|tbc|n\/?a|none|unknown|to be (announced|determined|confirmed)|待定|未定)$/i;

/**
 * A venue or an address as it's shown, or none when it says nothing: Showpass's "-" for Astra
 * Lumina's address and "???" for a venue (10 December 2026) were a map link one dash wide.
 */
export function placeText(text: string | null): string | null {
  const t = text?.trim() ?? "";
  return !t || !/[\p{L}\p{N}]/u.test(t) || NO_PLACE.test(t) ? null : text;
}

/** Where a street begins in a name or an address: "…, Douglas College, 700 Royal Ave., New Westminster". */
const STREET_IN = /,\s*(?=\d{2,6}[a-z]?\s+[\p{L}\d])/iu;

/**
 * A place as the page shows it, its name on one line and its street on the next: no street or town left
 * on the name (Douglas College's gallery; a pier that is only its address, "501 Denman Street,
 * Vancouver, BC, Canada"), no name left on the street (SFU's "The Cabinet …, 149 W. Hastings St."), and
 * a place that is only its street said once, not "1240 Thurlow St, 1240 Thurlow Street" (26 December 2026).
 */
export function placeShown(venueText: string | null, addressText: string | null): { venue: string | null; address: string | null } {
  let [venue, address] = [placeText(venueText), placeText(addressText)];
  if (!venue) return { venue, address };
  const at = STREET_IN.exec(venue);
  if (/^\s*\d/.test(venue)) venue = venue.split(",")[0].trim();
  else if (at) {
    address ??= venue.slice(at.index + at[0].length);
    venue = venue.slice(0, at.index).trim();
  }
  // ("Pot Spot Studio, Gore Avenue, Vancouver, BC, Canada": the area says the town)
  venue = venue.replace(/,\s*[^,]+,\s*(BC|B\.C\.|British Columbia)(,\s*Canada)?$/i, "").trim() || venue;
  if (address?.startsWith(`${venue}, `)) {
    // ("War Memorial Gymnasium, Vancouver, BC": only the town is left)
    address = address.slice(venue.length + 2).trim();
    if (onlyTown(address.split(",")[0])) address = null;
  }
  const street = address?.split(",")[0].trim() ?? "";
  if (street.length > venue.length && doorOf(venue) !== null && doorOf(venue) === doorOf(street)) venue = street;
  return { venue, address };
}

/** A city's own business, on its calendar beside its fairs: Surrey's "Regular Council Meeting - Public Hearing". */
const A_COUNCIL = /\b(council|committee|board) (meetings?|hearings?)\b|\bpublic hearings?\b/i;

/** Days every public library here is shut: a circle that meets there "every Friday" doesn't on Christmas Day. */
const LIBRARY_SHUT = /-(01-01|07-01|11-11|12-25|12-26)$/;
const LIBRARY = /\blibrary\b/i;

/** Days a pass or a package runs past before it's taken for one (a market's season pass, a month of lights, is an outing). */
const PASS_DAYS = 31;
/**
 * Days a stage show runs past, by a ticket seller's one listing of it, before we can't say when it plays:
 * Showpass's "Ballet of Lights: Sleeping Beauty", 12 December to 13 February at the Michael J. Fox Theatre,
 * is three evenings, and stood in the list on every day between them (30 December 2026). The theatre's own
 * listing has each. What's there every day, lights or a market or a dinner cruise, isn't filed under shows.
 */
const STAGE_DAYS = 14;
/** Days nothing runs past: a listing "from February 2025 to February 2027" is a series of dates, not one event. */
const MOST_DAYS = 366;

const DAY = 86_400_000;
/** The time of a start or an end, for a span: a date alone at midnight. */
const at = (s: string) => Date.parse(s.length === 10 ? `${s}T00:00:00Z` : s);

export interface Held {
  /** No name, or one with no letter or digit in it. */
  noName: number;
  /** Running more than a year. */
  overAYear: number;
  /** A pass, a pack or a season's package, running more than a month. */
  pass: number;
  /** A company's own party: for its team, its staff or their guests. */
  own: number;
  /** A sex, fetish or strip night. */
  adult: number;
  /** Online. */
  online: number;
  /** A ticket seller's own test. */
  trial: number;
  /** At a library on a day it's shut. */
  shut: number;
  /** A council's or a committee's meeting. */
  council: number;
  /** A stage show's run by its first and last day only. */
  run: number;
  /** Kept, its end (before its start) dropped. */
  endDropped: number;
}

/** The events that pass, and how many were held back (or put right) for each reason. */
export function gate(events: PublicEvent[]): { events: PublicEvent[]; held: Held } {
  const held: Held = { noName: 0, overAYear: 0, pass: 0, own: 0, adult: 0, online: 0, trial: 0, shut: 0, council: 0, run: 0, endDropped: 0 };
  const out: PublicEvent[] = [];
  for (const e of events) {
    if (!/[\p{L}\p{N}]/u.test(e.title ?? "")) {
      held.noName++;
      continue;
    }
    if (OWN_PEOPLE.test(e.title)) {
      held.own++;
      continue;
    }
    if (NOT_FOR_EVERYONE.test(e.title)) {
      held.adult++;
      continue;
    }
    // (a career talk stays, said to be online: most of the libraries' in Mandarin and Cantonese are)
    const online = !!e.online || ONLINE.test(e.venue?.trim() ?? "") || ONLINE_NAME.test(e.title);
    if (online && e.category !== "career") {
      held.online++;
      continue;
    }
    if (A_TRIAL.test(e.title)) {
      held.trial++;
      continue;
    }
    if (A_COUNCIL.test(e.title)) {
      held.council++;
      continue;
    }
    const day = e.start.slice(0, 10);
    if (LIBRARY_SHUT.test(day) && LIBRARY.test(e.venue ?? "") && (e.end ?? e.start).slice(0, 10) === day) {
      held.shut++;
      continue;
    }
    let ev: PublicEvent = online ? { ...e, online: true, venue: null, address: null, lat: undefined, lon: undefined } : e;
    if (e.end && at(e.end) < at(e.start)) {
      held.endDropped++;
      ev = { ...ev, end: null };
    } else if (e.end && !e.allDay && at(e.end) === at(e.start)) {
      // (it ends when it starts, "19:00 to 19:00": when it ends isn't said; Evergreen's, 30 December 2026)
      ev = { ...ev, end: null };
    }
    const days = ev.end ? (at(ev.end) - at(ev.start)) / DAY : 0;
    if (days > MOST_DAYS) {
      held.overAYear++;
      continue;
    }
    if (days > PASS_DAYS && SOLD_NOT_GONE.test(ev.title)) {
      held.pass++;
      continue;
    }
    if (days > STAGE_DAYS && ev.category === "shows" && ev.id.startsWith("showpass-season:")) {
      held.run++;
      continue;
    }
    out.push(ev);
  }
  return { events: out, held };
}

/** What the log's publish row says of it ("held back 9: 7 passes or packages, 2 over a year; 1 end before its start dropped"), or null. */
export function heldNote(h: Held): string | null {
  const back = [
    h.pass ? `${h.pass} ${h.pass === 1 ? "pass or package" : "passes or packages"}` : null,
    h.overAYear ? `${h.overAYear} over a year` : null,
    h.noName ? `${h.noName} with no name` : null,
    h.own ? `${h.own} for a company's own people` : null,
    h.adult ? `${h.adult} not for everyone` : null,
    h.online ? `${h.online} online` : null,
    h.trial ? `${h.trial} a seller's test` : null,
    h.shut ? `${h.shut} at a library that's shut that day` : null,
    h.council ? `${h.council} a council's own meeting` : null,
    h.run ? `${h.run} a show's run without its days` : null,
  ].filter(Boolean);
  const n = h.pass + h.overAYear + h.noName + h.own + h.adult + h.online + h.trial + h.shut + h.council + h.run;
  const parts = [n ? `held back ${n}: ${back.join(", ")}` : null, h.endDropped ? `${h.endDropped} end${h.endDropped === 1 ? "" : "s"} before ${h.endDropped === 1 ? "its start" : "their starts"} dropped` : null].filter(Boolean);
  return parts.length ? parts.join("; ") : null;
}
