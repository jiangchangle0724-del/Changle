// The Eventbrite organizers What's On follows (Steve's call, 25 November 2026: option A), each
// through one of its events: a seed below, or an event someone sent in and Steve let in.
// Eventbrite's API says where an event is (its venue_id); the morning's run then reads each venue's
// public events (src/sources.ts, "eventbrite"), one a part. (Until 29 November it read each
// organization's list, which Eventbrite gives only to the organization's own members: HTTP 403.)

/**
 * Events to start from, each one an organizer's at the place it puts its events on: Vancouver
 * organizers who put on something most weeks. Only the id is needed (the number at the end of the
 * event's address, as a web search lists it: Eventbrite's own pages aren't read). A morning learns
 * ten (LEARN_AT_ONCE); more wait for the next.
 */
export const EVENTBRITE_SEEDS: { event: string; who: string }[] = [
  { event: "1993949843658", who: "Rickshaw Theatre" },
  { event: "1992669810043", who: "The Invisible Orange" },
  // added 29 November 2026, when Steve's token came: Chinatown, and comedy most nights of the week
  { event: "1983327895124", who: "Chinatown Together (华埠团结: mahjong afternoons, workshops)" },
  { event: "1979911102405", who: "Vancouver Chinatown Foundation (Chinatown Storytelling Centre)" },
  { event: "1999046228081", who: "Dr. Sun Yat-Sen Classical Chinese Garden" },
  { event: "1999244447962", who: "Blind Tiger Comedy (China Cloud Studios, Main St)" },
  { event: "2003804433000", who: "see lai comedy (monthly all-Asian comedy, Main St)" },
  { event: "1127983251269", who: "Jokes Please! (Fridays at The Cambrian Hall)" },
  { event: "1986030306108", who: "Jokers Canada (comedy nights round Metro Vancouver)" },
  { event: "872782916197", who: "Underground Comedy Club (Fridays, downtown)" },
  // added 3 December 2026, for 求职就业 (src/career.ts): job fairs, and the WorkBC centres' and
  // newcomers' services' workshops (their own places; a library branch's Eventbrite list is theirs)
  { event: "1721149587749", who: "Career Fair Canada (career fairs, Newcomer Fair: Pan Pacific Vancouver)" },
  { event: "1978917442341", who: "WorkBC Vancouver Midtown (Ask a Career Counsellor, VPL Mount Pleasant)" },
  { event: "1981643319513", who: "WorkBC Vancouver City Centre (hiring events)" },
  { event: "1970603463005", who: "WorkBC South Surrey (résumé clinics, Surrey Libraries Semiahmoo)" },
  { event: "560946906297", who: "Options Community Services (job-search workshops for newcomers, Surrey)" },
  { event: "1977673717326", who: "Unify (résumé and interview workshops, Surrey Libraries Fleetwood)" },
];

const API = "https://www.eventbriteapi.com/v3";
/** Events asked about in one go, at most: each is a request of its own. */
const LEARN_AT_ONCE = 10;

type FollowEnv = Pick<Env, "DB" | "EVENTBRITE_TOKEN">;

/** Follow an event's venue (an approved submission's): learned on the next morning's run. */
export async function followEvent(db: D1Database, event: string, by: string, now = Date.now()): Promise<void> {
  if (!/^\d{6,20}$/.test(event)) return;
  await db.prepare("INSERT OR IGNORE INTO eventbrite_follows (event_id, added_by, added_at) VALUES (?1, ?2, ?3)").bind(event, by, new Date(now).toISOString()).run();
}

/**
 * The venues followed, oldest first: where each event followed is on. Eventbrite gives an
 * organization's list only to its own members (HTTP 403 for each of the nine, 29 November 2026) and
 * a venue's public events to anyone: its developers' advice is to ask for one event, then for its
 * venue's events. So an organizer is followed through the place it puts its events on.
 * `learn`: first ask Eventbrite where each new event is (the seeds too): a few a morning, so one bad
 * answer can't hold the run up. An event Eventbrite doesn't know (404) is set aside with the reason;
 * one with no venue (online) is kept with an empty one; anything else is asked again tomorrow.
 */
