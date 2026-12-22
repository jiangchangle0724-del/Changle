// 说一句话找: "周六晚上带娃，免费的，列治文" is a day, a part of it, who's coming, a price and a place, and
// what's left are words to look for. Rules, not an AI: it answers as you type, on the phone, with no
// key and no cost. What it understood is said back as chips, each of which can be taken off.
import { AREA_LABEL, CATEGORY_LABEL, shortDate, weekday, WEEKDAY, type Pair } from "../labels";
import { fold, matches } from "../search";
import { addDays } from "../time";
import type { Area, Category } from "../types";
import { fridayEvening, isOver, km, onDay, PASS, weekendOf, type World } from "./days";
import { dayOf, type Ev } from "./ev";

export interface Said {
  /** What it's called on its chip, and the words of the sentence it came from. */
  label: string;
  src: string;
}
export interface Ask {
  days: string[] | null;
  /** From this hour to that one. */
  part: [number, number] | null;
  cats: Category[];
  area: Area | null;
  /** 0: free only. */
  max: number | null;
  tag: string | null;
  words: string[];
  said: Said[];
  /** A day was asked for that's past the last one there is. */
  late?: boolean;
}

const DAYS_ZH = "日一二三四五六";
const NAMED: [RegExp, string, Pair][] = [
  [/平安夜|圣诞夜|christmas eve/, "12-24", ["平安夜", "Christmas Eve"]],
  [/圣诞(节)?(当天|那天)|christmas day/, "12-25", ["圣诞节", "Christmas Day"]],
  [/节礼日|boxing day/, "12-26", ["节礼日", "Boxing Day"]],
  [/跨年夜?|年三十|new year'?s eve|\bnye\b/, "12-31", ["跨年夜", "New Year's Eve"]],
  [/元旦|new year'?s day/, "01-01", ["元旦", "New Year's Day"]],
];
const PARTS: [RegExp, [number, number], Pair][] = [
  [/深夜|半夜|很晚|late night/, [21, 30], ["深夜", "late"]],
  [/晚上|夜里|晚间|傍晚|evening|\bnight\b/, [17, 30], ["晚上", "evening"]],
  [/下午|午后|afternoon/, [12, 18], ["下午", "afternoon"]],
  [/中午|noon|lunch/, [11, 14], ["中午", "midday"]],
  [/早上|上午|早晨|一早|morning/, [5, 12], ["上午", "morning"]],
];
const AREAS: [RegExp, Area][] = [
  [/列治文|里士满|richmond/, "richmond"],
  [/本拿比|本那比|铁道镇|burnaby|metrotown|brentwood/, "burnaby"],
  [/南素里|素里|白石|surrey|white rock|delta/, "surrey"],
  [/北岸|北温(哥华)?|西温(哥华)?|north shore|north van(couver)?|west van(couver)?|lonsdale/, "north-shore"],
  [/高贵林|三联市|满地宝|新西敏|新西|coquitlam|port moody|\bpoco\b|new west(minster)?|tri-?cities/, "tri-cities"],
  [/兰里|菲沙|阿伯斯福德|langley|abbotsford|fraser valley|maple ridge/, "langley"],
  [/温哥华市?|市中心|downtown|\bdt\b|gastown|kits(ilano)?|\bubc\b|vancouver/, "vancouver"],
];
/** Ways of saying a kind that its own name doesn't have. */
const KINDS: [RegExp, Category[], Pair][] = [
  [/约会|两个人|浪漫|date night|romantic|\bdate\b/, ["shows", "concerts", "arts", "festivals", "food"], ["适合约会", "for a date"]],
  [/交朋友|认识(新)?(人|朋友)|社交|脱单|meet people|make friends|mixer|networking/, ["social"], ["交朋友", "meet people"]],
  [/好吃的|吃(点|喝|的|东西)|美食|夜市|市集|集市|food|market/, ["food", "festivals"], ["吃喝市集", "food & markets"]],
  [/蹦迪|夜店|电音|酒吧|夜生活|club(bing)?|\bedm\b|nightlife/, ["nightlife"], ["夜生活", "nightlife"]],
  [/看展|展览|博物馆|美术馆|画廊|museum|gallery|exhibition/, ["arts"], ["看展", "arts"]],
  [/找工作|招聘|求职|实习|jobs?\b|career|hiring/, ["career"], ["找工作", "jobs"]],
];
const TAGS: [RegExp, string, Pair][] = [
  [/带娃|遛娃|带(小)?孩子?|小朋友|小孩|孩子|亲子|宝宝|儿童|kids?\b|children|family|toddler|baby/, "k", ["带娃", "with kids"]],
  [/下雨天?|室内|indoors?|rainy/, "i", ["室内", "indoors"]],
  [/户外|室外|outdoors?|outside/, "o", ["户外", "outdoors"]],
  [/新移民|newcomers?/, "n", ["新移民", "newcomers"]],
  [/留学生|学生|students?/, "s", ["学生", "students"]],
];
/** Words that ask rather than say: taken off before looking. */
const FILL_ZH = /^(?:有没有|有什么|有啥|有哪些|去哪里?|去哪儿|哪里有?|哪儿有?|哪|什么|帮我|给我|我想|我要|想要|想去|想看|想|要|推荐|适合|可以|能|找|去|看|玩|听|逛|的|和|跟|在|有|附近|那种|一个|一场|一些|人)+|(?:的|活动|节目|吗|呢|啊|吧|玩|地方|好玩|附近|一下|去处)+$/g;
const FILL_EN = new Set("a an the in at on for with to of and or do is are any some what whats what's where things thing something anything stuff event events near around me my go going see watch find show happening this that next best good fun cool".split(" "));

export function understand(q: string, w: Pick<World, "lang" | "today" | "first" | "to">): Ask {
  const zh = w.lang === "zh";
  const L = (p: Pair) => (zh ? p[0] : p[1]);
  const ask: Ask = { days: null, part: null, cats: [], area: null, max: null, tag: null, words: [], said: [] };
  let rest = ` ${fold(q)} `;
  const take = (re: RegExp, then: (m: RegExpExecArray) => string | null) => {
    const m = re.exec(rest);
    if (!m) return;
    const label = then(m);
    if (label === null) return;
    rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
    ask.said.push({ label, src: m[0].trim() });
  };
  const day = (d: string, label?: string): string | null => {
    if (d > w.to) ask.late = true;
    if (d < w.first || d > w.to) return null;
    ask.days = [d];
    return label ?? (zh ? `${WEEKDAY.zh[weekday(d)]} ${+d.slice(5, 7)}/${+d.slice(8, 10)}` : `${WEEKDAY.en[weekday(d)]} ${shortDate(d, "en")}`);
  };
  const next = (md: string) => [w.today.slice(0, 4), String(+w.today.slice(0, 4) + 1)].map((y) => `${y}-${md}`).find((d) => d >= w.first) ?? "";
  const on = () => ask.days !== null;

  take(/今晚|tonight/, () => ((ask.part = [17, 30]), day(w.today) ? L(["今晚", "tonight"]) : null));
  if (!on()) take(/明晚|tomorrow night/, () => ((ask.part = [17, 30]), day(addDays(w.today, 1)) ? L(["明晚", "tomorrow night"]) : null));
  if (!on()) take(/今天|today/, () => day(w.today, L(["今天", "today"])));
  if (!on()) take(/大后天/, () => day(addDays(w.today, 3)));
  if (!on()) take(/后天|day after tomorrow/, () => day(addDays(w.today, 2)));
  if (!on()) take(/明天|tomorrow/, () => day(addDays(w.today, 1), L(["明天", "tomorrow"])));
  for (const [re, md, name] of NAMED) if (!on()) take(re, () => day(next(md), L(name)));
  if (!on())
    take(/(这|本)?(个)?周末|礼拜天?末|(this )?weekend/, () => {
      const wk = weekendOf(w.today, w.to).days;
      if (!wk.length) return null;
      ask.days = wk;
      return L(["这个周末", "this weekend"]);
    });
  if (!on())
    take(new RegExp(`(下)?(?:个)?(?:周|星期|礼拜)([${DAYS_ZH}天])`), (m) => {
      const wd = m[2] === "天" ? 0 : DAYS_ZH.indexOf(m[2]);
      let d = addDays(w.today, (wd - weekday(w.today) + 7) % 7);
      // 下周三: the one in the week after this (weeks start on Monday)
      if (m[1]) {
        const monday = addDays(w.today, 7 - ((weekday(w.today) + 6) % 7));
        d = addDays(monday, (wd + 6) % 7);
      }
      return day(d);
    });
  if (!on())
    take(/\b(next )?(sun|mon|tues?|wed(nes)?|thu(rs)?|fri|satur|sat)(day)?\b/, (m) => {
      const wd = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(m[2].slice(0, 3));
      return day(addDays(w.today, ((wd - weekday(w.today) + 7) % 7) + (m[1] ? 7 : 0)));
    });
  const md = (m: string, d: string) => next(`${m.padStart(2, "0")}-${d.padStart(2, "0")}`);
  if (!on()) take(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/, (m) => day(md(m[1], m[2])));
  if (!on()) take(/\b(\d{1,2})\/(\d{1,2})\b/, (m) => day(md(m[1], m[2])));
  if (!on()) take(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})\b/, (m) => day(md(String("janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[1]) / 3 + 1), m[2])));
  if (!on())
    take(/([^\d月\s]|\s|^)(\d{1,2})\s*[号日]/, (m) => {
      if (/月\s*$/.test(rest.slice(0, m.index + 1))) return null;
      for (let d = w.first; d <= w.to; d = addDays(d, 1)) if (+d.slice(8, 10) === +m[2]) return day(d);
      return null;
    });

  for (const [re, part, name] of PARTS) if (!ask.part) take(re, () => ((ask.part = part), L(name)));
  take(/不(花|要)钱|免费|\bfree\b/, () => ((ask.max = 0), L(["免费", "free"])));
  if (ask.max === null) take(/(?:under |less than |below )?\$?\s*(\d{1,3})\s*(?:块钱?|刀|元|加币|dollars|bucks)?\s*(?:以内|以下|之内|内)|(?:under|less than|below) \$?(\d{1,3})|\$\s*(\d{1,3})/, (m) => ((ask.max = +(m[1] ?? m[2] ?? m[3])), zh ? `$${ask.max} 以内` : `under $${ask.max}`));
  for (const [re, area] of AREAS) if (!ask.area) take(re, () => ((ask.area = area), L(AREA_LABEL[area])));
  for (const [re, tag, name] of TAGS) if (!ask.tag) take(re, () => ((ask.tag = tag), L(name)));
  for (const [re, cats, name] of KINDS) if (!ask.cats.length) take(re, () => ((ask.cats = cats), L(name)));

  for (let word of rest.split(/[\s　,，、;；.。!！?？~～"“”'‘’()（）]+/)) {
    word = word.replace(FILL_ZH, "");
    // (a letter alone is what's left of "what's" or "women's")
    if (!word || /^[a-z]$/.test(word) || FILL_EN.has(word) || ask.words.includes(word)) continue;
    ask.words.push(word);
    ask.said.push({ label: word, src: word });
  }
  ask.words = ask.words.slice(0, 6);
  return ask;
}

const texts = new WeakMap<Ev, string>();
/** Everything an event can be found by: its names, sentence, place, area, kind and source, in both languages. */
function textOf(e: Ev): string {
  let t = texts.get(e);
  if (t === undefined) {
    const pair = (p: readonly string[] | undefined) => (p ? p.join(" ") : "");
    t = fold([e.t, e.o, e.x, e.v, e.d, e.n, e.r ? pair(AREA_LABEL[e.r]) : "", e.c ? pair(CATEGORY_LABEL[e.c]) : "", e.f ? "免费 free" : "", e.l ? "中文 chinese" : ""].filter(Boolean).join("\n"));
    texts.set(e, t);
  }
  return t;
}

const inPart = (e: Ev, [from, to]: [number, number]) => {
  if (e.k) return true;
  let h = +e.a.slice(11, 13) + +e.a.slice(14, 16) / 60;
  if (h < 5) h += 24;
  return h >= from && h < to;
};

/** The events a sentence asks for, not over yet. */
export function findIn(w: World, ask: Ask): Ev[] {
  const friday = weekendOf(w.today, w.to).friday;
  return w.evs.filter((e) => {
    if (isOver(e, w.now) || dayOf(e.b ?? e.a) < w.first) return false;
    if (ask.days && !ask.days.some((d) => onDay(e, d) && (ask.days!.length === 1 || d !== friday || dayOf(e.a) !== d || fridayEvening(e)))) return false;
    if (ask.part && !(dayOf(e.a) < (ask.days?.[0] ?? w.first)) && !inPart(e, ask.part)) return false;
    if (ask.area && e.r !== ask.area) return false;
    if (ask.max !== null && !e.f && !(ask.max > 0 && e.p !== undefined && e.p <= ask.max)) return false;
    if (ask.tag && !(e.q?.includes(ask.tag) || (ask.tag === "k" && e.c === "family") || (ask.tag === "o" && e.c === "outdoors"))) return false;
    if (ask.cats.length && !(e.c && ask.cats.includes(e.c))) return false;
    return matches(textOf(e), ask.words);
  });
}

/** Whom it's for, asked by the die (帮我挑). */
export const MOODS = [
  { key: "any", name: ["都行", "Anything"], toy: "all" },
  { key: "kids", name: ["带娃", "With kids"], toy: "family" },
  { key: "date", name: ["约会", "A date"], toy: "social" },
  { key: "friends", name: ["跟朋友", "With friends"], toy: "nightlife" },
  { key: "free", name: ["不花钱", "Free"], toy: "free" },
] as const;
export type Mood = (typeof MOODS)[number]["key"];

/** What the die may land on: the view's events that suit, each as likely as it's worth going to. */
export function candidates(list: Ev[], mood: Mood, me?: { lat: number; lon: number }): { e: Ev; w: number }[] {
  const ok = (e: Ev): boolean => {
    const c = e.c ?? "social";
    if (mood === "kids") return c === "family" || !!e.q?.includes("k") || (c === "festivals" && !e.lib) || c === "outdoors";
    if (mood === "date") return !e.lib && ["shows", "concerts", "arts", "festivals", "food", "outdoors"].includes(c) && !e.q?.includes("k");
    if (mood === "friends") return !e.lib && ["nightlife", "social", "food", "festivals", "concerts", "outdoors"].includes(c);
    if (mood === "free") return e.f === 1;
    return true;
  };
  return list
    .filter((e) => ok(e) && !e.st && e.k !== 2 && !PASS.test(e.o ?? e.t))
    .map((e) => {
      let weight = (e.w ? 4 : 1) * (e.g ? 2.5 : 1) * (e.lib ? 0.25 : 1);
      if (me && e.y !== undefined && e.z !== undefined) weight *= 1 / (1 + km(me, e.y, e.z) / 12);
      return { e, w: weight };
    });
}
