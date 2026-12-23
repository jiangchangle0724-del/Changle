// The Eventbrite organizers What's On follows (Steve's call, 25 November 2026: option A), each
// through one of its events (a seed below, or an event someone sent in and Steve let in) or by its
// own number. Eventbrite's API says whose an event is (its organizer_id); the morning's run then
// reads each organizer's public events (src/sources.ts, "eventbrite"), a few organizers a part.

/**
 * Events to start from, each one an organizer's: Vancouver organizers who put on something most
 * weeks. Only the id is needed (the number at the end of the event's address, as a web search lists
 * it: Eventbrite's own pages aren't read), and a past event does as well.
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
  // added 23 December 2026 (Steve: "我需要更多的活动"), found through web searches for Vancouver's
  // events of the next month. In Chinese first:
  { event: "1989163726252", who: "温哥华喜剧 (中文脱口秀开放麦, Stage One Academy, Richmond)" },
  { event: "2005210040209", who: "一场编辑部 (中文脱口秀, sketch, 即兴, Richmond)" },
  { event: "2002113045013", who: "九分喜剧 Nine Point Comedy (粤语栋笃笑, 中文专场)" },
  { event: "1488994936939", who: "抗通胀喜剧 ANTI-INFLATION COMEDY (中文单口专场, Lipont Place, Richmond)" },
  { event: "1981904240936", who: "破罐子喜剧 (中文单口专场, Lipont Place, Richmond)" },
  // music, clubs, parties
  { event: "2007249476217", who: "The Fox Cabaret (Main St)" },
  { event: "2004398468777", who: "The Cobalt Cabaret (Main St)" },
  { event: "2005719763806", who: "The Birdhouse (drag, dance, W 4th)" },
  { event: "2006810402937", who: "SEOUL SOCIETY (K-pop parties)" },
  { event: "2007681091189", who: "Closefriends (hip-hop nights, Twelve West)" },
  { event: "2006341894616", who: "Pony Room (Gore Ave)" },
  { event: "2005917607562", who: "Restricted Entertainment (goth nights, The Waldorf)" },
  { event: "2005934888249", who: "Vancouver Independent Music Centre (jazz, world music)" },
  { event: "2002834305322", who: "Vancouver Cantonese Choir" },
  { event: "2006365488185", who: "Istanbul Visions (Turkish music and dance nights)" },
  { event: "2005417448573", who: "Freehouse Collective (pubs: The Lamplighter and others)" },
  { event: "2004726747668", who: "Fraserview Hall (Bollywood nights)" },
  { event: "2004501880083", who: "Harbour Cruises (party and dinner cruises)" },
  { event: "2005838218106", who: "Vancouver Latin Club (salsa and bachata, Harbour Dance Centre)" },
  // things to make, cook and taste
  { event: "2004990211696", who: "The Skript (cooking classes, W 3rd)" },
  { event: "2007172116833", who: "Eden West Gourmet (cooking and baking classes, Port Moody)" },
  { event: "1983667274216", who: "Ollie & Co. (candle making, downtown)" },
  { event: "2003627318245", who: "Art and Craft events (painting and wine, Langley)" },
  // communities, talks, films, meeting people
  { event: "2005799640720", who: "Nikkei National Museum & Cultural Centre (Burnaby)" },
  { event: "2004667048105", who: "Association of United Ukrainian Canadians (Ukrainian Cultural Centre)" },
  { event: "2006441963926", who: "UBC Centre for Japanese Research" },
  { event: "2005824483024", who: "B-Roll (film club, The Post at 750)" },
  { event: "2006358724956", who: "Astro Arts Festival" },
  { event: "2005730659395", who: "The Triangle Club (golf simulators, Marpole)" },
  { event: "1990920692385", who: "Canadays (speed friending, language exchange)" },
  { event: "2004828932305", who: "Startup Ascent (startup and AI networking)" },
  { event: "2006270099876", who: "Careerin Tech Society (meet tech companies)" },
  { event: "2006340730133", who: "CDM Summit (free meetups for marketers)" },
  // the same night, a second look: plays in Mandarin, dancing in Richmond
  { event: "1993585890063", who: "温哥华话剧团 Vancouver Mandarin Drama Society (原创话剧)" },
  { event: "2004567043990", who: "Stage 4th Society (中文话剧, 剧本朗读, The Post at 750)" },
  { event: "2004697478122", who: "VSSDC 温哥华社交歌舞 (social dances, Crystal Ballroom, Richmond)" },
  // music, shows, nights out
  { event: "2003940393662", who: "Infidels Jazz (Hero's Welcome, The American, China Cloud)" },
  { event: "2004604857090", who: "Time Out Market Vancouver (trivia, live music, Oakridge)" },
  { event: "2005050893196", who: "The Parlour Magic Show (The Show Cellar, Davie St)" },
  { event: "1981368251778", who: "Seeing Funny Comedy (Thursday open mic, Granville St)" },
  { event: "1997636269858", who: "The Real Drag Brunch (Taylight, Smithe St)" },
  { event: "2005326736250", who: "Numbers Cabaret (Davie St)" },
  { event: "2006628047507", who: "The Park Pub (English Bay)" },
  { event: "2002978895796", who: "ORLOVE (Daft Disko, house and disco parties)" },
  { event: "2004804299628", who: "VancouverCruises.com (dinner and party cruises)" },
  { event: "1998650859523", who: "Federico's Supper Club (Commercial Dr)" },
  // things to make and play
  { event: "2003575537367", who: "Pot Spot Studio (pottery workshops, Chinatown)" },
  { event: "2003943993429", who: "CoFunction (sip and paint, Triumph St)" },
  { event: "1993577337482", who: "Reactor_ (anime paint nights, Arbutus)" },
  { event: "1689513754119", who: "Chorus Studio (karaoke nights, pop choirs, Scotia St)" },
  { event: "599666959017", who: "PoCo Arts Council (open studio, writers' group, Port Coquitlam)" },
  { event: "2005488553249", who: "AMJ Productions (free game nights, Lipont Place, Richmond)" },
  { event: "2004936340566", who: "Collector Town (trading card shows, Burnaby)" },
  { event: "2005318910844", who: "POCKITCLUB (Pokémon and collectibles markets, Richmond)" },
  { event: "2005904683907", who: "Berry Entertaining Markets (craft markets, Richmond)" },
  // meeting people, and work
  { event: "2006656518665", who: "FunNights (singles' cocktails, Yaletown)" },
  { event: "2005601522142", who: "Active Vancouver (speed dating, Marpole)" },
  { event: "2006019339846", who: "Flare Events (speed dating by age, breweries)" },
  { event: "2003914641637", who: "Sum of Five (tech and finance networking, downtown)" },
  { event: "2005646901874", who: "CIM Vancouver (mining talks and socials)" },
  { event: "2005907641754", who: "Vancouver Police Department (recruiting information sessions)" },
];

/**
 * Organizers followed by their own number: the one at the end of their page's address
 * (eventbrite.ca/o/<name>-<number>, as a web search lists it). Nothing to ask first.
 */
