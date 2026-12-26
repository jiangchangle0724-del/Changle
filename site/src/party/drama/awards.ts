import { READ_DRESS, READ_KINDS } from "../../data/dramaReadingKinds";
import { dressRole, isDress } from "../../data/dramaSets";
import type { T } from "../../i18n";
import { GALA_AFTER_PAY } from "../../shared/dramaTimes";
import type { DramaNgEnd, DramaView } from "../../shared/protocol";

/*
 * 谢幕颁奖典礼 (Steve on Dec 2): the night's awards, worked out from its acts and the roses and
 * tomatoes thrown at the stage. Pure, so the big screen, the phones and the tests agree.
 */

export type AwardKey = "busy" | "writer" | "tomato" | "detective" | "eagle" | "liar" | "fans" | "crew" | "best";
export type Award = {
  key: AwardKey;
  title: T;
  /** what it's for, said while nobody knows who it is yet */
  ask: T;
  /** who takes it (a tie shares it) */
  winners: string[];
  /** the winners' number, and up to three in the running for it, best first */
  n: number;
  nominees: string[];
  /** the number in words, in a screen's language */
  stat: (zh: boolean) => string;
};

/** "1 / 6": which award this is. */
export const awardCount = (i: number, n: number, zh: boolean) => (zh ? `第 ${i + 1} 个奖 · 共 ${n} 个` : `Award ${i + 1} of ${n}`);

type ActLog = NonNullable<DramaView["acts"]>[number];

const t = (zh: string, en: string): T => ({ zh, en });
const times = (n: number, zh: string, one: string, many: string) => (zh_: boolean) => (zh_ ? zh.replace("#", String(n)) : (n === 1 ? one : many).replace("#", String(n)));

/**
 * The highest count (at least `min`), level ones split by `tie` when there is one: who has it, and
 * up to three in the running, best first. More than three level: nobody stands out, no award.
 */
function top(counts: Record<string, number>, min: number, tie?: Record<string, number>): { winners: string[]; n: number; nominees: string[] } | null {
  const by = (pid: string) => tie?.[pid] ?? 0;
  const ranked = Object.entries(counts)
    .filter(([, n]) => n >= min)
    .sort((a, b) => b[1] - a[1] || by(b[0]) - by(a[0]));
  if (!ranked.length) return null;
  const [first, n] = ranked[0];
  const winners = ranked.filter(([pid, k]) => k === n && by(pid) === by(first)).map(([pid]) => pid);
  if (winners.length > 3) return null;
  return { winners, n, nominees: ranked.slice(0, 3).map(([pid]) => pid) };
}

function tally(acts: ActLog[], pick: (a: ActLog) => string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of acts) for (const pid of pick(a)) out[pid] = (out[pid] ?? 0) + 1;
  return out;
}

/** 黄金剧组: as many of a team as there's room for on the stage. */
const CREW_MOST = 6;
/** The most awards handed out in one night (the ceremony is a few seconds each). */
export const AWARDS_MAX = 6;

/**
 * The night's awards, each only when someone earned it, ties shared, in the order they're handed
 * out: the lighter ones first, best actor last. Only those still at the table can win (`ids`).
 */
