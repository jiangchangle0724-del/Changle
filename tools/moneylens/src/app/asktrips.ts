/**
 * What is asked of somebody's trips (ACC-13): by the words for one (「上次旅行花了多少」, "how many trips did I take last
 * year"), or by the name of a place they were at (「在日本吃饭花了多少」, "when did I go to Whistler"). Only where the whole
 * question is understood so: 「上海饭店花了多少」 is about a restaurant. What was paid to airlines and hotels altogether
 * is the category's sum, and is asked about as any other: 「旅行花了多少」.
 */
import { total } from "../core/money";
import type { Day } from "../core/dates";
import type { Store } from "../vault/sync";
import { read } from "./asked";
import { inOne, rawOf } from "./onemoney";
import { queryIndex } from "./query";
import { plainly } from "./simplified";
import { LAND, TOWNS, type Area } from "./towns";
import { counted } from "./transactions";
import { tripsOf, type Trip } from "./trips";
import type { When } from "./when";
import { whereOf } from "./whereabouts";

export type TripsTold = {
  about: "trips";
  /** The latest first. None: nobody was there, as far as the records say. */
  trips: readonly Trip[];
  what: "cost" | "when" | "where" | "days" | "count";
  when?: When;
  /** The place that was named. */
  place?: { zh: string; en: string };
  /** One kind of spending of them: its categories, what it came to, and the lines. */
  only?: { categories: string[]; amount: number; currency: string; ids: string[] };
  /** What was spent in one town of a trip that went to several. */
  part?: { amount: number; currency: string; ids: string[] };
  /** One of several was asked for: the last, the first, the dearest, the longest. */
  one?: "last" | "first" | "most" | "longest";
};

