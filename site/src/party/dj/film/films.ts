/**
 * Her films: which there are, and which one goes with the music now. Made by site/scripts/dj-dancer/film (README there), each
 * one dance (dances.ts) in one outfit, a loop of whole bars; played on the song's beat like the dances on the page.
 */
import { cutOf, DANCE_BEATS, danceRate, DANCER_DIR, DANCES, numberOf, type Look } from "../dancer/dances";
import { beatAt, ownBeats, ownBpm, placeAt } from "./beats";

export type FilmId = {
  id: string;
  dance: string;
  wears: string;
  looks: readonly Look[];
  /** slowly, for when no song plays */
  idle?: boolean;
  /** a dance only her films have (a real dancer's, made for her: scripts/dj-dancer/mocap/onto.py): the tempo they were cut on (her own: beats.ts) */
  bpm?: number;
  /**
   * A stretch of a longer dance, from 1 on: each goes on where the one before it stopped, hair and all, so they follow one
   * another with no cut to be seen, and none goes round (Dec 31; Steve: "感觉她的舞步不够真实…目前看起来还有点像ai": two seconds
   * of a dance, round and round for eight bars, was a good part of that). Eight bars long, or `beats`.
   */
  part?: number;
  beats?: number;
  /** One that goes round: how many beats a round is. She goes round twice at the most before the next dance. */
  loop?: number;
  /** Only made as a video (tape.ts): a browser that can't read one picture of a video at a time doesn't have it. */
  video?: true;
};
/** A longer dance's films in one outfit, one after another. */
const whole = (dance: string, wears: string, looks: readonly Look[], bpm: number, parts: number, beats: number): FilmId[] =>
  Array.from({ length: parts }, (_, k) => ({ id: `${dance}-${wears}-${k + 1}`, dance, wears, looks, bpm, part: k + 1, beats, video: true as const }));
