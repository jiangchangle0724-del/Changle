/**
 * 木头人蹦迪 · what one round is (Dec 21): the song, when it cuts, and the round's trick. The rooms
 * server plans every round of an online game with this, and the one-phone game plans its own, so both
 * play by the same rules.
 *
 * A first-timer only has to know one thing: the music stops, don't move. So round 1 is just that, and
 * each round after it brings one new trick, the ones switched on in this order; once they've all been
 * seen, they come up at random:
 * - pose (定格造型): strike the pose on the screen when it cuts.
 * - slow (慢动作): for a few bars the music runs at half speed; dance slowly.
 * - fake (假停): the music drops out for a moment and comes straight back. Nobody is judged.
 * The hold gets longer as the game goes on, so a floor of good statues still comes to an end.
 */
import { CNY } from "../../dj/midnight";

export type Trick = "pose" | "slow" | "fake";
export type Tricks = { poses: boolean; slowmo: boolean; fakes: boolean };

/** What kind of music a song is: the settings sort them by it, and a new song is always another kind than the last. */
export const SONG_KINDS = ["classic", "guofeng", "party", "club", "holiday"] as const;
export type SongKind = (typeof SONG_KINDS)[number];

/**
 * The songs, with their tempo. Twenty were arranged and mixed for this game (Dec 23, scripts/freeze_songs;
 * the phones have them as recordings, party/freeze/tape.ts), the nine of the club are played live from
 * lib/nightset.ts and lib/music.ts. The test checks the phones have each at the tempo given here.
 * `season`: comes up in a mix only around then (anyone can choose it all year). `groove`: what a page
 * opened before Dec 21 plays instead.
 */
export const FREEZE_SONGS: { id: string; bpm: number; kind: SongKind; season?: Season; groove?: string }[] = [
  { id: "turkish", bpm: 128, kind: "classic" },
  { id: "cancan", bpm: 148, kind: "classic" },
  { id: "swans", bpm: 112, kind: "classic" },
  { id: "carmen", bpm: 98, kind: "classic" },
  { id: "king", bpm: 132, kind: "classic" },
  { id: "gallop", bpm: 144, kind: "classic" },
  { id: "bumblebee", bpm: 172, kind: "classic" },
  { id: "joy", bpm: 130, kind: "classic" },
  { id: "jasmine", bpm: 104, kind: "guofeng" },
  { id: "tigers", bpm: 138, kind: "guofeng" },
  { id: "square", bpm: 130, kind: "guofeng" },
  { id: "jig", bpm: 126, kind: "party" },
  { id: "shanty", bpm: 112, kind: "party" },
  { id: "bhangra", bpm: 104, kind: "party" },
  { id: "samba", bpm: 124, kind: "party" },
  { id: "phonk", bpm: 130, kind: "party" },
  { id: "pixel", bpm: 150, kind: "party" },
  { id: "rooftop", bpm: 124, kind: "club", groove: "house" },
  { id: "mirror-ball", bpm: 118, kind: "club", groove: "disco" },
  { id: "neon", bpm: 126, kind: "club", groove: "electro" },
  { id: "groove-machine", bpm: 112, kind: "club", groove: "funk" },
  { id: "east-wind", bpm: 120, kind: "club", groove: "disco" },
  { id: "lagos-nights", bpm: 106, kind: "club", groove: "funk" },
  { id: "fiesta", bpm: 95, kind: "club", groove: "hiphop" },
  { id: "night-bus", bpm: 132, kind: "club", groove: "electro" },
  { id: "hiphop", bpm: 90, kind: "club", groove: "hiphop" },
  { id: "jingle", bpm: 116, kind: "holiday", season: "xmas" },
  { id: "bells", bpm: 118, kind: "holiday", season: "xmas" },
  { id: "newyear", bpm: 128, kind: "holiday", season: "year" },
];
const songOf = (id: string | null | undefined) => FREEZE_SONGS.find((s) => s.id === id);
export const songBpm = (id: string) => songOf(id)?.bpm ?? 120;

/** Christmas: December up to the 26th. The new year: around January 1, and from two weeks before 春节 to the Lantern Festival. */
export type Season = "xmas" | "year";
export function inSeason(season: Season, now: Date): boolean {
  const [m, d] = [now.getMonth(), now.getDate()];
  if (season === "xmas") return m === 11 && d <= 26;
  if ((m === 11 && d >= 27) || (m === 0 && d <= 3)) return true;
  return CNY.some(([y, mm, dd]) => {
    const days = Math.round((Date.UTC(now.getFullYear(), m, d) - Date.UTC(y, mm - 1, dd)) / 86_400_000);
    return days >= -15 && days <= 14;
  });
}

/**
 * What a page that doesn't know a song yet plays in its place, so that a table's phones stay together:
 * the nearest in tempo of the nine it has (a page opened before Dec 23), and that one's groove (before Dec 21).
 */
export function olden(id: string): { song: string; groove: string } {
  const bpm = songBpm(id);
  const s = songOf(id)?.groove ? songOf(id)! : FREEZE_SONGS.filter((x) => x.groove).reduce((a, b) => (Math.abs(b.bpm - bpm) < Math.abs(a.bpm - bpm) ? b : a));
  return { song: s.id, groove: s.groove! };
}

