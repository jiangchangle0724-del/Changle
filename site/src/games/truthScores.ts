/**
 * What a game of truth or dare comes to: the totals, who earned a title, and a line for everyone (nobody goes home
 * without one). Read by the recap in the sheet (TruthRecap.tsx) and by the finale (TruthFinale.tsx).
 */
import type { T } from "../i18n";
import type { TruthTally } from "../shared/protocol";

/** Somebody's game: picked by the bottle, truths told, dares done, whispers answered, named in one, penalties. */
export type Score = { id: string; picked: number; t: number; d: number; s: number; n: number; p: number };

export function scoresOf(ids: readonly string[], picked: Record<string, number>, tally: Record<string, TruthTally>): Score[] {
  return ids.map((id) => {
    const x = tally[id] ?? {};
    return { id, picked: picked[id] ?? 0, t: x.t ?? 0, d: x.d ?? 0, s: x.s ?? 0, n: x.n ?? 0, p: x.p ?? 0 };
  });
}

const times = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
export type AwardKey = "t" | "d" | "n" | "p" | "picked";
export type Award = { key: AwardKey; title: T; /** what for */ says: (n: number) => T };

export const AWARDS: Record<AwardKey, Award> = {
  picked: { key: "picked", title: { zh: "瓶子最爱", en: "The bottle's favourite" }, says: (n) => ({ zh: `被抽中 ${n} 次`, en: `picked ${times(n, "time", "times")}` }) },
  t: { key: "t", title: { zh: "最老实", en: "Most honest" }, says: (n) => ({ zh: `答了 ${n} 个真心话`, en: times(n, "truth answered", "truths answered") }) },
  d: { key: "d", title: { zh: "胆子最大", en: "The bravest" }, says: (n) => ({ zh: `做了 ${n} 个大冒险`, en: times(n, "dare done", "dares done") }) },
  n: { key: "n", title: { zh: "全场焦点", en: "Everyone's focus" }, says: (n) => ({ zh: `悄悄话里被点名 ${n} 次`, en: `named in ${times(n, "whisper", "whispers")}` }) },
  p: { key: "p", title: { zh: "认罚最多", en: "Most penalties" }, says: (n) => ({ zh: `认罚 ${n} 次`, en: times(n, "penalty", "penalties") }) },
};

export type Won = { award: Award; n: number; who: string[] };
/** Who has each title, in the order given; one everybody shares says nothing, and nobody gets it. */
export function winners(scores: readonly Score[], order: readonly AwardKey[] = ["picked", "t", "d", "n", "p"]): Won[] {
  return order.flatMap((key) => {
    const n = Math.max(0, ...scores.map((s) => s[key]));
    const who = n > 0 ? scores.filter((s) => s[key] === n).map((s) => s.id) : [];
    return who.length && who.length < Math.max(2, scores.length) ? [{ award: AWARDS[key], n, who }] : [];
  });
}
/**
 * The ones the light goes looking for, the bottle's own last. More than three with the same title is a crowd; the
 * bottle's may be five, since it picks everybody about as often (truthFair.ts) and the end mustn't go without it.
 */
export const shown = (scores: readonly Score[]) => winners(scores, ["t", "d", "n", "p", "picked"]).filter((w) => w.who.length <= (w.award.key === "picked" ? 5 : 3));

/** For whoever has no title: what else there is to say about them. */
const ELSE: [T, (s: Score, all: readonly Score[]) => boolean][] = [
  [{ zh: "瓶子没找到 TA", en: "The bottle never found them" }, (s) => !s.picked],
  [{ zh: "守得住秘密", en: "Keeps a secret" }, (s) => s.s > 1],
  [{ zh: "从不认罚", en: "Never took a penalty" }, (s) => s.picked > 1 && !s.p],
  [{ zh: "漏网之鱼", en: "Nearly got away" }, (s, all) => all.every((x) => x.picked >= s.picked) && all.some((x) => x.picked > s.picked)],
  [{ zh: "只说真话", en: "Truths only" }, (s) => s.t > 0 && !s.d],
  [{ zh: "只管动手", en: "Dares only" }, (s) => s.d > 0 && !s.t],
  [{ zh: "能说能做", en: "Said it and did it" }, (s) => s.t > 0 && s.d > 0],
];
const PLAIN: T = { zh: "陪玩到底", en: "Here to the end" };

/** Everyone by how often the bottle picked them, each with their title(s): the ones they won, else a line of their own. */
export function board(scores: readonly Score[]): (Score & { titles: T[]; won: boolean })[] {
  const won = winners(scores);
  return scores
    .map((s) => {
      const titles = won.filter((w) => w.who.includes(s.id)).map((w) => w.award.title);
      return { ...s, titles: titles.length ? titles : [ELSE.find(([, is]) => is(s, scores))?.[0] ?? PLAIN], won: titles.length > 0 };
    })
    .sort((a, b) => b.picked - a.picked || b.t + b.d - (a.t + a.d) || b.p - a.p);
}

/** The whole table's game in numbers. */
export function totals(scores: readonly Score[]) {
  const sum = (key: keyof Omit<Score, "id">) => scores.reduce((n, s) => n + s[key], 0);
  return { spins: sum("picked"), t: sum("t"), d: sum("d"), s: sum("s"), p: sum("p") };
}