/** The soft ones and the hard ones of the new clothes (WARDROBE below). */
const SOFT = ["slip", "ballet"] as const;
const HARD = ["mesh", "chain", "fringe"] as const;
export const FILMS: readonly FilmId[] = [
  { id: "silk-ballet", dance: "ballet3", wears: "silk-red", looks: ["sweet"], idle: true, loop: 8 },
  { id: "cloud-ballet", dance: "ballet3", wears: "cloud", looks: ["sweet"], loop: 8 },
  { id: "cloud-shenyun", dance: "shenyun5", wears: "cloud", looks: ["sweet"], loop: 16 },
  // (since Dec 31: real dancers' dances, whole stretches of them)
  { id: "sway-1", dance: "sway", wears: "party", looks: ["party"], bpm: 100, part: 1, beats: 16 },
  { id: "sway-2", dance: "sway", wears: "party", looks: ["party"], bpm: 100, part: 2, beats: 16 },
  { id: "party-samba", dance: "samba", wears: "party", looks: ["party"], loop: 12 },
  { id: "silly-1", dance: "silly", wears: "party", looks: ["party"], bpm: 104.4, part: 1, beats: 16 },
  { id: "silly-2", dance: "silly", wears: "party", looks: ["party"], bpm: 104.4, part: 2, beats: 16 },
  // (a cheerful song at 120 wants more than those: two of the club's, in what she wears to a party)
  { id: "cool-party-1", dance: "cool", wears: "party", looks: ["party"], bpm: 147.5, part: 1 },
  { id: "fierce-party-1", dance: "fierce", wears: "party", looks: ["party"], bpm: 153.5, part: 1, beats: 20 },
  { id: "fierce-party-2", dance: "fierce", wears: "party", looks: ["party"], bpm: 153.5, part: 2, beats: 20 },
  { id: "sway-qipao-1", dance: "sway", wears: "qipao", looks: ["party"], bpm: 100, part: 1, beats: 16 },
  { id: "sway-qipao-2", dance: "sway", wears: "qipao", looks: ["party"], bpm: 100, part: 2, beats: 16 },
  { id: "silly-qipao-1", dance: "silly", wears: "qipao", looks: ["party"], bpm: 104.4, part: 1, beats: 16 },
  { id: "silly-qipao-2", dance: "silly", wears: "qipao", looks: ["party"], bpm: 104.4, part: 2, beats: 16 },
  { id: "cool-qipao-1", dance: "cool", wears: "qipao", looks: ["party"], bpm: 147.5, part: 1 },
  { id: "fierce-qipao-1", dance: "fierce", wears: "qipao", looks: ["party"], bpm: 153.5, part: 1, beats: 20 },
  { id: "fierce-qipao-2", dance: "fierce", wears: "qipao", looks: ["party"], bpm: 153.5, part: 2, beats: 20 },
  { id: "calm-silk-1", dance: "calm", wears: "silk-red", looks: ["sweet"], bpm: 67, part: 1, beats: 8 },
  { id: "calm-silk-2", dance: "calm", wears: "silk-red", looks: ["sweet"], bpm: 67, part: 2, beats: 8 },
  { id: "calm-cloud-1", dance: "calm", wears: "cloud", looks: ["sweet"], bpm: 67, part: 1, beats: 8 },
  { id: "calm-cloud-2", dance: "calm", wears: "cloud", looks: ["sweet"], bpm: 67, part: 2, beats: 8 },
  { id: "tender-cloud-1", dance: "tender", wears: "cloud", looks: ["sweet"], bpm: 68.6, part: 1, beats: 8 },
  { id: "tender-cloud-2", dance: "tender", wears: "cloud", looks: ["sweet"], bpm: 68.6, part: 2, beats: 8 },
  { id: "tender-silk-1", dance: "tender", wears: "silk-red", looks: ["sweet"], bpm: 68.6, part: 1, beats: 8 },
  { id: "tender-silk-2", dance: "tender", wears: "silk-red", looks: ["sweet"], bpm: 68.6, part: 2, beats: 8 },
  { id: "sway-cloud-1", dance: "sway", wears: "cloud", looks: ["sweet"], bpm: 100, part: 1, beats: 16 },
  { id: "sway-cloud-2", dance: "sway", wears: "cloud", looks: ["sweet"], bpm: 100, part: 2, beats: 16 },
  // (an idol group's stage show, its middle dancer: only finished pictures of it may be here, LICENSES.md)
  { id: "idol-1", dance: "idol", wears: "club", looks: ["club"], bpm: 140, part: 1 },
  { id: "idol-2", dance: "idol", wears: "club", looks: ["club"], bpm: 140, part: 2 },
  { id: "idol-3", dance: "idol", wears: "club", looks: ["club"], bpm: 140, part: 3 },
  { id: "idol-4", dance: "idol", wears: "club", looks: ["club"], bpm: 140, part: 4 },
  // (another stretch of the same show)
  { id: "idolb-1", dance: "idolb", wears: "club", looks: ["club"], bpm: 140, part: 1 },
  { id: "idolb-2", dance: "idolb", wears: "club", looks: ["club"], bpm: 140, part: 2 },
  { id: "cool-1", dance: "cool", wears: "club", looks: ["club"], bpm: 147.5, part: 1 },
  { id: "fierce-1", dance: "fierce", wears: "club", looks: ["club"], bpm: 153.5, part: 1, beats: 20 },
  { id: "fierce-2", dance: "fierce", wears: "club", looks: ["club"], bpm: 153.5, part: 2, beats: 20 },
  // (Jan 1, Steve: "多设计中国网上比较火的几套纯欲风的服装，和西方性感裸露一点的衣服，和相衬的新舞蹈…可以让人物前进后退类似的": two slow ones and a runway she walks down to you and
  // back, a face of its own for each, in six new outfits. As video only: a quarter of the download, and a folder of pictures is big enough)
  ...SOFT.flatMap((w) => [...whole("melt", w, ["sweet"], 68.6, 3, 8), ...whole("calm", w, ["sweet"], 67, 2, 8)]),
  ...["slip", "ballet", "halter", "party"].flatMap((w) => [...whole("tease", w, ["party"], 113.5, 2, 16), ...whole("strut", w, ["party"], 109.1, 2, 16)]),
  ...whole("sway", "halter", ["party"], 100, 2, 16),
  ...HARD.flatMap((w) => [...whole("tease", w, ["party", "club"], 113.5, 2, 16), ...whole("strut", w, ["party", "club"], 109.1, 2, 16), ...whole("cool", w, ["club"], 147.5, 1, 32), ...whole("fierce", w, ["club"], 153.5, 2, 20)]),
  // (the stage show's third stretch: only finished pictures of it may be here, LICENSES.md)
  ...whole("idolc", "chain", ["club"], 140, 3, 32),
];
/**
 * She comes up to the glass, calls you with a finger, winks, blows a kiss and goes back (Jan 1, Steve: "感觉人物像是能走出屏幕撩你的感觉"). Not a dance to a song:
 * put in between two (DancerFilm.tsx), once a song by itself and when somebody at the table asks. One for each thing she wears; where there's none she changes for it.
 */
