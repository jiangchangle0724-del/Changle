import { SEATS } from "../../home/round";
import type { Lang, T } from "../../i18n";
import type { GameId, NightPerson, NightView } from "../../shared/protocol";
import type { Mood } from "./Guest";

export type NightAward = { key: "winner" | "worst" | "clean" | "loud" | "poker"; title: T; line: T; who: NightPerson[]; mood: Mood };

/** Whoever has the most of something, all of them on a tie; nobody when that's under `min` or everyone alike. */
function top(people: NightPerson[], of: (p: NightPerson) => number, min = 1) {
  const best = Math.max(0, ...people.map(of));
  const who = people.filter((p) => of(p) === best);
  return best >= min && who.length < Math.max(2, people.length) ? { best, who } : null;
}

/** The evening's titles. Only the ones somebody earned; nobody is named for more than two. */
export function nightAwards(night: NightView, custom: boolean): NightAward[] {
  const people = night.people.filter((p) => p.games > 0);
  const out: NightAward[] = [];
  const w = top(people, (p) => p.won);
  if (w) out.push({ key: "winner", title: { zh: "今晚赢家", en: "Winner of the night" }, line: { zh: `赢了 ${w.best} 次`, en: `Won ${w.best}` }, who: w.who, mood: "cheer" });
  const x = top(people, (p) => p.pens);
  if (x) out.push({ key: "worst", title: { zh: "今晚最惨", en: "Had it worst" }, line: custom ? { zh: `被罚 ${x.best} 次`, en: `${x.best} penalties` } : { zh: `喝了 ${x.best} 回`, en: `Drank ${x.best} times` }, who: x.who, mood: "dizzy" });
  const spared = people.filter((p) => p.pens === 0 && p.games >= Math.max(2, night.games.length - 1));
  if (spared.length && spared.length < people.length) out.push({ key: "clean", title: { zh: "全身而退", en: "Got away clean" }, line: { zh: "一次没罚到", en: "Not one penalty" }, who: spared, mood: "happy" });
  const l = top(night.people, (p) => p.reacts, 3);
  if (l) out.push({ key: "loud", title: { zh: "气氛组组长", en: "Loudest at the table" }, line: { zh: `喊了 ${l.best} 声`, en: `${l.best} shouts` }, who: l.who, mood: "wave" });
  const p = top(night.people, (p) => p.pokes, 3);
  if (p) out.push({ key: "poker", title: { zh: "手最闲", en: "Can't keep still" }, line: { zh: `拍了别人 ${p.best} 下`, en: `${p.best} boops` }, who: p.who, mood: "squeeze" });
  // on a tie, whoever hasn't had their picture shown yet stands for them
  const shown = new Set<string>();
  for (const a of out) {
    const fresh = a.who.find((p) => !shown.has(p.id));
    if (fresh) a.who = [fresh, ...a.who.filter((p) => p !== fresh)];
    shown.add(a.who[0].id);
  }
  return out;
}

export function nightLength(night: NightView, lang: Lang) {
  const min = Math.max(1, Math.round(night.games.reduce((n, g) => n + g.ms, 0) / 60_000));
  const h = Math.floor(min / 60);
  if (lang === "zh") return h ? `${h} 小时 ${min % 60} 分钟` : `${min} 分钟`;
  return h ? `${h} h ${min % 60} min` : `${min} min`;
}

/** What was played, the most played first: the front of the table, then out to both sides. */
export function served(night: NightView): GameId[] {
  const times = new Map<GameId, number>();
  for (const { g } of night.games) times.set(g, (times.get(g) ?? 0) + 1);
  return [...times].sort((a, b) => b[1] - a[1]).map(([g]) => g).slice(0, SEATS);
}