/** What can be asked for: everything mixed, one kind of music, or one song all night. */
export const musicOk = (m: unknown): m is string => typeof m === "string" && (m === "mix" || (SONG_KINDS as readonly string[]).includes(m) || !!songOf(m));

/**
 * The next song. `music`: what was asked for; `heard`: what has been played, the last one last. No song
 * comes back before half of the others have had their turn, and in a mix each new one is another kind of
 * music than the last.
 */
export function drawSong(music: string, heard: string[], now: Date, int: (n: number) => number): string {
  if (songOf(music)) return music;
  const all = FREEZE_SONGS.filter((s) => ((SONG_KINDS as readonly string[]).includes(music) ? s.kind === music : !s.season || inSeason(s.season, now)));
  const lately = heard.filter((id) => all.some((s) => s.id === id)).slice(-Math.floor(all.length / 2));
  const left = all.filter((s) => !lately.includes(s.id));
  const last = songOf(heard[heard.length - 1])?.kind;
  const kinds = [...new Set(left.map((s) => s.kind))];
  const others = kinds.filter((k) => k !== last);
  const from = others.length ? others : kinds;
  const kind = from[int(from.length)];
  const shelf = left.filter((s) => s.kind === kind);
  return shelf[int(shelf.length)].id;
}

/** The song of the round after this one: the same for two rounds, then a new one. */
export const songAfter = (round: number, song: string, music: string, heard: string[], now: Date, int: (n: number) => number) => (round % 2 === 1 ? song : drawSong(music, heard, now, int));

/**
 * Which of a recording's sections a round starts on (they're at its bar lines, each opening on a tune):
 * the same on every phone, and another one when the song comes round again.
 */
export const sectionOf = (round: number, sections: number) => (sections > 3 ? [0, 1, 2, 3] : sections > 2 ? [0, 1, 2, 1] : sections > 1 ? [0, 1, 0, 1] : [0, 0, 0, 0])[Math.max(0, round - 1) % 4];

/** how many poses the phones can draw (site/src/party/freeze/poses.tsx POSES) */
export const POSE_COUNT = 12;

/** A round, in ms from its first beat (0: it has none). */
export type Plan = {
  song: string;
  /** an index into the phones' POSES, -1 for none */
  pose: number;
  /** the trick this round is the first to use, to be told about */
  fresh: Trick | null;
  stop: number;
  slowAt: number;
  slowEnd: number;
  fakeAt: number;
  fakeEnd: number;
  /** how long everyone holds */
  hold: number;
};

/** The tricks that are on, in the order they're introduced. */
export const tricksOn = (t: Tricks): Trick[] => [t.poses && "pose", t.slowmo && "slow", t.fakes && "fake"].filter((x): x is Trick => !!x);

/** `int(n)`: a random whole number from 0 up to n (not n); `song`: this round's (songAfter). */
export function planRound(round: number, tricks: Tricks, was: { pose: number }, int: (n: number) => number, song: string): Plan {
  const all = tricksOn(tricks);
  const fresh = round >= 2 ? (all[round - 2] ?? null) : null;
  const known = all.slice(0, Math.max(0, round - 1));

  const beat = 60000 / songBpm(song);
  const bar = 4 * beat;

  const plan: Plan = { song, pose: -1, fresh, stop: round <= 1 ? 8000 + int(6000) : 6500 + int(9500), slowAt: 0, slowEnd: 0, fakeAt: 0, fakeEnd: 0, hold: Math.min(6200, 3600 + 300 * Math.max(0, round - 1)) };

  // a new pose each round, never the same twice running
  if (known.includes("pose")) plan.pose = was.pose < 0 ? int(POSE_COUNT) : (was.pose + 1 + int(POSE_COUNT - 1)) % POSE_COUNT;

  const roll = int(100);
  const slow = known.includes("slow") && (fresh === "slow" || (!fresh && roll < 42));
  const fake = !slow && known.includes("fake") && (fresh === "fake" || (!fresh && roll >= 42 && roll < 86));
  if (slow) {
    // after two or three bars, two or three bars of music at half speed (twice as long), on the bar lines
    plan.slowAt = (2 + int(2)) * bar;
    plan.slowEnd = plan.slowAt + (2 + int(2)) * 2 * bar;
    // the cut lands in the slow part half the time, else a few seconds after it
    plan.stop = Math.max(6500, int(2) === 0 ? plan.slowAt + 2500 + int(Math.max(1, Math.floor(plan.slowEnd - plan.slowAt - 3000))) : plan.slowEnd + 2000 + int(5000));
  } else if (fake) {
    // on a bar line, for two or three beats: long enough to freeze, too short to be sure
    plan.fakeAt = (2 + int(3)) * bar;
    plan.fakeEnd = plan.fakeAt + (beat < 510 ? 3 : 2) * beat;
    plan.stop = Math.max(6500, plan.fakeEnd + 2400 + int(6000));
  }
  return plan;
}