export const ACT_BPM = 109.1;
export const ACTS: readonly FilmId[] = ["slip", "ballet", "halter", "mesh", "chain", "fringe", "party"].map((w) => ({ id: `closer-${w}-1`, dance: "closer", wears: w, looks: [], bpm: ACT_BPM, part: 1, beats: 32, video: true }));
/** The kiss she blows you lands on the glass (Coach.tsx; the print: scripts/dj-dancer/kiss.py): the beat of her walk her hand leaves her lips on. */
export const KISS = { beat: 18.9, file: `${DANCER_DIR}/film/kiss.webp?v=1` } as const;
/** what she changes into for it: from a long gown, the leather, the qipao */
const FOR_IT: Record<string, string> = { "silk-red": "slip", cloud: "slip", club: "mesh", qipao: "halter" };
export const actIn = (wears: string): FilmId => ACTS.find((f) => f.wears === (FOR_IT[wears] ?? wears)) ?? ACTS[0];
/** How many of its beats go to one of a song's: her steps on the song's beats (or on every other one, or two to each) where that's near how fast she walked; else just as fast as she walked. */
export function actRate(bpm: number): number {
  for (const k of [1, 0.5, 2]) {
    const x = (bpm * k) / ACT_BPM;
    if (x > 0.82 && x < 1.2) return k;
  }
  return ACT_BPM / bpm;
}
/** Films still in the folder that no song has any more: what the small stand-in picture of a party is made of (DancerLoop.tsx). (The other five went on Jan 1, Steve: "删掉".) */
export const RETIRED: readonly string[] = ["party-rumba"];
/** Which making of the films this is, in their addresses (tests/dancer-film.test.ts says what to write when they've changed). */
export const FILMS_MADE = "b0aa4122";
export const filmFile = (id: string) => `${DANCER_DIR}/film/${id}.film?v=${FILMS_MADE}`;
/** The same film as one video track (tape.ts), and which making of those this is. */
export const TAPES_MADE = "939d3f2f";
export const tapeFile = (id: string) => `${DANCER_DIR}/film/tape/${id}.tape?v=${TAPES_MADE}`;
/** What she wears in the films for a cut of the figure drawn on the page (the song's: dances.ts outfitFor) no film of a dance is in; and for one that's only on video, where that can't be played. */
const WEARS: Record<string, string> = { gown: "silk-red", qipao: "silk-red", slip: "silk-red", ballet: "cloud", halter: "qipao", mesh: "club", chain: "party", fringe: "party" };
/**
 * What she wears, by what the music is like (Jan 1): the soft ones to a slow song or an easy one (milk-white satin with lace; a dancer's rose corset and a
 * skirt you see through; a halter of green brocade, the new Chinese way), the hard ones to a fast one (black mesh and bandage; silver chain; red stones with a
 * fringe), what she had before among them. One song, one outfit; `turn`: how many times the table has asked her to change.
 */
export const WARDROBE: Record<Look, readonly string[]> = {
  sweet: ["cloud", "slip", "silk-red", "ballet"],
  party: ["slip", "halter", "fringe", "party", "ballet", "chain", "qipao", "mesh"],
  club: ["mesh", "chain", "club", "fringe"],
};
export function wearFor(look: Look, song: string | null, turn = 0): string {
  const list = WARDROBE[look];
  return list[((song ? numberOf(song) : 0) + turn) % list.length];
}
/** A film's dance's own tempo: as she danced it, or as it was cut. */
const danceOf = (dance: string): { bpm: number; slow?: number } => {
  const own = FILMS.find((f) => f.dance === dance && f.bpm);
  return own ? { bpm: ownBpm(dance) ?? own.bpm! } : (DANCES.find((d) => d.id === dance) ?? { bpm: 120 });
};
export const filmBpm = (f: Pick<FilmId, "dance">) => danceOf(f.dance).bpm;

/**
 * Where she stands for a dance beside the video, metres to the right of her place (Jan 1). In these her arms go so far out that her fingers were off the
 * screen's left edge, in the slow ones up to two seconds in five; from here they're on it, and a little more of her other hand is behind the video, which
 * stands in front of her. One place for the whole dance: she'd slide on her feet otherwise. (scripts/dj-dancer/film/stand.py works them out.)
 */
