/**
 * 木头人蹦迪 · the film of the night (Dec 24), as a list of moments. It opens on the floor already turned
 * to wood (the first picture is what a chat shows before anyone taps it), they burst out of it on the
 * first beat, it cuts, they strike what the wall asks for, whoever moved goes over; once more; and the
 * winner in gold with the address under them. A quarter of a minute, upright. Nothing of the page in
 * here, so the tests can read it.
 */
import { songBpm } from "../../../shared/engine/games/freezeRound";

/** One round as it's remembered: what played, what was asked for, who moved (ids) and who was out already. */
export type Take = { round: number; song: string; pose: number; moved: string[]; out: string[] };

/** All in seconds. */
export type Part =
  /** wood, and the title over it; cracking towards the end */
  | { k: "open"; at: number; end: number; take: Take }
  /** the music, from its first beat at `at` to the cut */
  | { k: "dance"; at: number; end: number; take: Take }
  /** cut at `at`; whoever moved goes over at `falls` */
  | { k: "freeze"; at: number; end: number; falls: number; take: Take }
  /** the winner turns to gold; at `music` the last song comes back, and the card with the address is up from `card` */
  | { k: "end"; at: number; end: number; card: number; music: number; song: string; round: number };
export type Script = { parts: Part[]; secs: number };

const OPEN_S = 1.5;
/** the wood runs over the floor, the camera comes round again: then they're pushed over */
const LOOK_S = 1.65;
const FALL_S = 1.35;
const STILL_S = 2.4;
const END_S = 5;

/** The two rounds worth seeing again: the last (it decided it), and before it the one with the most of them going over, better with a pose to strike. */
export function takesFor(takes: Take[]): Take[] {
  if (takes.length < 2) return takes;
  const last = takes[takes.length - 1];
  const worth = (t: Take) => t.moved.length * 2 + (t.pose >= 0 ? 1.5 : 0) - (t.pose >= 0 && t.pose === last.pose ? 2 : 0) - t.out.length * 0.2;
  return [takes.slice(0, -1).reduce((a, b) => (worth(b) > worth(a) ? b : a)), last];
}

/** The whole beats of a song that come nearest to `secs`: by the bar for a quick one, by half a bar for a slow one. */
export function beatsIn(song: string, secs: number): number {
  const beat = 60 / songBpm(song);
  const by = beat < 0.48 ? 4 : 2;
  return Math.max(by, Math.round(secs / beat / by) * by) * beat;
}

export function filmScript(all: Take[]): Script {
  const takes = takesFor(all);
  const last = takes[takes.length - 1];
  // (striking something, if there's anything they had to strike)
  const parts: Part[] = [{ k: "open", at: 0, end: OPEN_S, take: { ...takes[0], pose: (takes.find((t) => t.pose >= 0) ?? takes[0]).pose } }];
  let t = OPEN_S;
  takes.forEach((take, i) => {
    const cut = t + beatsIn(take.song, i ? 3.1 : 2.8);
    parts.push({ k: "dance", at: t, end: cut, take });
    t = cut + (take.moved.length ? LOOK_S + FALL_S : STILL_S);
    parts.push({ k: "freeze", at: cut, end: t, falls: cut + LOOK_S, take });
  });
  parts.push({ k: "end", at: t, end: t + END_S, card: t + 1, music: t + 1.7, song: last.song, round: last.round });
  return { parts, secs: t + END_S };
}

/** What's on at `t` seconds. */
export const partAt = (s: Script, t: number): Part => s.parts.find((p) => t < p.end) ?? s.parts[s.parts.length - 1];
