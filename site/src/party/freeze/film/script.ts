/**
 * 木头人蹦迪 · the film of the night (Dec 24), as a list of moments. It opens on everything already turned
 * to wood (the first picture is what a chat shows before anyone taps it), the music breaks it, it cuts,
 * they strike what the wall asks for, whoever moved goes over; once more; and the winner in gold with
 * the address under them. Twenty seconds, upright. Danced by the 团子 (stage.ts), or, where the phone was
 * the judge, by the people themselves as its camera had them (shoot.ts, footage.ts). Nothing of the page in
 * here, so the tests can read it.
 */
import { songBpm } from "../../../shared/engine/games/freezeRound";
import type { Clip } from "./shoot";

/** One round as it's remembered: what played, what was asked for, who moved (ids) and who was out already. */
export type Take = { round: number; song: string; pose: number; moved: string[]; out: string[] };

/** All in seconds. `from`: where in the camera's clip of the round it begins (none: the 团子 dance it). */
export type Part =
  /** wood, and the title over it; cracking towards the end */
  | { k: "open"; at: number; end: number; take: Take; from?: number }
  /** the music, from its first beat at `at` (the camera's: from wherever it had got to) to the cut */
  | { k: "dance"; at: number; end: number; take: Take; from?: number }
  /** cut at `at`; whoever moved goes over, or comes out of the wood, at `falls`; `skip`: that long into it, this much of the clip is left out (nobody moves) */
  | { k: "freeze"; at: number; end: number; falls: number; take: Take; from?: number; skip?: { at: number; by: number } }
  /** the winner turns to gold; at `music` the last song comes back, and the card with the address is up from `card` */
  | { k: "end"; at: number; end: number; card: number; music: number; song: string; round: number };
export type Script = { parts: Part[]; secs: number };

const OPEN_S = 1.5;
/** the wood runs over the floor, the camera comes round again: then they're pushed over */
const LOOK_S = 1.65;
const FALL_S = 1.35;
const STILL_S = 2.4;
const END_S = 5;
/** real people: how much of the dancing, the shortest hold, how long after somebody moved, and how long before it a hold that drags on is taken up again */
const LIVE_S = 2.7;
const HOLD_S = 2.6;
const AFTER_S = 1.7;
const AHEAD_S = 0.9;

/** The two rounds worth seeing again: the last (it decided it), and before it the one with the most of them going over, better with a pose to strike. */
export function takesFor(takes: Take[]): Take[] {
  if (takes.length < 2) return takes;
  const last = takes[takes.length - 1];
  const worth = (t: Take) => t.moved.length * 2 + (t.pose >= 0 ? 1.5 : 0) - (t.pose >= 0 && t.pose === last.pose ? 2 : 0) - t.out.length * 0.2;
  return [takes.slice(0, -1).reduce((a, b) => (worth(b) > worth(a) ? b : a)), last];
}

/** The rounds whose clips are still worth their room: the ones a film would have in it now. */
export function clipsToKeep(all: Take[], has: (round: number) => boolean): Set<number> {
  return new Set(takesFor(all.filter((t) => has(t.round))).map((t) => t.round));
}

/** The whole beats of a song that come nearest to `secs`: by the bar for a quick one, by half a bar for a slow one. */
export function beatsIn(song: string, secs: number): number {
  const beat = 60 / songBpm(song);
  const by = beat < 0.48 ? 4 : 2;
  return Math.max(by, Math.round(secs / beat / by) * by) * beat;
}

/** `clips`: what the camera had of each round, by its number (then it's a film of those, and only of those). */
export function filmScript(all: Take[], clips?: Map<number, Pick<Clip, "cut" | "secs" | "movers">>): Script {
  const takes = takesFor(clips?.size ? all.filter((t) => clips.has(t.round)) : all);
  const last = takes[takes.length - 1];
  const parts: Part[] = [];
  let t = OPEN_S;
  if (clips?.size) {
    // (it opens on the end of the hold with the most to see: everyone carved, and whoever moved in the flesh)
    const best = takes.reduce((a, b) => ((clips.get(b.round)!.movers.length || b.moved.length) > (clips.get(a.round)!.movers.length || a.moved.length) ? b : a));
    parts.push({ k: "open", at: 0, end: OPEN_S, take: best, from: clips.get(best.round)!.secs + 0.02 });
    for (const take of takes) {
      const clip = clips.get(take.round)!;
      const before = Math.min(clip.cut, LIVE_S);
      if (before > 0.6) {
        parts.push({ k: "dance", at: t, end: t + before, take, from: clip.cut - before });
        t += before;
      }
      const hold = clip.secs - clip.cut;
      const first = clip.movers.length ? Math.min(...clip.movers.map((m) => m.at)) : null;
      // (nobody moves for a while: that part is left out, and nobody can tell)
      const skip = first !== null && first > LOOK_S + AHEAD_S + 0.4 ? { at: LOOK_S, by: first - AHEAD_S - LOOK_S } : undefined;
      const long = Math.max(0.5, Math.min(hold - (skip?.by ?? 0), first === null ? (take.moved.length ? HOLD_S + 0.4 : HOLD_S) : Math.max(HOLD_S, first - (skip?.by ?? 0) + AFTER_S)));
      parts.push({ k: "freeze", at: t, end: t + long, falls: t + (first === null ? long - 1.3 : first - (skip?.by ?? 0)), take, from: clip.cut, skip });
      t += long;
    }
  } else {
    // (striking something, if there's anything they had to strike)
    parts.push({ k: "open", at: 0, end: OPEN_S, take: { ...takes[0], pose: (takes.find((x) => x.pose >= 0) ?? takes[0]).pose } });
    takes.forEach((take, i) => {
      const cut = t + beatsIn(take.song, i ? 3.1 : 2.8);
      parts.push({ k: "dance", at: t, end: cut, take });
      t = cut + (take.moved.length ? LOOK_S + FALL_S : STILL_S);
      parts.push({ k: "freeze", at: cut, end: t, falls: cut + LOOK_S, take });
    });
  }
  parts.push({ k: "end", at: t, end: t + END_S, card: t + 1, music: t + 1.7, song: last.song, round: last.round });
  return { parts, secs: t + END_S };
}

/** What's on at `t` seconds. */
export const partAt = (s: Script, t: number): Part => s.parts.find((p) => t < p.end) ?? s.parts[s.parts.length - 1];

/** Where in the camera's clip the moment `t` of a part is. */
export function clipTime(p: Part, t: number): number {
  if (p.k === "end" || p.from === undefined) return 0;
  // (it opens on one picture)
  if (p.k === "open") return p.from;
  const u = t - p.at;
  return p.from + u + (p.k === "freeze" && p.skip && u >= p.skip.at ? p.skip.by : 0);
}
