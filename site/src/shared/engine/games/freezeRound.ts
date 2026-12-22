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
export type Trick = "pose" | "slow" | "fake";
export type Tricks = { poses: boolean; slowmo: boolean; fakes: boolean };

/**
 * The songs, with their tempo (the phones play them from lib/nightset.ts and lib/music.ts; the test
 * checks they agree) and the old groove a page opened before Dec 21 plays instead.
 */
export const FREEZE_SONGS: { id: string; bpm: number; old: string }[] = [
  { id: "rooftop", bpm: 124, old: "house" },
  { id: "mirror-ball", bpm: 118, old: "disco" },
  { id: "neon", bpm: 126, old: "electro" },
  { id: "groove-machine", bpm: 112, old: "funk" },
  { id: "east-wind", bpm: 120, old: "disco" },
  { id: "lagos-nights", bpm: 106, old: "funk" },
  { id: "fiesta", bpm: 95, old: "hiphop" },
  { id: "night-bus", bpm: 132, old: "electro" },
  { id: "hiphop", bpm: 90, old: "hiphop" },
];
export const songBpm = (id: string) => FREEZE_SONGS.find((s) => s.id === id)?.bpm ?? 120;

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

/** `int(n)`: a random whole number from 0 up to n (not n); `song`: always this one, or a mix. */
export function planRound(round: number, tricks: Tricks, was: { song: string | null; pose: number }, int: (n: number) => number, song?: string): Plan {
  const all = tricksOn(tricks);
  const fresh = round >= 2 ? (all[round - 2] ?? null) : null;
  const known = all.slice(0, Math.max(0, round - 1));

  // a new song every other round
  const at = FREEZE_SONGS.findIndex((s) => s.id === was.song);
  const next = song && FREEZE_SONGS.some((s) => s.id === song) ? song : at < 0 ? FREEZE_SONGS[int(FREEZE_SONGS.length)].id : round % 2 === 1 ? FREEZE_SONGS[(at + 1 + int(FREEZE_SONGS.length - 1)) % FREEZE_SONGS.length].id : FREEZE_SONGS[at].id;
  const beat = 60000 / songBpm(next);
  const bar = 4 * beat;

  const plan: Plan = { song: next, pose: -1, fresh, stop: round <= 1 ? 8000 + int(6000) : 6500 + int(9500), slowAt: 0, slowEnd: 0, fakeAt: 0, fakeEnd: 0, hold: Math.min(6200, 3600 + 300 * Math.max(0, round - 1)) };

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
    plan.stop = int(2) === 0 ? plan.slowAt + 2500 + int(Math.max(1, Math.floor(plan.slowEnd - plan.slowAt - 3000))) : plan.slowEnd + 2000 + int(5000);
  } else if (fake) {
    // on a bar line, for two or three beats: long enough to freeze, too short to be sure
    plan.fakeAt = (2 + int(3)) * bar;
    plan.fakeEnd = plan.fakeAt + (beat < 510 ? 3 : 2) * beat;
    plan.stop = plan.fakeEnd + 2400 + int(6000);
  }
  return plan;
}