const STAND: Readonly<Record<string, number>> = {
  "ballet3 silk-red": 0.09,
  "ballet3 cloud": 0.09,
  "shenyun5 cloud": 0.17,
  "calm cloud": 0.08,
  "tender cloud": 0.13,
  "tender silk-red": 0.13,
  "sway cloud": 0.18,
  "silly party": 0.03,
  "silly qipao": 0.03,
  "idol club": 0.1,
  "idolb club": 0.1,
  "idolc chain": 0.13,
  "melt slip": 0.12,
  "melt ballet": 0.12,
  "strut slip": 0.06,
  "strut ballet": 0.06,
  "strut halter": 0.06,
  "strut party": 0.06,
  "strut mesh": 0.06,
  "strut chain": 0.06,
  "strut fringe": 0.06,
};
export const standOf = (f: Pick<FilmId, "dance" | "wears">): number => STAND[`${f.dance} ${f.wears}`] ?? 0;
/** The dances and outfits that have such a place (the test looks that each is one of hers). */
export const STANDS: readonly string[] = Object.keys(STAND);

/** How a film's dance goes to a song (on its beats, or half-time), and how far from natural that is (0: as it was danced; a hurried one looks wrong long before a slow one does). */
export function filmRate(f: Pick<FilmId, "dance">, bpm: number): { rate: 1 | 0.5; off: number } {
  const d = danceOf(f.dance);
  const own = d.bpm;
  const t = Number.isFinite(bpm) && bpm > 40 ? bpm : 120;
  // (half-time and slower than danced as well: she'd stand about)
  const off = (r: number) => {
    const x = Math.log((t * r) / own);
    return x > 0 ? 3.5 * x : -x + (r === 1 ? 0 : 0.05);
  };
  const natural = danceRate(d, t);
  const rate = natural ?? (off(0.5) < off(1) ? 0.5 : 1);
  return { rate, off: natural === null ? off(rate) : 0 };
}
/** What she wears in the films for a song's outfit (as dances.ts has it): the cut itself, or what goes for it. */
const wearsFor = (outfit: string): string[] => {
  const cut = cutOf(outfit);
  return WEARS[cut] ? [cut, WEARS[cut]] : [cut];
};
/** How far from natural (filmRate) still looks fine: a gentle dance at two thirds of the speed it was danced at, or an eighth faster; a lively one, slowed that much, is in slow motion. */
const fineFor = (look: Look) => (look === "sweet" ? 0.45 : 0.35);
/**
 * The dances for a song at `bpm`, never one all song, and all of them in one outfit: she doesn't change in the middle of it.
 * What the song wears, if two of the look's dances that look fine at its tempo have been filmed in it; or else the outfit most
 * have. All of those that look fine, the nearest first (at a tempo fewer than two do, the nearest few).
 */
