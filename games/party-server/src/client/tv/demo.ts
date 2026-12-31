// The lobby's own show: while people scan, the coach does each song's best-known moves in its costume,
// under its lights, and every so often points at the ticket. What's been asked for on the phones comes
// first. Plain sums on a clock, so the picture and the lobby's music (screen.ts) keep the same beat.
import type { Then } from "../coach/flow";
import type { Doing } from "../coach/moves";
import { signatureOf } from "../../shared/signature";
import { EXERCISES, HOT } from "../../shared/songs";

/** The lobby's tempo. */
export const LOBBY_BEAT_MS = 60_000 / 116;
/** An invitation, then this many songs, then an invitation again. */
const INVITE = 8;
const SONGS_BETWEEN = 2;
/** Beats a song gets: two for the costume to go round, two moves, a cheer. */
const EACH = 20;

/** The songs' order: the New Year's ones in their season, what everybody's dancing and the famous dances, everything else after. */
const NEW_YEAR = ["song-gong-xi-fa-cai", "song-hao-yun-lai", "song-huan-le-zhong-guo-nian", "song-bai-xin-nian", "song-celebration"];
const FAMOUS = [...HOT, EXERCISES[0]!, "song-gangnam-style", "song-ymca", EXERCISES[1]!, "song-hai-cao-wu", "song-macarena", EXERCISES[2]!, "song-gokuraku-jodo", "song-apt", "song-ketchup", "song-gee", "song-zui-xuan-min-zu-feng", "song-watch-me", "song-ai-ni", "song-cha-cha-slide", "song-cupid-shuffle"];

export function demoOrder(festive: boolean, wanted: readonly string[]): string[] {
  const rest: string[] = [];
  // (in season: a New Year song, then a famous dance, turn about)
  if (festive) for (let i = 0; i < Math.max(NEW_YEAR.length, FAMOUS.length); i++) rest.push(...[NEW_YEAR[i], FAMOUS[i]].filter((x): x is string => !!x));
  else rest.push(...FAMOUS);
  const first = wanted.filter((id) => signatureOf(id));
  return [...first, ...rest.filter((id) => !first.includes(id))];
}

export interface Demo {
  /** the song the coach shows, or null: it's asking people in */
  song: string | null;
  doing: Doing;
  p: number;
  beat: number;
  /** what the next beat brings, if it's something else */
  then: Then | null;
}

/** What the coach is doing `ms` into the lobby. */
export function demoAt(ms: number, order: readonly string[]): Demo {
  const beat = Math.max(0, ms / LOBBY_BEAT_MS);
  const next = Math.floor(beat) + 1;
  const { doing, p } = onBeat(next, order);
  return { ...onBeat(beat, order), then: { doing, p, in: next - beat } };
}

function onBeat(beat: number, order: readonly string[]): Omit<Demo, "then"> {
  const round = INVITE + SONGS_BETWEEN * EACH;
  const n = Math.floor(beat / round);
  const b = beat - n * round;
  if (b < INVITE || !order.length) return { song: null, doing: { kind: "invite" }, p: b % 2, beat };
  const k = Math.floor((b - INVITE) / EACH);
  const id = order[(n * SONGS_BETWEEN + k) % order.length]!;
  const at = (b - INVITE) % EACH;
  const sig = signatureOf(id)!;
  if (at < 2) return { song: id, doing: { kind: "clap" }, p: at % 1, beat };
  if (at < 18) return { song: id, doing: { kind: "move", id: sig.moves[at < 10 ? 0 : 1] }, p: (at - 2) % 8, beat };
  return { song: id, doing: { kind: "cheer" }, p: at % 2, beat };
}