const TRIP = "(?:去旅行|去旅游|旅行|旅游|旅程|旅途|出门|出游|出去玩|出远门|出行|度假)", TIMES = "[次趟回]";
const SAID = new RegExp([
  `(?:上|最近|这|那|哪|几|多少|每|第一|头一)(?:一)?(?:次|趟|回)(?:去)?(?:的)?${TRIP}`, `${TRIP}(?:了|过)?(?:几|多少|哪几)(?:次|趟|回|天)`, `去(?:了|过|咗)?(?:哪(?:里|儿|些地方|些城市|些国家|几个地方|几个城市)?|边度|(?:些)?什么地方|几个(?:地方|城市|国家))(?:玩|旅行|旅游|度假)?(?:了|过)?(?:吗|呢|呀|啊)?[?？。!！]*$`,
  `(?:最贵|最长|最短|最便宜|最远|花(?:得|的|钱)?最(?:多|贵))的?(?:那)?(?:一)?${TIMES}?(?:的)?${TRIP}`, `${TRIP}(?:里|中)?(?:哪)(?:一)?${TIMES}`, `^(?:我的?|列出|看看|看|有)*(?:所有|全部|每次)?的?${TRIP}(?:记录|列表|清单|有哪些|地图)?$`, "(?:离开|不在)家(?:了|过)?(?:几|多少)天", `(?:多久|多长时间|(?:几|多少)(?:天|个月))没(?:有)?${TRIP}`, "^(?:all |my )*trips$",
  "\\b(?:last|latest|previous|most recent|recent|this|that|first|longest|shortest|most expensive|priciest|dearest|biggest|cheapest) (?:road )?(?:trip|vacation|holiday|getaway|journey)s?\\b(?! (?:to|at) (?:costco|walmart|ikea|the (?:store|shop|mall|grocery)))",
  "\\bhow many (?:trips|vacations|holidays|getaways)\\b(?! to (?:costco|walmart|ikea|the (?:store|shop|mall|grocery)))", "\\bwhere (?:all )?(?:have (?:i|we) (?:been|gone|travell?ed)|did (?:i|we) (?:go|travel)|was i|were we)\\b(?! most| to eat)", "^(?:(?:show|list)(?: me)? )?(?:all )?(?:of )?(?:my|our) trips?\\b", "\\btrips? (?:i|we)(?:'ve| have)? (?:took|taken|went on|been on|made)\\b", "\\b(?:days?|nights?) (?:was i |were we |did i spend )?away(?: from home)?\\b",
].join("|"), "i");
/** What may stand round the name of a place, or the words for a trip, and says nothing more. */
const ROUND_ZH = new RegExp(`之行|[那嗰](?:个)?${TIMES}|[这呢](?:个)?${TIMES}|上(?:一)?(?:${TIMES}|个)|最近|第一${TIMES}|头一${TIMES}|一${TIMES}|${TRIP}|离开家|不在家|一共|总共|总的|总|平均|每天|每${TIMES}|一天|边度|边(?:个|啲)?|几多|使咗?|喺|咗|嘅|系|唔该|多少${TIMES}?|几(?:${TIMES}|天|个)|多久|什么时候|什么地方|哪(?:里|儿|天|些|年|个月|${TIMES})?|几时|几号|几月|花(?:销|费|掉)?|用|开销|费用|消费|钱|块|待|呆|住|玩|去|在|到|回|飞|从|过|了|的|得|是|有|没有?|吗|么|呢|呀|啊|吧|最(?:多|贵|长|远|少|短|近|后)|贵|地方|城市|国家|记录|列表|清单|地图|我们?|咱们?|想|要|知道|查一?下?|看一?[看下]?|告诉|帮|请|算一?下?|一下|时候|期间|这|那|都|和|跟|个|[${"?？。，,.!！、~～"}\\s]`, "g");
const ROUND_EN = /\b(?:how|much|many|did|do|does|i|we|us|me|my|our|spend|spent|spending|spendings|cost|costs|pay|paid|was|were|is|are|the|a|an|in|to|at|on|of|for|from|during|while|visiting|visited|visit|visits|trips?|vacations?|holidays?|getaways?|journeys?|travel|traveled|travelled|travelling|traveling|went|go|gone|going|been|when|where|what|which|last|latest|recent|most|first|longest|shortest|expensive|priciest|dearest|biggest|cheapest|furthest|farthest|time|times|total|totals|altogether|all|it|that|this|there|days?|nights?|per|average|each|stay|stayed|long|have|has|had|ever|places?|cities|countries|show|list|tell|see|in total|money|come|came|amount|expenses?|sum|away|home|road|recently|and|took|taken|take|made|did|been|up)\b|[?？.,!'"]/gi;
/** 「钱都去哪了」 is about the money. */
const MONEY_WENT = /钱(?:都|全|到底|究竟|又)*(?:花)?(?:去|跑|到|溜)/;
const WHEN = /什么时候|几时|哪天|几号|哪年|几月|哪个月|(?:多久|多长时间|(?:几|多少)(?:天|个月))没|\bwhen\b|\bwhat (?:date|day)\b/i, COUNT = new RegExp(`(?:几|多少)${TIMES}|\\bhow many (?:trips|vacations|holidays|getaways|times)\\b`, "i"), LONG = /几天|多少天|多久|多长时间|\bhow long\b|\bhow many (?:days|nights)\b/i;
const WHERE = /去(?:了|过|咗)?(?:哪|边度|(?:些)?什么地方|几个)|有哪些|\bwhere\b|\bwhat places\b|\bwhich (?:places|cities|countries)\b|^(?:(?:show|list)(?: me)? )?(?:all )?(?:of )?(?:my|our) trips?$|列表|清单|地图/i;
const LAST = new RegExp(`(?:多久|多长时间|(?:几|多少)(?:天|个月))没|上(?:一)?${TIMES}|最近(?:的)?(?:一)?${TIMES}|\\b(?:last|latest|previous|most recent|recent)\\b(?! (?:year|month|week|summer|winter|spring|fall|autumn))`, "i"), FIRST = new RegExp(`(?:第一|头一)${TIMES}|\\bfirst\\b`, "i"), MOST = /最贵|最(?:多|大)|\bmost expensive\b|\bpriciest\b|\bdearest\b|\bbiggest\b|\bcost (?:me )?(?:the )?most\b|\bspen[dt] (?:the )?most\b/i, LONGEST = /最长|\blongest\b/i;

type Name = { said: string; area: Area; whole?: true };
const plain = (s: string): string => plainly(s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase());
/** How people say some of them besides. */
const ALSO: readonly (readonly [string, string])[] = [["korea", "KOR"], ["南韩", "KOR"], ["uk", "GBR"], ["england", "GBR"], ["britain", "GBR"], ["英格兰", "GBR"], ["hk", "HKG"], ["holland", "NLD"], ["turkey", "TUR"], ["dubai", "ARE"], ["迪拜", "ARE"]];
const escaped = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Every name a place goes by: in Chinese, in English, the towns that count as it; and the countries. */
let names: Name[] | undefined;
function named(): Name[] {
  if (names) return names;
  const out: Name[] = [];
  for (const by of TOWNS.values()) for (const [town, area] of by) {
    // (one that is a word besides is only a place where its own name is written)
    if (town.length > 4) out.push({ said: plain(town), area });
    for (const en of [area.en, area.en.replace(/^(?:Greater|Metro) /, "")]) out.push({ said: plain(en.replace(/,.*$/, "")), area });
    for (const zh of [area.zh, area.zh.replace(/^大(?=..)/, "")]) if (zh.length > 1) out.push({ said: plain(zh), area });
  }
  for (const l of LAND.values()) for (const said of [plain(l.zh), plain(l.en), ...ALSO.filter(([, code]) => code === l.code).map(([said]) => said)]) out.push({ said, area: { id: l.en, in: l.code, zh: l.zh, en: l.en }, whole: true });
  for (const [said, zh, en] of [["美国", "美国", "the US"], ["usa", "美国", "the US"], ["the us", "美国", "the US"], ["the states", "美国", "the US"], ["欧洲", "欧洲", "Europe"], ["europe", "欧洲", "Europe"]] as const) out.push({ said, area: { id: en, in: en === "Europe" ? "EUROPE" : "US", zh, en }, whole: true });
  return (names = [...new Map(out.map((n) => [`${n.said}|${n.area.id}`, n])).values()].sort((a, b) => b.said.length - a.said.length));
}
const EUROPE = new Set("GBR IRL FRA ITA ESP PRT DEU AUT CHE NLD BEL LUX DNK SWE NOR FIN ISL CZE HUN POL GRC HRV MLT CYP ROU BGR SVN SVK EST LVA LTU UKR EUR".split(" "));
/** Was this trip there? */
function at(trip: Trip, { area, whole }: Name): boolean {
  if (!whole) return trip.places.some((p) => p.id === area.id);
  return trip.places.some((p) => (area.in === "EUROPE" ? EUROPE.has(p.in) : area.in === "US" ? !LAND.has(p.in) && p.in !== "EUR" && !/^(?:BC|AB|SK|MB|ON|QC|NB|NS|PE|NL|YT|NT|NU)$/.test(p.in) : p.in === area.in));
}

/** The trips that are asked about; null where the question is about something else, or this book has none at all. */
export function tripAsked(text: string, book: Store, today: Day): TripsTold | null {
  const own = rawOf(book), all = tripsOf(own);
  if (!all.length) return null;
  // (「最近」 before a trip says which one, and no stretch of days)
  const store = inOne(book), time = read(text, store, today).parts.find((p) => p.kind === "time" && !p.not && !/^(?:最近|近来|lately|recently|recent)$/i.test(p.text));
  let left = plain(time ? `${text.slice(0, time.at)} ${text.slice(time.end)}` : text).replace(/\s+/g, " ").trim();
  // (said by people from there: 「上次回国花了多少」)
  left = left.replace(/回国/g, "回中国").replace(/在国内/g, "在中国");
  const spoken = SAID.test(left) && !MONEY_WENT.test(left);
  // (the longest name there is in it; of several places of one name, one that was gone to)
  const here = named().filter(({ said }) => (/^[\x20-\x7e]+$/.test(said) ? new RegExp(`(?:^|[^a-z])${escaped(said)}(?![a-z])`).test(left) : left.includes(said)));
  const longest = here[0] && here.filter((n) => n.said === here[0]!.said), name = longest?.find((n) => all.some((x) => at(x, n))) ?? longest?.[0];
  if (!name && !spoken) return null;
  if (name && name.area.id === all[0]!.home?.id) return null;
  // (a place where nobody was is only asked about where it is said that one went there; and a kind of spending, where it is said to be there: 「东京饭店」 is a restaurant)
  const been = !!name && all.some((x) => at(x, name)), to = name && escaped(name.said);
  const going = !name || new RegExp(`(?:去|到|飞|在|喺|回)(?:了|过|咗)?(?:的)?${to}|${to}(?:[那嗰这]?(?:个)?[次趟回]|之行|之旅|旅行|旅游|的)|(?:^|[^a-z])(?:to|in|visit(?:ed|ing)?|around|at) ${to}(?![a-z])|${to}(?: \\w+)? (?:trip|vacation|holiday)`, "i").test(left);
  if (name && !been && !going) return null;
  if (name) left = left.replace(name.said, " ");
  // what else is said: nothing, or one kind of spending
  const kind = kindIn(left, store, today);
  if (kind === undefined || (kind && (!going || (name && !been)))) return null;
  const inTime = time?.when ? all.filter((x) => x.from <= time.when!.to && x.to >= time.when!.from) : all, there = name ? inTime.filter((x) => at(x, name)) : inTime;
  const one = LAST.test(left) ? "last" : FIRST.test(left) ? "first" : LONGEST.test(left) ? "longest" : MOST.test(left) && !kind ? "most" : undefined;
  const pick = one === "last" ? there.slice(0, 1) : one === "first" ? there.slice(-1) : one === "longest" ? [...there].sort((a, b) => b.days - a.days).slice(0, 1) : one === "most" ? [...there].sort((a, b) => b.sums[0]!.spent - a.sums[0]!.spent).slice(0, 1) : there;
  const what = kind ? "cost" : WHEN.test(left) ? "when" : COUNT.test(left) ? "count" : LONG.test(left) ? "days" : WHERE.test(left) ? "where" : "cost";
  let only: TripsTold["only"];
  if (kind) {
    const lines = pick.flatMap((x) => x.lines).filter((r) => r.classified.category !== null && kind.includes(r.classified.category)).map((r) => ({ id: r.txn.id, ...counted(r) })), { currency } = pick[0]?.sums[0] ?? { currency: "CAD" }, mine = lines.filter((l) => l.currency === currency);
    only = { categories: kind, amount: -total(mine.map((l) => l.amount)), currency, ids: mine.map((l) => l.id) };
  }
  // (a town abroad is a part of the trip to its country; of one nearer by, where most of its days were is the whole of it)
  let part: TripsTold["part"];
  const [only1] = pick;
  if (name && !name.whole && !kind && pick.length === 1 && only1!.places.length > 1 && (only1!.lands || only1!.places[0]!.id !== name.area.id)) {
    const { currency } = only1!.sums[0]!, mine = only1!.lines.filter((r) => whereOf(r.txn)?.area.id === name.area.id).map((r) => ({ id: r.txn.id, ...counted(r) })).filter((l) => l.currency === currency);
    if (mine.length) part = { amount: -total(mine.map((l) => l.amount)), currency, ids: mine.map((l) => l.id) };
  }
  return { about: "trips", trips: pick, what, ...(part ? { part } : {}), ...(time?.when ? { when: time.when } : {}), ...(name ? { place: { zh: name.area.zh, en: name.area.en } } : {}), ...(only ? { only } : {}), ...(one ? { one } : {}) };
}

/** What is left of a question without the words round it: null, nothing; categories, when it is the words for a kind of spending; undefined, something else. */
function kindIn(text: string, store: Store, today: Day): string[] | null | undefined {
  const bare = text.replace(ROUND_EN, " ").replace(ROUND_ZH, " ").replace(/\s+/g, " ").trim();
  if (!bare) return null;
  const { parts } = read(bare, store, today), kinds = queryIndex(store).kinds;
  const [only] = parts;
  return parts.length === 1 && only!.kind === "category" && !only!.not && only!.ids?.length && only!.ids.every((id) => kinds.get(id) === "expense") ? only!.ids : undefined;
}