export const EVENTBRITE_ORGANIZERS: { organizer: string; who: string }[] = [
  { organizer: "10865557189", who: "Comedy After Dark (stand-up most nights, W Pender)" },
  { organizer: "13345579670", who: "Momentous Comedy (improv, Revue Stage on Granville Island)" },
  { organizer: "10492676166", who: "Vancouver Latin Fever (salsa and bachata, Mangos, Red Room)" },
  { organizer: "14971995440", who: "Everything Wine (tastings, Vancouver, North Van, Surrey, Langley)" },
  { organizer: "121839834188", who: "QCo Production (香港歌手演唱会, Michael J. Fox Theatre)" },
  { organizer: "45014067113", who: "Il Centro, Italian Cultural Centre (cooking classes, parties, Slocan St)" },
  { organizer: "8122534504", who: "Cabana Nightclub (Granville St)" },
  { organizer: "34446832667", who: "Afrobeach (Afrobeats and dancehall, Granville St)" },
];

const API = "https://www.eventbriteapi.com/v3";
/** Events asked about in one go, at most: each is a request of its own (Cloudflare allows a step 50). */
export const LEARN_AT_ONCE = 30;

type FollowEnv = Pick<Env, "DB" | "EVENTBRITE_TOKEN">;

/** Follow an event's organizer (an approved submission's): learned and read within the hour. */
export async function followEvent(db: D1Database, event: string, by: string, now = Date.now()): Promise<void> {
  if (!/^\d{6,20}$/.test(event)) return;
  await db.prepare("INSERT OR IGNORE INTO eventbrite_follows (event_id, added_by, added_at) VALUES (?1, ?2, ?3)").bind(event, by, new Date(now).toISOString()).run();
}

/**
 * Learn whose each new event is (the seeds put in first): a few at a time, on the morning's first
 * Eventbrite step and every hour until none is left. An event Eventbrite doesn't know (404) is set
 * aside with the reason; anything else is asked again the next time.
 */
