import type { T } from "../../i18n";
import type { DrawAward } from "../../shared/protocol";

/** An award's name and what it's for, in the reader's language. (In English it can follow a name: Mia got "Cat" in 3s.) */
export function awardText(a: DrawAward, zh: boolean): { title: string; why: string } {
  const n = a.n ?? 0;
  switch (a.id) {
    case "artist":
      return zh ? { title: "神笔马良", why: `画被猜中 ${n} 次` } : { title: "Master artist", why: `Got guessed right ${n === 1 ? "once" : `${n} times`}` };
    case "eye":
      return zh ? { title: "火眼金睛", why: `${n} 次第一个猜中` } : { title: "Sharpest eye", why: `Was first to get it ${n === 1 ? "once" : `${n} times`}` };
    case "fast":
      return zh ? { title: "闪电手", why: `${n} 秒猜中「${a.word?.zh ?? ""}」` } : { title: "Quickest guess", why: `Got "${a.word?.en ?? ""}" in ${n}s` };
    case "close":
      return zh ? { title: "差一点先生", why: `${n} 次差一点` } : { title: "So close", why: `Was nearly right ${n === 1 ? "once" : `${n} times`}` };
    case "abstract":
      return zh ? { title: "抽象派大师", why: `「${a.word?.zh ?? ""}」没人看出来` } : { title: "Abstract master", why: `Drew "${a.word?.en ?? ""}"; nobody saw it` };
  }
}

/** A line on the cinema's panel: what it is for, whose it is, and why. */
export type Line = { key: string; title: string; who: string; why: string };

/** The awards as those lines, in the reader's language. */
export const awardLines = (awards: readonly DrawAward[], zh: boolean, nameOf: (pid: string) => string): Line[] => awards.map((a) => ({ key: a.id, who: nameOf(a.pid), ...awardText(a, zh) }));

/** A round on one phone, for the lap's end: who drew what, who got it (nobody: null) and how fast. */
export type SoloRound = { word: T; drawer: string; got: string | null; ms: number | null };

/**
 * The lap's awards on one phone, as the rooms server gives them online (without 差一点先生: nobody types
 * their guesses there): 神笔马良, 火眼金睛, 闪电手, 抽象派大师. A tie goes to whoever sits first.
 */
export function soloAwards(log: readonly SoloRound[], order: readonly string[]): DrawAward[] {
  const out: DrawAward[] = [];
  const most = (pick: (r: SoloRound) => string | null) => {
    const n = new Map<string, number>();
    for (const r of log) {
      const id = pick(r);
      if (id && order.includes(id)) n.set(id, (n.get(id) ?? 0) + 1);
    }
    let best: [string, number] | null = null;
    for (const id of order) if ((n.get(id) ?? 0) > (best?.[1] ?? 0)) best = [id, n.get(id)!];
    return best;
  };
  const art = most((r) => (r.got ? r.drawer : null));
  if (art) out.push({ id: "artist", pid: art[0], n: art[1] });
  const eye = most((r) => r.got);
  if (eye) out.push({ id: "eye", pid: eye[0], n: eye[1] });
  const fast = log.filter((r) => r.got && r.ms !== null && order.includes(r.got)).sort((a, b) => (a.ms ?? 0) - (b.ms ?? 0))[0];
  if (fast?.got) out.push({ id: "fast", pid: fast.got, n: Math.max(1, Math.round((fast.ms ?? 0) / 1000)), word: fast.word });
  const lost = log.find((r) => !r.got && order.includes(r.drawer));
  if (lost) out.push({ id: "abstract", pid: lost.drawer, word: lost.word });
  return out;
}
