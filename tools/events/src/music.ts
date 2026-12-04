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
const STAGE_NAME = /\b(choirs?|chor(al|us|ale)|symphon(y|ic)|orchestras?|philharmonic|quartets?|chamber|recital|messiah|nutcracker|a ?cappella|opera|oratorio|cantata|ballet)\b/i;
/** A place for dancing, not for watching: a nightclub, a cabaret, a lounge, a supper club. */
const CLUB = /\b(night ?club|cabaret|club|lounge|supper ?club|disco(theque)?)\b|\bcelebrities\b|\bmansion\b/i;

/** The hour it starts in Vancouver ("2026-12-05T22:30:00-07:00" → 22); noon for a day with no time. */
function hourOf(start: string, allDay: boolean): number {
  return allDay || start.length < 13 ? 12 : Number(start.slice(11, 13));
}

/**
 * The category an event the sources call music is published in: a classical or choral one, or one
 * on a theatre's bill, 舞台演出; one at a club from 8 pm, or anywhere from 9 pm to 4 am, 电音夜店; the
 * rest 演唱会. Not music by its labels: the one it has. 求职就业 and 亲子家庭 stay.
 */
export function withMusic(category: Category | null, title: string, labels: readonly string[], venue: string | null, start: string, allDay = false): Category | null {
  if (category === "career" || category === "family" || !labels.some((l) => MUSIC.test(l))) return category;
  if (labels.some((l) => STAGE_LABEL.test(l)) || STAGE_NAME.test(title)) return "shows";
  const hour = hourOf(start, allDay);
  if ((CLUB.test(venue ?? "") && hour >= 20) || hour >= 21 || hour < 4) return "nightlife";
  return "concerts";
}