export function nightAwards(v: Pick<DramaView, "acts" | "night">, ids: string[]): Award[] {
  const here = new Set(ids);
  const acts = v.acts ?? [];
  const counted = acts.filter((a) => !a.quiet);
  const keep = (c: Record<string, number>) => Object.fromEntries(Object.entries(c).filter(([pid]) => here.has(pid)));
  const out: Award[] = [];
  const add = (key: AwardKey, title: T, ask: T, counts: Record<string, number>, min: number, stat: (n: number) => (zh: boolean) => string, tie?: Record<string, number>) => {
    const w = top(keep(counts), min, tie);
    // (two can share one, but not if they're the whole table; with three level it's nobody's, but for best actor)
    if (w && key !== "best" && ids.length > 1 && (w.winners.length > 2 || w.winners.length === ids.length)) return;
    if (w) out.push({ key, title, ask, ...w, stat: stat(w.n) });
  };

  add("busy", t("劳模", "Hardest Working"), t("今晚上台次数最多的是……", "On stage more than anyone…"), tally(acts, (a) => a.cast.map((c) => c.pid)), 2, (n) => times(n, "上台 # 次", "On stage once", "On stage # times"));
  add("writer", t("金牌编剧", "Star Writer"), t("今晚演的戏，是谁写的？", "Who wrote tonight's scenes?"), tally(acts, (a) => (a.by ? [a.by] : [])), 1, (n) => times(n, "写的戏演了 # 场", "One scene played", "# scenes played"));
  const roses: Record<string, number> = {};
  const tomatoes: Record<string, number> = {};
  for (const [pid, [r, tm]] of Object.entries(v.night ?? {})) {
    roses[pid] = r;
    tomatoes[pid] = tm;
  }
  add("tomato", t("番茄收割机", "Tomato Magnet"), t("番茄挨得最多的是……", "Most tomatoes to the face…"), tomatoes, 1, (n) => times(n, "挨了 # 个番茄", "One tomato", "# tomatoes"));
  add("detective", t("神探", "Top Detective"), t("猜坏人猜得最准的是……", "Named the culprit most often…"), tally(counted, (a) => a.right), 2, (n) => times(n, "猜中 # 次", "Right once", "Right # times"));
  add("eagle", t("火眼金睛", "Eagle Eye"), t("戏没演完，就看穿坏人的是……", "Saw through it before the end…"), tally(counted, (a) => a.early), 1, (n) => times(n, "当场识破 # 次", "Called it early once", "Called it early # times"));
  // the culprit who got away: ranked by how many they fooled
  const fooled: Record<string, number> = {};
  for (const a of counted) if (a.culprit && !a.caught && a.fooled > 0) fooled[a.culprit] = (fooled[a.culprit] ?? 0) + a.fooled;
  add("liar", t("最佳骗子", "Master of Deception"), t("把大家骗得团团转的是……", "Fooled the whole room…"), fooled, 1, (n) => times(n, "骗过了 # 个人", "Fooled one", "Fooled # people"));
  add("fans", t("人气王", "Crowd Favourite"), t("收到玫瑰最多的是……", "Showered with roses…"), roses, 1, (n) => times(n, "收到 # 朵玫瑰", "One rose", "# roses"));
  // 不 NG 挑战 is won together, so the award is too: everyone in the team that was quickest most often (two teams level: nobody's)
  const races = counted.filter((a) => a.ng);
  const wins = keep(tally(races, (a) => a.best));
  const most = Math.max(0, ...Object.values(wins));
  const crew = Object.keys(wins).filter((pid) => wins[pid] === most);
  if (most && races[races.length - 1].ng!.teams.some((x) => crew.every((pid) => x.includes(pid)))) out.push({ key: "crew", title: t("黄金剧组", "Dream Team"), ask: t("今晚拍得最快的是……", "The fastest on set tonight…"), winners: crew.slice(0, CREW_MOST), n: most, nominees: crew.slice(0, CREW_MOST), stat: times(most, "最快 # 次", "Fastest once", "Fastest # times") });
  // level on trophies: the more stars all night
  const stars: Record<string, number> = {};
  for (const a of counted) for (const [pid, st] of Object.entries(a.stars)) stars[pid] = (stars[pid] ?? 0) + st;
  add("best", t("最佳演员", "Best Actor"), t("今晚演得最好的是……", "The best of the night is…"), tally(counted.filter((a) => !a.ng), (a) => a.best), 1, (n) => times(n, "拿下 # 座小金人", "One trophy", "# trophies"), stars);

  // too many for one ceremony: the detective goes first (the eagle eye says much the same), then the hardest working
  for (const key of ["detective", "busy", "writer"] as AwardKey[]) {
    if (out.length <= AWARDS_MAX) break;
    const i = out.findIndex((a) => a.key === key);
    if (i >= 0) out.splice(i, 1);
  }
  return out;
}

/** The night's order: most points first, and the place each one has (level points share it). */
export function ranking(v: Pick<DramaView, "scores">, ids: string[]) {
  const score = (pid: string) => v.scores[pid] ?? 0;
  const ranked = ids.slice().sort((a, b) => score(b) - score(a));
  return { ranked, score, place: (pid: string) => 1 + ranked.filter((x) => score(x) > score(pid)).length };
}