function dancesFor(look: Look, bpm: number, outfit: string, video: boolean): { dance: string; wears: string }[] {
  const mine = FILMS.filter((f) => f.looks.includes(look) && (video || !f.video));
  const all = [...new Set(mine.map((f) => f.dance))].map((dance) => ({ dance, ...filmRate({ dance }, bpm) })).sort((x, y) => x.off - y.off);
  // (a lively song isn't danced to at half its time where two dances go with it as it is; a slow one may be)
  const fine = fineFor(look);
  const whole = look === "sweet" ? [] : all.filter((x) => x.rate === 1 && x.off <= fine);
  const own = whole.length > 1 ? whole : all;
  const upTo = (list: typeof own) => Math.max(fine, (list[1]?.off ?? 0) + 0.1);
  const go = (list: typeof own) => list.filter((x) => x.off <= upTo(list) || list.length < 2);
  const inIt = (w: string) => own.filter((x) => mine.some((f) => f.dance === x.dance && f.wears === w));
  const most = [...new Set(mine.map((f) => f.wears))].sort((x, y) => go(inIt(y)).length - go(inIt(x)).length);
  for (const wears of [...wearsFor(outfit), ...most]) {
    const list = inIt(wears);
    if (list.length > 1 && list[1].off <= upTo(own)) return go(list).map(({ dance }) => ({ dance, wears }));
  }
  return go(own).map(({ dance }) => ({ dance, wears: mine.find((f) => f.dance === dance)!.wears }));
}
/** One turn of what she dances to a song: a dance (all its films, one after another), how it goes to the song, and how many of the song's beats it's on. */
type Turn = { films: readonly FilmId[]; rate: 1 | 0.5; beats: number };
/** Her turns over a song at `bpm`, one after another and round again: all of a longer dance, one that goes round twice at the most (and eight bars at the most); in what this song wears (`outfit`, as dances.ts has it) where it's been filmed in that. */
function turnsFor(look: Look, bpm: number, outfit: string, video: boolean): Turn[] {
  // (asked for every picture: worked out once for each song)
  const key = `${look} ${bpm} ${outfit} ${video}`;
  if (key !== lastTurns.key) lastTurns = { key, turns: workOut(look, bpm, outfit, video) };
  return lastTurns.turns;
}
let lastTurns: { key: string; turns: Turn[] } = { key: "", turns: [] };
function workOut(look: Look, bpm: number, outfit: string, video: boolean): Turn[] {
  return dancesFor(look, bpm, outfit, video).map(({ dance, wears }) => {
    const on = FILMS.filter((f) => f.dance === dance && f.wears === wears && f.looks.includes(look) && (video || !f.video));
    const { rate } = filmRate({ dance }, bpm);
    // (a longer dance's eight bars are eight of its own: half-time they take the song sixteen)
    if (on[0].part) return { films: [...on].sort((a, b) => a.part! - b.part!), rate, beats: ownBeats(dance, on.reduce((s, f) => s + longOf(f), 0)) / rate };
    const round = (on[0].loop ?? DANCE_BEATS) / rate;
    return { films: [on[0]], rate, beats: round * Math.max(1, Math.min(2, Math.floor(DANCE_BEATS / round))) };
  });
}
/** How long a film of a longer dance is, in the beats it was cut on. */
const longOf = (f: FilmId) => f.beats ?? DANCE_BEATS;
/**
 * What's on at beat `b` of a song at `bpm`: the film, how far into it she is (in the beats it was cut on: her own beats are on the song's, beats.ts), how
 * many of the song's beats are left of it, and the one after it. `first`: which of her dances this song starts with (any number: another for another song).
 * `video`: whether the ones made as video can be played here (tape.ts).
 */
export function filmOn(b: number, look: Look, bpm: number, outfit = "", first = 0, video = true): { film: FilmId; beat: number; left: number; next: FilmId } | null {
  const turns = turnsFor(look, bpm, outfit, video);
  if (!turns.length) return null;
  const from = ((Math.floor(first) % turns.length) + turns.length) % turns.length;
  const turn = (i: number) => turns[(from + i) % turns.length];
  const whole = turns.reduce((s, t) => s + t.beats, 0);
  let at = ((b % whole) + whole) % whole;
  let i = 0;
  while (i < turns.length - 1 && at >= turn(i).beats) at -= turn(i++).beats;
  const { films, rate, beats } = turn(i);
  const [one] = films;
  const next = turn(i + 1).films[0];
  const place = placeAt(one.dance, at * rate, one.bpm ?? 0);
  // (one that goes round: before its first beat she's at the end of a round, and there's no join to be seen)
  if (!one.part) return { film: one, beat: place < 0 ? place + (one.loop ?? DANCE_BEATS) : place, left: beats - at, next };
  // (a longer dance: which of its films she's in, and from which beat of the song she's in the one after)
  let k = 0;
  let start = 0;
  while (k < films.length - 1 && place > start + longOf(films[k]) - 1e-6) start += longOf(films[k++]);
  const last = k === films.length - 1;
  return { film: films[k], beat: Math.max(0, place - start), left: last ? beats - at : beatAt(one.dance, start + longOf(films[k]), one.bpm ?? 0) / rate - at, next: last ? next : films[k + 1] };
}
/** Whether `b` goes on where `a` stopped: the same dance's next eight bars. */
export const goesOn = (a: FilmId, b: FilmId) => a.dance === b.dance && a.wears === b.wears && !!a.part && b.part === a.part + 1;
/** The film on beat `b` of a song at `bpm`. */
export const filmAt = (b: number, look: Look, bpm: number, outfit = "", first = 0, video = true): FilmId | null => filmOn(b, look, bpm, outfit, first, video)?.film ?? null;
/** No song: she goes slowly, at her own tempo. */
export const idleFilm = (): FilmId | null => FILMS.find((f) => f.idle) ?? null;