export async function followedVenues(env: FollowEnv, learn: boolean, now = Date.now()): Promise<string[]> {
  const db = env.DB;
  if (learn) {
    const at = new Date(now).toISOString();
    await db.batch(EVENTBRITE_SEEDS.map((s) => db.prepare("INSERT OR IGNORE INTO eventbrite_follows (event_id, added_by, added_at) VALUES (?1, 'seed', ?2)").bind(s.event, at)));
    const token = env.EVENTBRITE_TOKEN;
    const { results } = await db
      .prepare("SELECT event_id FROM eventbrite_follows WHERE venue_id IS NULL AND error IS NULL ORDER BY added_at, event_id LIMIT ?1")
      .bind(LEARN_AT_ONCE)
      .all<{ event_id: string }>();
    for (const { event_id } of token ? results : []) {
      let res: Response;
      try {
        res = await fetch(`${API}/events/${event_id}/?expand=organizer&token=${encodeURIComponent(token ?? "")}`, { headers: { accept: "application/json" } });
      } catch {
        continue;
      }
      if (res.status === 404) {
        await db.prepare("UPDATE eventbrite_follows SET error = 'not found' WHERE event_id = ?1").bind(event_id).run();
        continue;
      }
      // a token Eventbrite turns down (mistyped, the key deleted) is the step's error, so the
      // daily check sees it; skipped, it would look like a morning with nothing followed
      if (res.status === 401 || res.status === 403) throw new Error(`Eventbrite refused the token (HTTP ${res.status})`);
      if (!res.ok) continue;
      const ev = (await res.json().catch(() => null)) as { id?: unknown; organization_id?: unknown; venue_id?: unknown; organizer?: { name?: unknown } | null } | null;
      if (typeof ev?.id !== "string") continue;
      const org = typeof ev.organization_id === "string" && /^\d{1,20}$/.test(ev.organization_id) ? ev.organization_id : null;
      const venue = typeof ev.venue_id === "string" && /^\d{1,20}$/.test(ev.venue_id) ? ev.venue_id : "";
      const name = typeof ev.organizer?.name === "string" ? ev.organizer.name.slice(0, 120) : null;
      await db.prepare("UPDATE eventbrite_follows SET organization_id = ?2, name = ?3, venue_id = ?4 WHERE event_id = ?1").bind(event_id, org, name, venue).run();
    }
  }
  const { results } = await db
    .prepare("SELECT venue_id FROM eventbrite_follows WHERE venue_id <> '' GROUP BY venue_id ORDER BY min(added_at), venue_id")
    .all<{ venue_id: string }>();
  return results.map((r) => r.venue_id);
}

/**
 * The Meetup groups followed to start with (28 November 2026), each with its city, where an event
 * of its is placed when nothing in it says where (src/parsers/meetup.ts): groups round Vancouver that
 * meet in person most weeks and that anyone can join: language exchanges, board games, socials.
 * Not dating groups, not hiking groups (their walks are mostly out of town, and their calendars
 * don't say where).
 */
export const MEETUP_GROUPS: { urlname: string; city: string; what: string }[] = [
  { urlname: "vancouverchinese", city: "Vancouver", what: "The Vancouver Chinese Language Club" },
  { urlname: "vancouver-chinese-english-language-exchange", city: "Vancouver", what: "Chinese/English exchange" },
  { urlname: "spanglisherscommunity", city: "Vancouver", what: "Spanish/English exchange" },
  { urlname: "wasabi", city: "Vancouver", what: "Japanese/English exchange" },
  { urlname: "an-effective-language-practice-english-japanese", city: "Vancouver", what: "Japanese/English exchange" },
  { urlname: "canadays-eng-jp-exchange", city: "Vancouver", what: "Japanese/Korean/English exchange" },
  { urlname: "vancouverbg", city: "Vancouver", what: "Vancouver Board Games" },
  { urlname: "shindigs", city: "Vancouver", what: "Shindigs & Board Games" },
  { urlname: "meeple-leaf", city: "Vancouver", what: "Meeple Leaf board games" },
  { urlname: "vangaymers", city: "Vancouver", what: "Vancouver Gaymers (LGBTQ+ games, 19+)" },
  { urlname: "kits-beach-social-group", city: "Vancouver", what: "Kits Beach Evening Social" },
];

/** A Meetup group's name in a link to it or one of its events ("meetup.com/vancouverbg/events/…"). */
export function meetupGroupIn(link: string | null | undefined): string | null {
  const m = /^https?:\/\/(?:www\.)?meetup\.com\/(?:[a-z]{2}-[A-Z]{2}\/)?([A-Za-z0-9_-]{2,80})(?:\/|$)/.exec(link ?? "");
  return m && !/^(find|topics|cities|events|login|register|apps|help|lp|pro|blog|about)$/i.test(m[1]) ? m[1].toLowerCase() : null;
}

/** Follow a Meetup group (an approved submission's): read from the next morning on. */
export async function followMeetup(db: D1Database, urlname: string, by: string, now = Date.now()): Promise<void> {
  await db.prepare("INSERT OR IGNORE INTO meetup_groups (urlname, added_by, added_at) VALUES (?1, ?2, ?3)").bind(urlname, by, new Date(now).toISOString()).run();
}

/** The groups followed, oldest first; the seeds are put in on part 0. */
export async function followedGroups(env: Pick<Env, "DB">, seed: boolean, now = Date.now()): Promise<string[]> {
  const db = env.DB;
  if (seed) {
    const at = new Date(now).toISOString();
    await db.batch(MEETUP_GROUPS.map((g) => db.prepare("INSERT OR IGNORE INTO meetup_groups (urlname, added_by, added_at) VALUES (?1, 'seed', ?2)").bind(g.urlname, at)));
  }
  const { results } = await db.prepare("SELECT urlname FROM meetup_groups ORDER BY added_at, urlname").all<{ urlname: string }>();
  return results.map((r) => r.urlname);
}
