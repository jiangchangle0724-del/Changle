// 演唱会 (`concerts`, 3 December 2026), the tenth category, and the music around it. Steve (3 December
// evening): "Harbour Event Centre, the PNE, stars' concerts, EDM DJs and nightclubs… a new category".
// Three kinds of music, one each:
//   演唱会 `concerts`: singers, bands, rappers, DJs on a stage (pop, rock, hip-hop, K-pop and C-pop, EDM
//     headliners): what Ticketmaster and Showpass call music.
//   舞台演出 `shows` (was 演出音乐): theatre, musicals, dance, comedy, and classical and choral music.
//   电音夜店 `nightlife` (was 夜生活派对): club nights, DJs, raves, parties, a bar's night.
// Ticketmaster's and Showpass's own label (their segment or category "Music") says it's music; which
// of the three is decided here when publishing, from the label, the name, the place and the hour, and
// that wins over what was stored (their rule's old `shows`, the AI's). What has no music label is the
// AI's to say (src/ai.ts), as before.
import type { Category } from "./types";

/** The sources' own word for music: Ticketmaster's segment, Showpass's category. */
const MUSIC = /^music$/i;
/** Classical, choral or on a theatre's bill: a stage show (Ticketmaster's genre, Showpass's "arts_and_theatres"). */
const STAGE_LABEL = /^(classical|opera|arts_and_theatres|theatre|choral)$/i;
// a singer's own band ("Jann Arden and Her Holiday Orchestra", 4 December 2026) isn't an orchestra's concert
export const STAGE_NAME = /\b(choirs?|chor(al|us|ale)|symphon(y|ic)|(?<!\b(?:her|his|their|holiday)\s)orchestras?|philharmonic|quartets?|chamber|recital|messiah|nutcracker|a ?cappella|opera|oratorio|cantata|ballet|classical)\b/i;
/**
 * A room built for watching a show: an arena, a theatre, a hall. A band there at 9 pm is a concert
 * (Victoria Monét at UBC's Thunderbird Sports Centre, 4 December 2026); a club's, a bar's or a
 * studio's 9 pm is a night out.
 */
const STAGE_ROOM = /\b(arenas?|stadium|coliseum|colosseum|theat(re|er)s?|centre|center|hall|auditorium|ballroom|church|cathedral|amphitheat(re|er)|bowl|forum|pavilion|place)\b/i;
/** A quartet at a jazz club isn't chamber music ("Jennifer Hayes Quartet" at Frankie's, 24 December 2026). */
const JAZZ = /\b(jazz|blues|swing)\b/i;
/** Their labels for a fair, a season or the outdoors: what a run of days labelled music is instead. */
const FAIR = /^(fairs_and_festivals|seasonal_and_holiday|festivals?)$/i;
const OUTDOOR = /^(travel_and_outdoor)$/i;
/** A listing running longer than this isn't one night's music (Astra Lumina's night walk, November to New Year's). */
const RUN_MS = 36 * 3_600_000;

/** The hour it starts in Vancouver ("2026-12-05T22:30:00-07:00" → 22); noon for a day with no time. */
function hourOf(start: string, allDay: boolean): number {
  return allDay || start.length < 13 ? 12 : Number(start.slice(11, 13));
}

/**
 * The category an event the sources call music is published in: a classical or choral one, or one
 * on a theatre's bill, 舞台演出; a run of days isn't a night's music: a fair's or a season's 节日庆典,
 * the outdoors' 户外, else 文化展览; from 10 pm to 4 am, or from 9 pm anywhere but an arena, a
 * theatre or a hall, 电音夜店; the rest 演唱会. Not music by its labels: the one it has. 求职就业 and
 * 亲子家庭 stay.
 */
export function withMusic(category: Category | null, title: string, labels: readonly string[], venue: string | null, start: string, allDay = false, end: string | null = null): Category | null {
  // a concert by its name classical or choral is a stage show whoever filed it (the AI's "UBC
  // Symphony Orchestra & Choirs" and "Händel's Messiah", 4 December 2026)
  if (category === "concerts" && STAGE_NAME.test(title) && !JAZZ.test(`${title} ${venue ?? ""}`)) return "shows";
  if (category === "career" || category === "family" || !labels.some((l) => MUSIC.test(l))) return category;
  if (labels.some((l) => STAGE_LABEL.test(l)) || STAGE_NAME.test(title)) return "shows";
  if (end && Date.parse(end) - Date.parse(start.length === 10 ? `${start}T00:00:00-07:00` : start) > RUN_MS) {
    return labels.some((l) => FAIR.test(l)) ? "festivals" : labels.some((l) => OUTDOOR.test(l)) ? "outdoors" : "arts";
  }
  const hour = hourOf(start, allDay);
  if (hour >= 22 || hour < 4 || (hour >= 21 && !STAGE_ROOM.test(venue ?? ""))) return "nightlife";
  return "concerts";
}