/** The night in numbers, for the credits and the poster. */
export function nightNumbers(v: Pick<DramaView, "acts" | "night">) {
  const acts = v.acts ?? [];
  let roses = 0;
  let tomatoes = 0;
  for (const [r, tm] of Object.values(v.night ?? {})) {
    roses += r;
    tomatoes += tm;
  }
  const actors = new Set(acts.flatMap((a) => a.cast.map((c) => c.pid)));
  return { acts: acts.length, roses, tomatoes, actors: actors.size };
}

/** 不 NG 挑战: whoever takes the bow, of everybody who was on: the winners (nobody won: the last team there was). */
export const bowing = <C extends { pid: string }>(ng: DramaNgEnd | undefined, cast: C[]): C[] => {
  if (!ng) return cast;
  const team = ng.teams[ng.win ?? ng.rows[ng.rows.length - 1]?.team ?? 0] ?? [];
  const on = cast.filter((c) => team.includes(c.pid));
  return on.length ? on : cast.slice(0, 4);
};

/** The part someone comes to the curtain call in: what it was, and what they wore, as a role's name (`palace`: in the palace's clothes, if it has none of its own). */
export type Part = { role: T; wears: T; palace?: boolean };

/** Whoever never went on comes as the audience. */
export const HOUSE: Part = { role: { zh: "观众", en: "The audience" }, wears: { zh: "观众", en: "Audience" } };

/** What someone had on in an act (a reader has no role: they dress for how they read). */
export function partIn(a: ActLog, c: ActLog["cast"][number]): Part {
  const kind = a.mode === "read" ? READ_KINDS.find((k) => k.name.zh === c.role.zh)?.key : undefined;
  return { role: c.role, wears: isDress(c.dress) ? dressRole(c.dress) : kind ? READ_DRESS[kind] : c.role, palace: a.palace };
}

/** The part each player was best in tonight, or else their last. */
export function tonightsParts(v: Pick<DramaView, "acts">): Record<string, Part> {
  const out: Record<string, Part & { best: boolean }> = {};
  for (const a of v.acts ?? [])
    for (const c of a.cast) {
      const best = a.best.includes(c.pid);
      if (out[c.pid]?.best && !best) continue;
      out[c.pid] = { ...partIn(a, c), best };
    }
  return out;
}

/**
 * A moment of the curtain call: the curtain coming down (while last place pays), the ceremony's
 * opening, each award (named, then opened), the podium, the credits, the end.
 */
export type CerStep = { k: "pre" } | { k: "intro" } | { k: "award"; i: number; open: boolean } | { k: "podium" } | { k: "montage" } | { k: "credits" } | { k: "done" };

/** seconds: the opening, an award's nominees (while the narrator says which it is), its winner, the podium */
const INTRO_S = 4;
/** (as long as the narrator takes to say which it is; the night's last, 「最后，最佳演员，颁给……」, is the longest) */
const NOMINATE_S = 3.1;
const LAST_NOMINATE_S = 4;
const WIN_S = 4.6;
const PODIUM_S = 8;
/** the credits roll: longer for a longer night */
export const creditsSeconds = (acts: number) => 9 + 4.1 * Math.min(acts, 24);

/**
 * The ceremony, from when the curtain call began (`from`, seconds): every screen and phone at the
 * table runs it on the room's clock, so each award opens everywhere at once.
 */
export function ceremonySteps(awards: number, acts: number, montage = 0, pre = GALA_AFTER_PAY): { s: CerStep; from: number }[] {
  const out: { s: CerStep; from: number }[] = [];
  let at = 0;
  const push = (s: CerStep, d: number) => {
    out.push({ s, from: at });
    at += d;
  };
  push({ k: "pre" }, pre / 1000);
  push({ k: "intro" }, INTRO_S);
  for (let i = 0; i < awards; i++) {
    push({ k: "award", i, open: false }, i === awards - 1 ? LAST_NOMINATE_S : NOMINATE_S);
    push({ k: "award", i, open: true }, WIN_S);
  }
  push({ k: "podium" }, PODIUM_S);
  // the night's best moments, when the big screen's camera filmed it (the big screen's own)
  if (montage > 0) push({ k: "montage" }, montage);
  push({ k: "credits" }, creditsSeconds(acts));
  push({ k: "done" }, 0);
  return out;
}

/** Which moment `seconds` into the ceremony falls in. */
export function ceremonyAt(steps: { from: number }[], seconds: number): number {
  let i = 0;
  while (i + 1 < steps.length && steps[i + 1].from <= seconds) i++;
  return i;
}
