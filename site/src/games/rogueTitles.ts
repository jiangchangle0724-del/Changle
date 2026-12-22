/**
 * What a finished deck calls everyone at the table (Dec 22): one name each, the funniest that fits,
 * read off the deck's own log. Nobody gets the same one as somebody else while there are others left.
 */
import { hasCup, ruleFor, type House, type Rank } from "../data/rogue13";
import type { T } from "../i18n";
import type { LogLine } from "./rogueLog";

export type Award = { title: T; why?: T };

const times = (n: number): T => ({ zh: `${n} 次`, en: `${n} time${n === 1 ? "" : "s"}` });

/** `who`: everyone, as the log knows them (names on one phone, seats online); `count`: how often it landed on each. */
export function awardsOf(who: string[], log: LogLine[], count: (id: string) => number, house: House, custom: boolean): Map<string, Award> {
  const out = new Map<string, Award>();
  const drawn = (id: string, test: (l: LogLine) => boolean) => log.filter((l) => l.by === id && test(l)).length;
  const is = (rank: Rank, id: string) => ruleFor(rank, house).id === id;
  const top = Math.max(0, ...who.map(count));
  const second = Math.max(0, ...who.map(count).filter((n) => n < top));

  /** One award: whoever has the most of something (at least `least`), among those still without. */
  const give = (title: T, score: (id: string) => number, least: number, why?: (n: number) => T) => {
    const left = who.filter((id) => !out.has(id));
    if (!left.length) return;
    const best = left.reduce((a, b) => (score(b) > score(a) ? b : a));
    const n = score(best);
    if (n >= least) out.set(best, { title, why: why?.(n) });
  };

  // everyone it landed on most is a king, however many they are
  if (top > 0) for (const id of who) if (count(id) === top) out.set(id, { title: custom ? { zh: "受罚王", en: "Penalty King" } : { zh: "酒王", en: "Drinks King" }, why: times(top) });
  for (const id of who)
    if (!out.has(id) && count(id) === 0) out.set(id, { title: custom ? { zh: "毫发无伤", en: "Untouched" } : { zh: "滴酒未沾", en: "Bone Dry" } });
  // 国王杯: the deck's last king, who had all of it
  if (hasCup(house))
    give(custom ? { zh: "全包了", en: "Took It All" } : { zh: "一口闷", en: "Bottoms Up" }, (id) => drawn(id, (l) => l.rank === "K" && l.hit.includes(id)), 1, () => (custom ? { zh: "国王杯攒的，一个人全罚了", en: "paid off the whole King's Cup" } : { zh: "喝光了国王杯", en: "drank the whole King's Cup" }));
  give({ zh: "坑人高手", en: "The Menace" }, (id) => log.filter((l) => l.by === id).reduce((a, l) => a + l.hit.filter((h) => h !== id).length, 0), 3, (n) => ({ zh: `让别人${custom ? "受罚" : "喝"}了 ${n} 次`, en: `got others ${n} times` }));
  give({ zh: "自己坑自己", en: "Own Goal" }, (id) => drawn(id, (l) => l.hit.includes(id)), 2, (n) => ({ zh: `自己抽的牌罚自己 ${n} 次`, en: `hit by their own card ${n} times` }));
  give({ zh: "国王专业户", en: "King Magnet" }, (id) => drawn(id, (l) => l.rank === "K"), 2, (n) => ({ zh: `抽到 ${n} 张 K`, en: `drew ${n} kings` }));
  give({ zh: "指谁谁倒霉", en: "The Finger" }, (id) => drawn(id, (l) => is(l.rank, "point") || is(l.rank, "you")), 2, (n) => ({ zh: `点了 ${n} 次名`, en: `pointed ${n} times` }));
  give({ zh: "道具大户", en: "The Hoarder" }, (id) => drawn(id, (l) => !!ruleFor(l.rank, house).power), 2, (n) => ({ zh: `收了 ${n} 张道具`, en: `kept ${n} cards` }));
  if (second > 0) give({ zh: "差点就封王", en: "Runner-up" }, (id) => (count(id) === second ? count(id) : 0), 1, times);
  give({ zh: "和平使者", en: "The Peacemaker" }, (id) => (drawn(id, () => true) >= 2 && log.every((l) => l.by !== id || !l.hit.length) ? 1 : 0), 1, () => ({ zh: "抽的牌谁也没罚到", en: "their cards hit nobody" }));
  give({ zh: "运气不错", en: "Lucky One" }, (id) => (count(id) === 1 ? 1 : 0), 1, times);
  const rest: T[] = [
    { zh: "气氛组", en: "Good Vibes" },
    { zh: "稳如老狗", en: "Steady Hand" },
    { zh: "深藏不露", en: "Dark Horse" },
    { zh: "陪跑冠军", en: "Along for the Ride" },
    { zh: "全勤奖", en: "Perfect Attendance" },
  ];
  let k = 0;
  for (const id of who) if (!out.has(id)) out.set(id, { title: rest[k++ % rest.length], why: times(count(id)) });
  return out;
}
