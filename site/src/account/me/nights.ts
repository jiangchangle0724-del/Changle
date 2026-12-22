/** The games someone played, told as evenings: who was there, what was played, and when. No React here (tests/nights.test.ts). */
import type { Lang } from "../../i18n";
import type { HistoryRow } from "../History";

export type Night = {
  /** the newest game's number: steady while that night is the latest, and its own */
  key: number;
  /** the first game first */
  rows: HistoryRow[];
  from: number;
  to: number;
  /** each game once, the most played first, and how many rounds of it */
  games: { id: string; n: number }[];
  /** the people with a name, but not you, those who stayed longest first */
  people: string[];
  /** the most at the table at once */
  crowd: number;
  drinks: number;
};

const MINUTE = 60_000;
/** a longer break than this, and it's another evening */
const BREAK = 5 * 60 * MINUTE;

/** 1号, 玩家 2, Player 3: a seat nobody gave a name to */
export const isSeat = (name: string) => /^(?:(?:玩家|player|p)\s*\d{1,2}|\d{1,2}\s*号?)$/i.test(name.trim());

/** `rows` as the server gives them (the latest first), `me` the name that isn't company. */
export function nightsOf(rows: readonly HistoryRow[], me = ""): Night[] {
  const out: HistoryRow[][] = [];
  let last = 0;
  for (const r of [...rows].sort((a, b) => a.at - b.at || a.id - b.id)) {
    if (!out.length || r.at - r.minutes * MINUTE - last > BREAK) out.push([]);
    out[out.length - 1].push(r);
    last = Math.max(last, r.at);
  }
  return out.reverse().map((list) => {
    const games = new Map<string, number>();
    const people = new Map<string, number>();
    let crowd = 0;
    for (const r of list) {
      games.set(r.game, (games.get(r.game) ?? 0) + 1);
      crowd = Math.max(crowd, r.players.length);
      for (const p of new Set(r.players.map((x) => x.trim()))) if (p && p !== me && !isSeat(p)) people.set(p, (people.get(p) ?? 0) + 1);
    }
    const most = <K>(m: Map<K, number>) => [...m].sort((a, b) => b[1] - a[1]);
    return {
      key: list[list.length - 1].id,
      rows: list,
      from: Math.min(...list.map((r) => r.at - r.minutes * MINUTE)),
      to: Math.max(...list.map((r) => r.at)),
      games: most(games).map(([id, n]) => ({ id, n })),
      people: most(people).map(([p]) => p),
      crowd,
      drinks: list.reduce((n, r) => n + r.drinks, 0),
    };
  });
}

/** the day an evening belongs to: one that began after midnight still belongs to the day before */
export function dayOf(from: number): Date {
  const d = new Date(from);
  if (d.getHours() < 5) d.setDate(d.getDate() - 1);
  return d;
}

/** 12月20日 · 周日晚上 / Dec 20 · Sunday evening */
export function nightName(n: Pick<Night, "from">, lang: Lang, now = Date.now()): { date: string; when: string } {
  const d = dayOf(n.from);
  const h = new Date(n.from).getHours();
  const zh = lang === "zh";
  const loc = zh ? "zh-CN" : "en-CA";
  const part = h >= 18 || h < 5 ? 3 : h < 11 ? 0 : h < 14 ? 1 : 2;
  const days = Math.round((midnight(dayOf(now)) - midnight(d)) / 86_400_000);
  const words = zh ? ["上午", "中午", "下午", "晚上"][part] : ["morning", "midday", "afternoon", "evening"][part];
  const weekday = new Intl.DateTimeFormat(loc, { weekday: zh ? "short" : "long" }).format(d);
  const when = days === 0 ? (zh ? `今天${words}` : part === 3 ? "Tonight" : `This ${words}`) : days === 1 ? (zh ? `昨天${words}` : part === 3 ? "Last night" : `Yesterday ${words}`) : zh ? `${weekday}${words}` : `${weekday} ${words}`;
  const far = d.getFullYear() !== new Date(now).getFullYear();
  const date = new Intl.DateTimeFormat(loc, { month: zh ? "long" : "short", day: "numeric", ...(far ? { year: "numeric" } : {}) }).format(d);
  return { date, when };
}
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** 1 小时 40 分 / 1 h 40 min; nothing for a night too short to have a length */
export function howLong(n: Pick<Night, "from" | "to">, lang: Lang): string {
  const m = Math.round((n.to - n.from) / MINUTE);
  if (m < 5) return "";
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (lang === "zh") return h ? (r ? `${h} 小时 ${r} 分` : `${h} 小时`) : `${m} 分钟`;
  return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${m} min`;
}

/** who was there, as a line: names where there are any, or how many people */
export function company(n: Pick<Night, "people" | "crowd">, lang: Lang, most = 4): string {
  const zh = lang === "zh";
  if (!n.people.length) return n.crowd > 1 ? (zh ? `${n.crowd} 个人一起` : `${n.crowd} people`) : "";
  const names = n.people.slice(0, most).join(zh ? "、" : ", ");
  const more = n.people.length - most;
  return more > 0 ? (zh ? `${names} 等 ${n.people.length} 人` : `${names} and ${more} more`) : names;
}
