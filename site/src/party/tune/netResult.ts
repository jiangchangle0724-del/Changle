/** A finished game at a table of phones, for the last screen, the poster and the TV's podium. */
import { themeBy } from "../../data/ourThemes";
import type { Rec } from "../../data/records";
import type { SeatView, TuneView } from "../../shared/protocol";
import { under, type Said } from "./letters";
import type { Look } from "./looks";
import { challengeFrom } from "./challenge";
import type { Result } from "./result";
import { specialBy, specialName } from "./specials";

export function netResult(v: TuneView, rec: Rec, playing: SeatView[], looks: Map<string, Look>, zh: boolean, say: (id: number, t: string) => Said): Result {
  const special = v.pool.startsWith("@") ? specialBy(v.pool.slice(1)) : null;
  const people = playing.map((s) => ({ id: s.id, name: s.name, look: looks.get(s.id)!, score: v.scores[s.id] ?? 0 })).sort((a, b) => b.score - a.score);
  const got = (pts: Record<string, number>) =>
    Object.entries(pts)
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([id, n]) => ({ id, pts: Math.min(3, n) }));
  const log = v.log ?? [];
  return {
    rec,
    title: special && rec.id === "singer" ? specialName(special, zh) : zh ? rec.zh : rec.en,
    people,
    solo: false,
    songs: log.flatMap((r, i) => {
      const c = v.cards?.[i];
      if (!c) return [];
      const said = say(c.id, c.t);
      return [{ key: `${r.id}-${i}`, t: said.t, by: under(said, zh ? c.a : c.ae), art: c.art, link: c.url, got: got(r.pts), from: r.by, saw: r.saw }];
    }),
    worth: log.map((r) => ({ got: got(r.pts) })),
    day: "",
    ours: v.ours ? { theme: themeBy(v.ours.theme) } : undefined,
    challenge: people.length && log.length && !v.ours ? challengeFrom({ pool: v.pool, hard: v.hard, snap: v.snap, seed: v.seed }, people[0], log) : null,
  };
}
