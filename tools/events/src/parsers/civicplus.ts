// A city's calendar on CivicPlus (Coquitlam's, /common/modules/iCalendar/iCalendar.aspx): iCal, but
// its own way. Read with src/parsers/ical.ts once these are put right.
import type { NormalizedEvent } from "../types";
import { parseIcal } from "./ical";

const CITIES = "Port Coquitlam|Port Moody|New Westminster|North Vancouver|West Vancouver|Maple Ridge|Pitt Meadows|Coquitlam|Burnaby|Vancouver|Surrey|Richmond|Langley|Delta|Anmore|Belcarra";

/**
 * The times are the city's wall times, written in "America/Los_Angeles" (California's clock, which
 * still goes back in November): read as Vancouver's. LOCATION is "- Place des Arts 1120 Brunette
 * Avenue Coquitlam BC V3K 1G2", no commas: given them, so the place's name, street and city come apart.
 */
export function civicPlusText(raw: string): string {
  const unfolded = raw.replace(/\r?\n[ \t]/g, "");
  return unfolded
    .replace(/TZID=America\/Los_Angeles/g, "TZID=America/Vancouver")
    .replace(/^TZID:America\/Los_Angeles\s*$/m, "TZID:America/Vancouver")
    .replace(/^LOCATION:\s*-?\s*(.*)$/gm, (_m, loc: string) => {
      const t = loc.trim();
      // "Place des Arts" "1120 Brunette Avenue" "Coquitlam" "BC V3K 1G2": the name up to the street
      // number, the city one of the places round here (a street's last word isn't a city)
      const parts = new RegExp(`^(.*?\\S)\\s+(\\d+[A-Za-z]?\\s+.*?)\\s+(${CITIES})\\s+BC\\b\\s*(.*)$`).exec(t);
      return `LOCATION:${parts ? `${parts[1]}, ${parts[2]}, ${parts[3]}, BC ${parts[4]}`.trim() : t}`;
    });
}

/** The events, each with its page (the description is only its address) and the city when the place doesn't say. */
export function parseCivicPlus(raw: string, opts: { source: string; fromMs: number; toMs: number; city: string }): NormalizedEvent[] {
  return parseIcal(civicPlusText(raw), { source: opts.source, fromMs: opts.fromMs, toMs: opts.toMs }).map((e) => {
    // its URL is the calendar module's, relative; the event's own page is its description
    const page = /^https?:\/\/\S+$/.test(e.description ?? "") ? e.description! : null;
    return {
      ...e,
      url: page ?? (/^https?:\/\//.test(e.url) ? e.url : ""),
      description: page ? null : e.description,
      place: e.place ? { ...e.place, city: e.place.city ?? opts.city } : { name: null, city: opts.city },
    };
  });
}
