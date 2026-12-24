import type { T } from "../../i18n";

/** A title someone won, with how many votes it took (none when the table pointed), or who said it was them (偷偷问). */
export type Won = T & { n?: number; by?: string };

export type NightSoFar = {
  /** everyone at the table, in seat order */
  ids: string[];
  awards: Record<string, Won[]>;
  /** how often each of them voted for whoever won */
  hits: Record<string, number>;
  /** every vote each of them got, all night */
  nods: Record<string, number>;
  /** what each of them threw at the stage */
  threw: Record<string, number>;
  /** how often each of them proved it on the spot (来真的) */
  proved?: Record<string, number>;
  /** awards given so far */
  rounds: number;
};

/** What someone goes home as, and the line that says why. */
export type LastTitle = { title: T; why: T; won: boolean };

const t = (zh: string, en: string): T => ({ zh, en });

/** For whoever took no award and did nothing the numbers can brag about. */
export const CONSOLATIONS: T[] = [
  t("最佳观众", "Best Audience"),
  t("神秘嘉宾", "Mystery Guest"),
  t("最佳配角", "Best Supporting Role"),
  t("下届大热门", "Next Year's Favorite"),
  t("深藏不露奖", "Hiding It Well"),
  t("全场最淡定", "Coolest in the Room"),
  t("红毯最靓", "Best on the Red Carpet"),
  t("低调的传说", "Quiet Legend"),
  t("特邀颁奖人", "Guest Presenter"),
  t("路人缘最好", "Everyone's Friend"),
  t("评委的心头好", "The Judges' Pick"),
  t("最佳笑容", "Best Smile"),
  t("稳如老狗奖", "Steady as a Rock"),
  t("全勤奖", "Perfect Attendance"),
  t("最佳气质", "Most Elegant"),
];

/** a steady number from some text: the same night gives the same titles on every phone */
const seed = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
};

/**
 * Everybody goes home with one title. Whoever won: the award most people gave them (the latest of
 * several), and not one somebody else they shared it with goes home as, if they have another. The others: the one who guessed the room best, the one who came closest, the loudest of the
 * house, the ones nobody voted for; the rest take a consolation each, no two alike.
 */
export function lastTitles(s: NightSoFar): Record<string, LastTitle> {
  const out: Record<string, LastTitle> = {};
  const rest = s.ids.filter((id) => !s.awards[id]?.length);
  // (whoever has only the one has nothing to choose from: they come first)
  const won = s.ids.filter((id) => s.awards[id]?.length).sort((a, b) => s.awards[a].length - s.awards[b].length);
  const taken = new Set<string>();
  for (const id of won) {
    const mine = s.awards[id];
    const own = mine.filter((a) => !taken.has(a.zh));
    const best = (own.length ? own : mine).reduce((a, b) => ((b.n ?? 0) >= (a.n ?? 0) ? b : a));
    taken.add(best.zh);
    const real = s.proved?.[id] ?? 0;
    const why = real ? t(real > 1 ? `当场证明过 ${real} 次` : "当场证明过", real > 1 ? `Proved it on the spot, ${real} times` : "Proved it on the spot") : mine.length > 1 ? t(`拿了 ${mine.length} 个奖`, `${mine.length} awards`) : best.n ? t(`${best.n} 票当选`, `${best.n} vote${best.n > 1 ? "s" : ""}`) : best.by ? t(`${best.by} 说的`, `Says ${best.by}`) : t("全场公认", "By popular demand");
    out[id] = { title: { zh: best.zh, en: best.en }, why, won: true };
  }
  /** the one with the most of something, first in seat order when they tie; nobody under `least` */
  const top = (n: Record<string, number>, least: number) => {
    let who: string | null = null;
    for (const id of rest) if (!out[id] && (n[id] ?? 0) >= least && (who === null || (n[id] ?? 0) > (n[who] ?? 0))) who = id;
    return who;
  };
  const near = top(s.nods, 2);
  if (near) out[near] = { title: t("差一点就拿奖", "So Close"), why: t(`一共拿了 ${s.nods[near]} 票`, `${s.nods[near]} votes, no cup`), won: false };
  const mind = top(s.hits, 2);
  if (mind) out[mind] = { title: t("读心术大师", "Mind Reader"), why: t(`${s.rounds} 个奖猜中 ${s.hits[mind]} 个`, `Called ${s.hits[mind]} of ${s.rounds}`), won: false };
  const loud = top(s.threw, 3);
  if (loud) out[loud] = { title: t("全场气氛组", "Loudest in the House"), why: t(`往台上扔了 ${s.threw[loud]} 样东西`, `Threw ${s.threw[loud]} things at the stage`), won: false };
  const voted = Object.values(s.nods).some((n) => n > 0);
  const clean = voted ? rest.find((id) => !out[id] && !s.nods[id]) : undefined;
  if (clean) out[clean] = { title: t("零差评", "Spotless Record"), why: t("一票都没有，清清白白", "Not a single vote"), won: false };
  let k = seed(`${s.ids.join()}|${s.rounds}`);
  const said = [t("今晚最低调", "Kept it quiet tonight"), t("下次一定上台", "Next time for sure"), t("掌声也给TA", "A round of applause, please")];
  rest.forEach((id, i) => {
    if (out[id]) return;
    out[id] = { title: CONSOLATIONS[k % CONSOLATIONS.length], why: said[i % said.length], won: false };
    k += 1;
  });
  return out;
}

/** Whoever the night belonged to: the most awards, at least two of them (one each is nobody's night), and no more than two people sharing it. */
export function bestOf(s: Pick<NightSoFar, "ids" | "awards">): string[] {
  const most = Math.max(0, ...s.ids.map((id) => s.awards[id]?.length ?? 0));
  const them = s.ids.filter((id) => (s.awards[id]?.length ?? 0) === most);
  return most >= 2 && them.length <= 2 ? them : [];
}