export async function learnOrganizers(env: FollowEnv, now = Date.now()): Promise<void> {
  const db = env.DB;
  const at = new Date(now).toISOString();
  const put = db.prepare("INSERT OR IGNORE INTO eventbrite_follows (event_id, added_by, added_at) VALUES (?1, 'seed', ?2)");
  const known = db.prepare("INSERT OR IGNORE INTO eventbrite_follows (event_id, organizer_id, organizer_since, name, added_by, added_at) VALUES ('organizer:' || ?1, ?1, ?3, ?2, 'seed', ?3)");
  await db.batch([...EVENTBRITE_SEEDS.map((s) => put.bind(s.event, at)), ...EVENTBRITE_ORGANIZERS.map((o) => known.bind(o.organizer, o.who, at))]);
  const token = env.EVENTBRITE_TOKEN;
  if (!token) return;
  const { results } = await db
    .prepare("SELECT event_id FROM eventbrite_follows WHERE organizer_id IS NULL AND error IS NULL ORDER BY added_at, event_id LIMIT ?1")
    .bind(LEARN_AT_ONCE)
    .all<{ event_id: string }>();
  const answers = await Promise.all(results.map(async ({ event_id }) => [event_id, await ownerOf(event_id, token)] as const));
  const writes = answers.flatMap(([event, o]) =>
    o === null
      ? []
      : o === "unknown"
        ? [db.prepare("UPDATE eventbrite_follows SET error = 'not found' WHERE event_id = ?1").bind(event)]
        : [db.prepare("UPDATE eventbrite_follows SET organization_id = ?2, name = ?3, venue_id = ?4, organizer_id = ?5, organizer_since = ?6 WHERE event_id = ?1").bind(event, o.organization, o.name, o.venue, o.organizer, at)],
  );
  if (writes.length) await db.batch(writes);
}

const digits = (v: unknown) => (typeof v === "string" && /^\d{1,20}$/.test(v) ? v : null);

/** Whose an event is, as Eventbrite says; "unknown" when it has no such event, null when it didn't answer. */
async function ownerOf(event: string, token: string): Promise<{ organizer: string; organization: string | null; venue: string; name: string | null } | "unknown" | null> {
  let res: Response;
  try {
    res = await fetch(`${API}/events/${event}/?expand=organizer&token=${encodeURIComponent(token)}`, { headers: { accept: "application/json" } });
  } catch {
    return null;
  }
  if (res.status === 404) return "unknown";
  // a token Eventbrite turns down (mistyped, the key deleted) is the step's error, so the daily check
  // sees it; skipped, it would look like a morning with nothing followed
  if (res.status === 401 || res.status === 403) throw new Error(`Eventbrite refused the token (HTTP ${res.status})`);
  if (!res.ok) return null;
  const ev = (await res.json().catch(() => null)) as { id?: unknown; organization_id?: unknown; organizer_id?: unknown; venue_id?: unknown; organizer?: { id?: unknown; name?: unknown } | null } | null;
  if (typeof ev?.id !== "string") return null;
  const name = typeof ev.organizer?.name === "string" ? ev.organizer.name.slice(0, 120) : null;
  return { organizer: digits(ev.organizer_id) ?? digits(ev.organizer?.id) ?? "", organization: digits(ev.organization_id), venue: digits(ev.venue_id) ?? "", name };
}

/**
 * The organizers followed, in the order they were learned: one learned during the day comes last,
 * so nobody's place in the day's parts moves. (Read through their own lists of public events since
 * 23 December 2026. Before, through the places they put things on: Eventbrite gives an
 * organization's list only to its members (HTTP 403, 29 November), and a venue's to anyone. But an
 * organizer's next event often makes a venue of its own: 12 of the 16 venues listed nothing.)
 */
export async function followedOrganizers(env: Pick<Env, "DB">): Promise<string[]> {
  const { results } = await env.DB
    .prepare("SELECT organizer_id FROM eventbrite_follows WHERE organizer_id <> '' AND error IS NULL GROUP BY organizer_id ORDER BY min(organizer_since), organizer_id")
    .all<{ organizer_id: string }>();
  return results.map((r) => r.organizer_id);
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
  // 23 December 2026: of about 40 groups looked at, the ones that meet in person every week or two
  // and say when for weeks ahead (the rest were empty, private or closed)
  { urlname: "vancouver-meetup-group", city: "Vancouver", what: "Vancouver Curiosity Club: quiet art, reading, sketching" },
  { urlname: "vancouver-french-meetup", city: "Vancouver", what: "French conversation" },
  { urlname: "vancouver-language-worx-group", city: "Vancouver", what: "Language exchange, all languages; French and Spanish pub nights" },
  { urlname: "shutupandwritevancouver", city: "Vancouver", what: "Shut Up & Write!: writing together, quietly" },
  { urlname: "vancouver-writers-group", city: "Vancouver", what: "Vancouver Writers Group" },
  { urlname: "vancouver-vibe-coders", city: "Vancouver", what: "Saturday mornings building with AI" },
  { urlname: "good-game-north-vancouver", city: "North Vancouver", what: "Good Game: board games" },
  { urlname: "vancouver-light-hiking-for-3-hours", city: "North Vancouver", what: "Monday walks in the North Shore's forest" },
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
