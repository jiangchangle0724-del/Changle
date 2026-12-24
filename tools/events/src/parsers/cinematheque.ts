// The Cinematheque's calendar (thecinematheque.ca/films/calendar): a day after a day, each with its
// screenings: the hour, the film, the film's own page. Two months of it on one page.
import { fromVan, vanIso } from "../time";
import type { NormalizedEvent, Place } from "../types";
import { decodeEntities } from "./jsonld";

const CINEMATHEQUE: Place = { name: "The Cinematheque", address: "1131 Howe Street", city: "Vancouver", postalCode: "V6Z 2L7" };
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const two = (n: number) => String(n).padStart(2, "0");

export function parseCinematheque(html: string, source: string): NormalizedEvent[] {
  const days = html.split(/<li data-dom="/).slice(1);
  if (!days.length || !html.includes('id="eventCalendar"')) throw new Error("not The Cinematheque's calendar");
  const out: NormalizedEvent[] = [];
  for (const day of days) {
    const part = (name: string) => new RegExp(`<span class="${name}">\\s*([^<]*?)\\s*</span>`).exec(day)?.[1] ?? "";
    const month = MONTHS.indexOf(part("mon").toLowerCase()) + 1;
    const [dom, year] = [Number(part("dom")), Number(part("year"))];
    if (!month || !dom || !year) continue;
    const date = `${year}-${two(month)}-${two(dom)}`;
    for (const show of day.split('<li class="programScreening">').slice(1)) {
      const film = /<a href="([^"]+)" class="programTitle">([\s\S]*?)<\/a>/.exec(show);
      const time = /<span class="time (am|pm)">\s*(\d{1,2}):(\d\d)/.exec(show);
      if (!film || !time) continue;
      const hour = (Number(time[2]) % 12) + (time[1] === "pm" ? 12 : 0);
      const at = `${date}T${two(hour)}:${time[3]}`;
      out.push({
        source,
        sourceEventId: `${new URL(film[1]).pathname}@${at}`,
        url: decodeEntities(film[1]),
        title: decodeEntities(film[2].replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim(),
        start: vanIso(fromVan(at)),
        end: null,
        allDay: false,
        status: /\bsold out\b/i.test(show) ? "soldout" : "scheduled",
        place: CINEMATHEQUE,
        online: false,
        // a film is 文化展览, as VIFF Centre's are
        category: "arts",
        sourceCategories: ["Film"],
      });
    }
  }
  return out;
}
