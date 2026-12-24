// A small, offline reader for the same choices as the server's one-line start. It runs on the phone,
// so it has to know a lot of words (words.ts, days.ts): 「周六晚上在 richmond 跟朋友吃自助烤肉」 is a day,
// a time, an area, who with, and two kinds of food that belong together. What it can't use it leaves
// alone, and what someone doesn't eat or want to pay is never taken for something to look for.
import type { Area } from "./areas";
import { DINNER, LUNCH, RANGES, RANGE_MODES, vancouverClock } from "./clock";
import { CUISINES, MENU, cuisinesNamed } from "./cuisines";
import { NUMBER, dayOf, daysSaid, numberOf, type DaySaid } from "./days";
import { CANT, CANT_IDS, cleanIntent, cleanWords, type Intent } from "./intent";
import { HAS, HAS_IDS } from "./has";
import { MAX_CUSTOM } from "./limits";
import { NO_LIMITS } from "./types";
import type { AllergyLevel, CuisineId, CustomItem, Limits, RangeId } from "./types";
import type { OccasionId } from "./occasion";
import { ANYWHERE, AREAS, COMPANY, EDIBLES, ELSEWHERE, FROM_THERE, LATE, MANY, MEALS, NEAR, NOT_FAR, OPEN_NOW, PLACES, SEARCHED, VAGUE, WALKABLE, matches, names, simple, type Edible, type Found } from "./words";

/** A stretch of the line that has been read. */
type Span = [start: number, end: number];
const spans = (line: string, re: RegExp): Span[] => [...line.matchAll(re)].map((m) => [m.index, m.index + m[0].length]);

// ---- the time ----

const AMPM = "([ap])\\.?m\\b\\.?";
const CLOCK = new RegExp(
  `(${NUMBER})\\s*(?:点(?:(半)|(一刻|三刻)|\\s*(${NUMBER})\\s*分|\\s*([0-5]\\d)(?!\\d|\\s*[个人位])|钟|整)?|[:：]\\s*(\\d{2}))\\s*(?:${AMPM})?|(${NUMBER})\\s*${AMPM}`,
  "g",
);
/** "at 7", "around 7", "7ish": a time with nothing after it that makes it a number of something else. */
const NOT_OF = "(?![\\d%$:.]|\\s*(?:am|pm|a\\.m|p\\.m|people|ppl|of us|persons?|guests|min|km|k\\b|st\\b|nd\\b|rd\\b|th\\b|dollars?|bucks|ave|street|个|人|位|块|刀|元|公里|分))";
const AT = new RegExp(`(?:\\bat|\\baround|\\babout|\\bby|\\bafter|\\bpast|@)\\s*(\\d{1,2})(?:\\s*ish|\\s*o'?clock)?${NOT_OF}|\\b(\\d{1,2})\\s?ish\\b`, "g");
/** Right after a day: "tmr 7", "sat 7". */
const BARE = new RegExp(`^\\s+(\\d{1,2})${NOT_OF}`);
const PERIOD = /(?:跨年|平安|圣诞|新年|除夕)夜|下午|傍晚|晚上|今晚|明晚|听晚|夜晚|中午|上午|早上|今早|明早|朝早|凌晨|半夜|morning|afternoon|evening|night|tonight|tonite/g;
const MORNING = /早茶|早餐|早饭|早点|早上|今早|明早|朝早|上午|早晨|早午餐|breakfast|brunch|morning/;

/** A meal at a bare 1 to 9 o'clock is in the afternoon or the evening, unless it's a morning one. Past 24: after midnight, that night. */
function hourOf(hour: number, before: string, line: string): number {
  const said = [...before.matchAll(PERIOD)].pop()?.[0] ?? (/宵夜|夜宵|深夜|late[- ]night/.test(line) ? "晚上" : undefined);
  if (said && /凌晨|半夜/.test(said)) return hour === 12 || hour < 5 ? (hour % 12) + 24 : hour;
  if (said && /晚|夜|evening|night|tonite/.test(said)) return hour === 12 || hour < 5 ? (hour % 12) + 24 : hour < 12 ? hour + 12 : hour;
  if (said && /下午|afternoon/.test(said)) return hour < 12 ? hour + 12 : hour;
  if (said === "中午") return hour < 5 ? hour + 12 : hour;
  if (said) return hour;
  // (Nobody has dim sum at half past two in the night.)
  return hour >= 1 && hour <= (MORNING.test(line) ? 5 : 9) ? hour + 12 : hour;
}

interface Clock {
  /** Minutes after midnight; past 24 hours: after midnight, that night. */
  minutes?: number;
  /** 凌晨, "1 am": the small hours of the day named, not the night after it. */
  small?: boolean;
  read: Span[];
}
function clockOf(line: string, days: DaySaid[]): Clock {
  const read: Span[] = [];
  let minutes: number | undefined;
  let small = false;
  for (const m of line.matchAll(CLOCK)) {
    const hour = numberOf(m[1] ?? m[8]);
    const minute = m[2] ? 30 : m[3] ? (m[3] === "一刻" ? 15 : 45) : m[4] ? numberOf(m[4]) : Number(m[5] ?? m[6] ?? 0);
    const half = m[7] ?? m[9];
    if (hour > 24 || minute > 59 || (half && (hour < 1 || hour > 12))) continue;
    const before = line.slice(0, m.index);
    // 近一点, 便宜一点, 一点点: "a bit", not one o'clock, unless a day or a part of the day says so.
    if (m[1] === "一" && !m[2] && !m[3] && !m[4] && !m[5] && !m[6] && !half && !/(?:中午|下午|晚上|今晚|明晚|凌晨|早上|上午|今天|明天|后天|[周期拜][一二三四五六日天])\s*$/.test(before)) continue;
    read.push([m.index, m.index + m[0].length]);
    if (minutes !== undefined) continue;
    // "Friday 12 am" is that night's midnight; "1 am" is 1 am.
    minutes = (half ? (half === "a" && hour < 6 ? hour + 24 : half === "a" && hour === 12 ? 24 : (hour % 12) + (half === "p" ? 12 : 0)) : hourOf(hour, before, line)) * 60 + minute;
    small = (half === "a" && hour < 6) || (!half && /(?:凌晨|半夜)[^晚]*$/.test(before));
  }
  for (const m of line.matchAll(AT)) {
    const hour = Number(m[1] ?? m[2]);
    if (hour < 1 || hour > 23) continue;
    read.push([m.index, m.index + m[0].length]);
    minutes ??= hourOf(hour, line.slice(0, m.index), line) * 60;
  }
  for (const d of days) {
    const m = line.slice(d.end).match(BARE);
    if (!m || +m[1] < 1 || +m[1] > 23) continue;
    read.push([d.end, d.end + m[0].length]);
    minutes ??= hourOf(+m[1], line.slice(0, d.end), line) * 60;
  }
  return { minutes, small, read };
}

/** "一小时后", "in 2 hours": minutes from now. */
const LATER = new RegExp(`(半|${NUMBER})\\s*个?\\s*(半)?\\s*(小时|钟头|分钟)\\s*(?:以后|之后|后)|\\bin\\s+(an?|half an|\\d+)\\s*(hours?|hrs?|mins?|minutes?)\\b`, "g");
function laterBy(line: string): { minutes?: number; read: Span[] } {
  const m = [...line.matchAll(LATER)][0];
  if (!m) return { read: [] };
  const n = m[1] ? (m[1] === "半" ? 0.5 : numberOf(m[1]) + (m[2] ? 0.5 : 0)) : m[4] === "half an" ? 0.5 : /^an?$/.test(m[4]) ? 1 : Number(m[4]);
  return { minutes: Math.round(n * (/分|min/.test(m[3] ?? m[5]) ? 1 : 60)), read: [[m.index, m.index + m[0].length]] };
}

// ---- how far ----

const MODE = "(走路|步行|行路|\\bwalk(?:ing)?\\b|开车|驾车|车程|揸车|\\bdriv(?:e|ing)\\b)";
const AMOUNT = `(半|${NUMBER})\\s*(?:个)?\\s*(小时|hours?\\b|hrs?\\b|分钟|分|mins?\\b|minutes?\\b)`;
const TRAVEL_FIRST = new RegExp(`${MODE}\\s*(?:大概|大约|约)?\\s*(?:${AMOUNT}|(\\d+))`);
const TRAVEL_LAST = new RegExp(`${AMOUNT}\\s*(?:的)?\\s*${MODE}`);
const KM = new RegExp(`(半|\\d+(?:\\.\\d)?|${NUMBER})\\s*(?:公里|km\\b|kms\\b|kilomet(?:er|re)s?\\b)`);
/** "五分钟能到的", "10 mins away": by car, unless it says otherwise. */
const AWAY = new RegExp(`${AMOUNT}\\s*(?:以内|之内|内)?\\s*(?:能到|就到|可以到|到得了|到的|的路程|路程|的距离|距离|away\\b)`);
const TIMED = (Object.keys(RANGES) as RangeId[]).filter((r) => RANGES[r].minutes);

/** How far on foot or by car: "走路十分钟", "walk 18 min", "10分钟走路", "开车半小时"; or "5公里以内". */
function travel(line: string): RangeId | undefined {
  const first = line.match(TRAVEL_FIRST);
  const last = line.match(TRAVEL_LAST);
  if (first ?? last) {
    const [mode, amount, unit] = first ? [first[1], first[2] ?? first[4], first[3]] : [last![3], last![1], last![2]];
    const n = amount === "半" ? 0.5 : numberOf(amount);
    const minutes = /小时|hour|hr/.test(unit ?? "") ? n * 60 : n;
    return RANGE_MODES[/走路|步行|行路|walk/.test(mode) ? "walk" : "drive"].reduce((a, b) => (Math.abs(RANGES[b].minutes! - minutes) < Math.abs(RANGES[a].minutes! - minutes) ? b : a));
  }
  const away = line.match(AWAY);
  if (away) {
    const minutes = (away[1] === "半" ? 0.5 : numberOf(away[1])) * (/小时|hour|hr/.test(away[2]) ? 60 : 1);
    return RANGE_MODES.drive.reduce((a, b) => (Math.abs(RANGES[b].minutes! - minutes) < Math.abs(RANGES[a].minutes! - minutes) ? b : a));
  }
  const km = line.match(KM);
  if (!km) return undefined;
  const meters = (km[1] === "半" ? 0.5 : /^[\d.]+$/.test(km[1]) ? Number(km[1]) : numberOf(km[1])) * 1000;
  return TIMED.reduce((a, b) => (Math.abs(RANGES[b].meters - meters) < Math.abs(RANGES[a].meters - meters) ? b : a));
}

// ---- how many, how much ----

const COUNT_EN = "one two three four five six seven eight nine ten".split(" ");
const PEOPLE = new RegExp(`\\b(?:for|the|party of|group of) (${COUNT_EN.join("|")})\\b(?: of us| people)?|(${NUMBER})\\s*(?:个(?:大)?人|个朋友|个同事|个同学|人(?!均)|位|口人)|\\b(?:for|party of|table for|group of|table of)\\s+(\\d{1,2})\\b(?!\\s*(?::|am\\b|pm\\b|min|hour|night|day|\\$|dollars?|bucks))|\\b(\\d{1,2})\\s*(?:people|ppl|persons|pax|guests|of us)\\b`, "g");

/** 四大两小: four adults and two children. */
const WITH_KIDS = new RegExp(`${NUMBER}大${NUMBER}小`);

const TO = "\\s*(?:-|–|~|到|至|to)\\s*";
const MONEY = [
  // 40一个人, 四十块一个人; 十一个人 is eleven people.
  new RegExp(`(?:不超过|不要超过|最多|低于|少于)?\\s*\\$?(\\d+|[一二两三四五六七八九]百[零一二三四五六七八九十]*|${NUMBER}(?=\\s*[刀块元]))()\\s*(?:刀|块钱?|元|dollars?|bucks)?\\s*(?:一个人|每人|一人|一位|/人|per person|a person|a head|each\\b|pp\\b)`),
  new RegExp(`(?:人均|每人|每个人|per person)\\s*(?:大概|大约|约|不超过|最多|控制在|不要超过)?\\s*\\$?\\s*(${NUMBER})(?:${TO}\\$?(${NUMBER}))?\\s*(?:刀|块钱?|元|加币|加元)?\\s*(?:以内|以下|之内|左右)?`),
  new RegExp(`(?:预算|budget)\\s*(?:大概|大约|约|是|在|控制在|不超过|around|about|is|of|under)?\\s*\\$?\\s*(${NUMBER})(?:${TO}\\$?(${NUMBER}))?\\s*(?:刀|块钱?|元|加币|加元|dollars?|bucks)?\\s*(?:以内|以下|之内|左右)?`),
  new RegExp(`\\$\\s*(\\d+)(?:${TO}\\$?\\s*(\\d+))?\\s*(?:以内|以下|之内|左右)?`),
  new RegExp(`(${NUMBER})(?:${TO}(${NUMBER}))?\\s*(?:刀|块钱|块(?!肉)|元|加币|加元|dollars?\\b|bucks\\b)\\s*(?:以内|以下|之内|左右)?`),
  /\b(?:under|below|less than|up to|max)\s*\$?\s*(\d+)(?!\s*(?:min|km|k\b|people|ppl|hour|m\b|:|\d))()/,
  new RegExp(`(?:不超过|不要超过|最多|低于|少于)\\s*(${NUMBER})()(?!\\s*(?:分|公里|个|人|小时))`),
  new RegExp(`(${NUMBER})()\\s*(?:以内|以下|之内)`),
];
const CHEAP = /便宜|省钱|吃土|月底没钱|没钱了|学生党|管饱|\bbroke\b|\bcheap(?:er|est)?\b|\binexpensive\b|\bbudget[- ]friendly\b|\bon a budget\b/;
const FAIR = /不要?太?贵|别太贵|唔好太贵|实惠|平价|性价比|划算|平靓正|平[啲嘢]|抵食|\baffordable\b|\breasonabl[ey]\b|\bnot too expensive\b/;

/** What they'd spend, at most: `each`, it says so, or it's only a word (便宜); `all`, it's for everyone together. */
function budgetOf(line: string): { budget?: number; each?: boolean; all?: boolean; read: Span[] } {
  const all = /总共|一共|一桌|总预算|加起来|\b(?:in )?total\b|\baltogether\b/.test(line);
  for (const [i, re] of MONEY.entries()) {
    const m = line.match(re);
    const n = m && numberOf(m[2] || m[1]);
    // The first two say it's for each.
    if (m && n && n >= 8 && n <= (all ? 5000 : 500)) return { budget: n, each: i < 2, all: i > 1 && all, read: [[m.index!, m.index! + m[0].length]] };
  }
  const fair = line.match(FAIR);
  const word = fair ?? line.match(CHEAP);
  return word ? { budget: fair ? 35 : 20, each: true, read: [[word.index!, word.index! + word[0].length]] } : { read: [] };
}

// ---- food: what they want, and what they don't eat ----

/** Nothing particular, or only that it's good: that's what the list is for. */
const ANY = /随便|都行|都可以|都好|都得|是但|求其|无所谓|不挑|看着办|你定|饿|没吃饭|好吃|好食|推荐|介绍|评分|口碑|出名|有名|老字号|本地|当地|特色|人气|热门|吃点好的|吃顿好的|(?:吃|食)(?:什么|啥|乜|咩)|(?:不想|懒得|唔想)(?:做饭|煮饭)|口味|没去过|没吃过|新开|贵一?点|高档|高级|高端|上档次|有档次|(?:吃|搓|撮|整|来)一?顿|吃的|找(?:个|家|间)?(?:地方|餐厅|饭店|饭馆|馆子|店)|搵(?:间|个)?(?:餐厅|地方|嘢食)|\bwhatever\b|\banything\b|\banywhere\b|\bsurprise (?:me|us)\b|\bcomfort food\b|\bhang ?over\b|\bhungover\b|\b(?:something|somewhere) (?:new|good|nice|different|fun|fancy)\b|\bfancy\b|\bfine dining\b|\bupscale\b|\b(?:what|where) can (?:i|we) (?:eat|go)\b|\bwhat'?s good\b|\bcheap eats\b|\bhungry\b|\bstarving\b|\brecommend|\bbest\b|\bgood (?:food|eats|places?|restaurants?)\b|\bpopular\b|\bwhat to eat\b|\bwhere to eat\b/;
const whatever = (line: string): Intent => {
  if (CHAT.test(line)) return {};
  const cant = CANT_IDS.find((id) => CANT[id].said.test(line));
  return cant ? { any: true, cant } : ANY.test(line) ? { any: true } : {};
};

/** Just before a food: they don't want it ("不想吃火锅", "除了日料都行", "no sushi"). 要不吃火锅 and 能不能吃 ask for it. */
const REFUSED = /(?:(?:^|[^要能可想是会吃])(?:不想?吃?|不(?:太|怎么|大)想吃?|不要吃?|不(?:太|怎么|大)?(?:能|会|敢)吃|不可以吃|不喜欢吃?|不(?:爱|太|怎么)吃|不喝|不碰)|吃不(?:了|得|惯)|受不了|(?:^|[^有])没有|(?:不|别)(?:放|加)|别吃?|讨厌|戒|怕|除了|(?:唔想|唔可以|唔钟意|唔好|唔)(?:食得?|要|饮得?)?|吃腻了|(?:刚刚?|才|昨天|昨晚|前天|今天中午|中午)刚?(?:吃|食)(?:过|完|了|咗)|\bjust (?:had|ate)|\bhad|\bno|\bnot|\bexcept(?: for)?|\banything but|\bdon'?t (?:want|like|eat)|\bdoesn'?t (?:like|eat)|\bcan(?:'?t|not) (?:eat|have)|\bwithout|\bavoid|\bhates?|\btired of|\bsick of|\bnot (?:feeling|in the mood for|up for|into)|\bno more|\benough)\s*(?:太|any |吃)?\s*$/;
/** They don't eat it at all, rather than not tonight: it goes on their diet card. */
const DIET = /(?:不吃|不(?:太|怎么|大)?(?:能|会|敢)吃|不可以吃|不(?:太|怎么)吃|吃不(?:了|得|惯)|受不了|不喝|不碰|唔食得?|唔可以食|忌|戒|\bdon'?t eat|\bdoesn'?t eat|\bcan(?:'?t|not) (?:eat|have)|\bavoid)\s*(?:any )?\s*$/;
/** Just after one: "火锅就算了", "日料除外". */
const REFUSED_AFTER = /^\s*(?:(?:就)?算了|除外|以外|之外|(?:已经)?吃(?:腻|够|厌)了?|(?:就)?不(?:要|吃)了?(?=$|[\s，。,.!！]))/;
/** Between two foods that share what was said before the first: 不吃牛肉、羊肉和海鲜. */
const LIST = /^\s*(?:、|\/|和|或者?|跟|与|及|还有|以及|and|or|nor)\s*$/;
/** Between two foods that are one thing: 自助的烤肉, "korean bbq all you can eat", 老北京铜锅涮肉. */
const JOINED = /^(?:[\s的式]{0,2}|(?![^]*[和或跟与及还也想吃喝看做玩来要去不再加配就])[\u3400-\u9fff]{1,3})$/;
const NOT_HOT = /(?:^|[^辣])(?:不辣|不要太辣|别太辣|不太辣|不能太辣|少辣|免辣|走辣|唔辣)|\bnot (?:too |very )?spicy\b|\bnon[- ]spicy\b/;
const HALAL = /清真|穆斯林|回族|\bhalal\b|\bmuslims?\b/;
/** "gluten free", "lactose intolerant", 乳糖不耐. */
const FREE_OF = /^(?:[- ]free\b|\s*intoleran\w*|\s*不耐受?)/;
/** Someone who eats no meat, rather than a vegetarian restaurant. */
const VEGETARIAN = /()(?:vegan|vegetarian)(?: (?:friend|guest|person|colleague|coworker|girlfriend|boyfriend|wife|husband|mom|dad|sister|brother)\b|[- ]friendly\b)|\b(?:one|1|a|two|2|some) (?:vegan|vegetarian)s?\b(?! (?:restaurants?|places?|foods?|spots?|options?))|(我|\bi'?m|\bi am|有人|有个|有一?位|[一两二1-9]个|一位|朋友|同事|她|他|爸|妈|老婆|老公|对象|女友|男友|\bsomeone(?:'s| is)?|\bfriend(?:'s| is)?|\bone(?: person)? is)\s*(?:是|都|只)?\s*(?:吃素|素食|a?\s*vegetarian|a?\s*vegan)/;

interface Foods {
  wanted: Found<Edible>[];
  bans: CuisineId[];
  limits: Limits;
  /** Everything about not eating something: it's no food to look for. */
  read: Span[];
}

function foodsOf(line: string, names: Found<unknown>[]): Foods {
  const limits: Limits = { ...NO_LIMITS, allergies: {}, custom: [] };
  const bans: CuisineId[] = [];
  const wanted: Found<Edible>[] = [];
  const read: Span[] = [];
  // (韩国城吃什么好 is about where, and 奶奶 is no milk.)
  const all = matches(line, EDIBLES).filter((n) => n.value.food !== null && !names.some((x) => x.start <= n.start && x.end >= n.end) && !(/^[牛猪羊鸡鸭]$/.test(n.word) && !(/^(?:$|[\s,，、。;；和跟与及或的了])/.test(line.slice(n.end)) && /(?:^|[\s,，、。;；吃食要爱忌戒碰和跟与及或])$/.test(line.slice(0, n.start)))) && !(n.value.food && /^(?:四川|重庆|湖南|台湾|上海|东北|西北|新疆|陕西|西安|北京|日本|韩国|越南|泰国|菲律宾|马来西亚|潮汕|印度|意大利|法国)$/.test(n.word) && FROM_THERE.test(line.slice(n.end))));
  /** After this food and any others in one list with it: 过敏, or "allergy". */
  const allergic = (from: number) => {
    let i = from;
    for (;;) {
      if (/^\s*(?:都|也|有点|严重)?\s*(?:过敏|allerg)/.test(line.slice(i))) return true;
      const next = all.find((x) => x.start >= i);
      if (!next || !LIST.test(line.slice(i, next.start))) return false;
      i = next.end;
    }
  };
  /** The refused food before this one, when the two are in one list. */
  let last = null as { end: number; diet: boolean; severe: boolean } | null;
  for (const n of all) {
    // (吃辣 is a word of its own: in 不能吃辣 the 吃 belongs to what's before it)
    const before = line.slice(0, n.start) + (/^吃./.test(n.word) ? "吃" : "");
    if (last && !LIST.test(line.slice(last.end, n.start))) last = null;
    const severe: boolean = !!last?.severe || allergic(n.end) || /\ballerg(?:ic|y|ies) to\s*$/.test(before);
    const after = line.slice(n.end).match(FREE_OF)?.[0];
    const free = !!n.value.allergen && (after !== undefined || n.word === "无麸质");
    if (!last && !severe && !free && !REFUSED.test(before) && !REFUSED_AFTER.test(line.slice(n.end))) {
      wanted.push(n);
      continue;
    }
    const diet: boolean = severe || free || !!last?.diet || DIET.test(before);
    const { food, allergen, other } = n.value;
    // 不想吃海鲜 is no seafood place; 不吃海鲜 is somebody's diet, and 辣 always is.
    if (allergen && (diet || !food || allergen.includes("chili"))) {
      for (const a of allergen) if (severe || !limits.allergies[a]) limits.allergies[a] = severe ? "severe" : "avoid";
      if (food?.includes("seafood")) bans.push("seafood");
    } else if (other && !food) limits.custom.push({ name: n.word, level: severe ? "severe" : "avoid" });
    else if (food) bans.push(...food);
    const said = before.match(REFUSED);
    read.push([said ? before.length - said[0].length : n.start, n.end + (free ? (after ?? "").length : 0)]);
    last = { end: n.end, diet, severe };
  }
  if (NOT_HOT.test(line)) limits.allergies.chili ??= "avoid";
  if (HALAL.test(line)) limits.halal = true;
  const veg = line.match(VEGETARIAN);
  if (veg) limits.vegetarian = true;
  return { wanted: veg && !/我|^i/.test(veg[2] ?? "") ? wanted.filter((n) => !n.value.food?.includes("vegetarian")) : wanted, bans, limits, read };
}

/** What eating sounds like: what follows is the food. */
const EAT = /(?:想吃|想食|要吃|去吃|去食|吃|食|喝|饮|撸|涮|尝尝|尝试|品尝|尝一?下|尝|试试|试一?下|来(?:点|个|份|碗|顿)|整(?:点|个)|搞(?:点|个)|找(?:个|家)?)/g;
/** Words around a food that aren't it. */
const AROUND_ZH = /^(?:的|想去|要去|去|约在|约|订位?|预订|到|点儿?|个|些|顿|份|碗|家|一家|一顿|一个|那种|正宗的?|好吃的|最好吃的|新鲜的?|适合|(?:有|能|可以)(?=露台|户外|patio|看球|看比赛|看冰球|现场|live|ktv|k歌|唱歌|唱k|带狗|带猫|带宠物))+|(?:吧|呢|啊|呀|吗|了|的|的店|店|的餐厅|餐厅|餐馆|馆子|饭馆|的地方|那种|之类的?)+$/g;
const NOT_FOOD_ZH = /饿|老板|请客|撮|犒劳|奖励|自己|庆祝|升职|毕业|乔迁|预算|元旦|新年|春节|圣诞|中秋|冬至|感恩|特色|本地|当地|烛光|痛风|糖尿|血[糖压脂]|孕妇|怀孕|哺乳|牙口|胃|减肥|健身|[少低无走][糖油盐脂]|好玩|海边|沙滩|公园|商场|市区|外面|要不|不如|去不去|推荐|介绍|是但|求其|^[^饼餅粉汤湯鹅鵝蟹鸽鴿蛙参參鳗鰻螺蚝蠔藕糕粽]$|上次|老地方|口味|花样|味道|面子|体面|档次|干净|卫生|排队|等位|[份分]?量[大足]|聊天|聊聊|坐坐|坐久|久坐|新开|没去过|没吃过|评分|口碑|出名|有名|老字号|本地人|当地人|服务|什么|啥|咩|乜|哪|随便|都行|都可以|都好|无所谓|别的|其他|人多|热闹|安静|环境|氛围|停车|包间|包厢|景|拍照|出片|打卡|网红|漂亮|好看|^(?:好|别|饭|我们|咱们|大家|想去|要去|去吃|但是|不过|然后|地方|店|餐厅|东西|点东西|好的|大餐|一起|饱|喝|晚饭|午饭|早饭|夜宵|宵夜|正餐|嘢)?$/;
/** Not a food, not a place: said to see what happens. */
const CHAT = /^(?:你好|您好|哈喽|嗨|在吗|在不在|谢谢|好的|测试|试试|[哈呵嘻嘿嗯啊哦喔呃]+|hello|hi|hey|yo|test|testing|lol|haha\w*|wtf|omg|ok(?:ay)?|thanks|thank you)[\s!！。.~～]*$/;
const QUESTION = /什么|怎么|为什么|哪|吗|会不会|是不是|看看|帮我|能不能|要不要|想不想|吃不吃|可以|规则|how|what|why|when|where|which|weather|rain/;
/** Everyday English. Only other words than these can be a food or a place nobody here has a word for. */
const COMMON = new Set(
  "a about accessible across actually adult adults affordable after afternoon again ago ah airport all almost along already alright also although always am amazing ambiance an and anniversaries anniversary another any anything anyway anywhere appetite appetizer appetizers are area areas aren't around arrive arrived arriving as asap ask asked asking at ate atmosphere aunt authentic available avenue away awesome b-day babies baby bad basically bday be beach beautiful because been before being besides best better big bigger biggest bike biking birthday birthdays bite bites book booked booking booth bored boss both bought boy boyfriend boys breakfast bring bringing broke brother brought brunch btw buck bucks buddies buddy budget budgets bus busy but buy buying by cad cafe calm calorie calories came can can't cannot canucks carb carbs casual cat cats celebrate celebrating celebration center centre chair chairs chat cheap cheaper cheapest chef child children chill choice choices choose choosing chosen christmas city class classes classic classy clean client clients close closed closer closes closest closing cold colleague colleagues come comes comfort comfortable comfy coming concert convenient conveniently cook cooking cool cosily cost costs cosy could couple couples course courses cousin cousins coworker coworkers cozy crave craves craving cravings crowded cuisine cuisines currently cute dad daughter day days deal deals decent decide decided deciding definitely delicious deliver delivery dessert did didn't diet diets different diner dinner dirty dish dishes distance do does doesn't dog dogs doing dollar dollars don't done down downtown dozen drink drinking drinks drive driving drove during each earlier early easily easter easy eat eaten eatery eating eats eight either elegant eleven empty end ending ends enjoy enjoying evening event events every everybody everyone everywhere exam exams excellent except exhausted expensive families family famous fan fancier fancy fans far fast faster father favorite favourite feel feeling feelings feels few fiance fiancee filling film finally find fine finish finished finishing first five flavor flavour folks food foods for formal four free freezing fresh friend friendly friends from full game games garden gathering gave gem gems get getting girl girlfriend girls give gives go going good grab grabbing graduate graduated graduating graduation grandma grandpa grandparents great group groups guess guest guests guys gym had half halloween hangover happy hard has have having he healthy healthy-ish hear heard heavy hello help her here hey hi hidden high hike hiked hiking hip his hmm hockey hole holiday holidays home honestly hope hopefully hot hotel hour hours house how however hr hrs huge hungover hungry hunt husband i i'd i'll i'm i've idea ideally ideas idk if im impress impressing in incredible indoor inside instead interview into is isn't it it's its job joint joints just keto kid kid-friendly kids kind kinds kitchen know knows ladies lake large last late lately later lazy least leave leaves leaving left leftovers legit less let's lets light like liked likes list literally live lively lmao local lol long look looking looks lot lots loud love loved lovely lover lovers loves low low-carb lunch made mainly make makes making mall man many max maximum may maybe me meal meals meet meeting meets men menu met midnight might min minimum mins minute minutes miss missing modern mom money month mood moods more morning most mostly mother mountain movie movies much mum music must my near nearby nearest nearly need needed needs neighborhood neighbourhood neither never new new-years next nice nicely nicer night nights nine nite no nobody noisy none nope nor not nothing now nowhere ocean of off office often oh ok okay old on one only onto open opened opening opens option options or order ordered ordering other our out outdoor outdoors outside over packed paid parent parents park parking parties partner party party-size past patio patios pay paying people per perfect perhaps person pet pets pick picked picking pickup place places plan planned planning plans plaza please pls plz popular portion portions possible possibly pp prefer preferably prefers pretty price priced prices pricey private probably promotion proper protein public put quay quick quicker quickly quiet quite rain raining rainy raise rated rather rating ratings real really reasonable recently recommend recommendation recommendations relatives relaxed relaxing reservation reservations reserve reserved restaurant restaurants resto restos reunion review reviews ride riding right river rn road romantic rooftop room roommate roommates rooms run running runs sad said same saw say says school seaside season seasons seat seating seats seawall second see seen sees senior seniors serious seriously service seven shall share sharing she shop shopping short should show shows sick simple simply since sister sit sitting six ski skiing skytrain slow slowly small smaller snack snacks snow snowboard snowboarding snowing snowy so solid some somebody someone someplace something sometimes somewhere son soon sort special specials spend spending spot spots stand star stars start started starting starts starving station stay staying still stop stopped street stressed stroller student students study studying stuff suggest suggestion suggestions sunny sunrise sunset super supper sure surprise surprising swim swimming table tables take take-out takeout takes taking talk taste tastes tasting tasty taxi tbh team tell ten than thank thanks thanksgiving that that's the their them then there these they thing things think thinking thinks third thirsty this those though thought three thx till time times tiny tired to today toddler toddlers too took total tourist tourists town traditional train transit treat treating trendy tried tries trip true try trying twelve two ty type types uber um uncle under unique unless until up upscale uptown us usually vacation valentine valentines very vibe vibes view views visit visiting visitor visitors waiter walk walked walking wall wallet wanna want wants warm was watch watching waterfront way ways we we'd we'll we're we've weather wedding week weekend weekends weeks were what what's whatever wheelchair when whenever where wherever whether which whichever while who who's whoever why wife will wish with within without woman women won't work worked working workout worse worst would wouldn't wrong xmas yeah year years yep yes yet yo yoga you you're young your yummy yup".split(" "),
);

/** Not this place, not that company: 不去市中心, "anywhere but downtown", 不带孩子, "no kids". (要不去列治文, "why not richmond" suggest it.) */
const NOT_THIS = /(?:^|[^要能可想是会去])((?:不|别|没|唔好?)(?:想|要)?(?:去|在|带|跟|和|同)?|除了|\bnot(?: in)?|\bno|\bbut|\bexcept(?: for| in)?|\bwithout(?: the)?|\bavoid(?:ing)?|\boutside(?: of)?)\s*$/;
/** Where the no before it begins, if there is one. */
const ruledOut = (line: string, n: { start: number }): number | undefined => {
  const before = line.slice(0, n.start);
  const no = /\bwhy not\s*$/.test(before) ? null : before.match(NOT_THIS);
  return no ? before.length - (no[1].length + (before.length - before.trimEnd().length)) : undefined;
};

/** Where somebody comes from isn't where they'll eat: 从多伦多过来, 西雅图来的朋友, "friends from Seattle". */
function cameFrom(line: string, n: Found<Area | null>): boolean {
  const [before, after] = [line.slice(0, n.start), line.slice(n.end)];
  return (
    (/(?:从|由)\s*$/.test(before) && /^\s*(?:那边)?(?:飞|开车|坐车|坐船)?(?:过来|来|回来|回|返|到|飞|赶)/.test(after)) ||
    /^\s*(?:过)?来的/.test(after) ||
    (!n.value && FROM_THERE.test(after)) ||
    /\b(?:friends?|family|parents|guests?|visitors?|visiting|cousins?|relatives?|colleagues?|coworkers?|clients?|people|someone|flying|driving|coming|came|back|in|over|up|down|town)\s+from\s*$/.test(before)
  );
}

/** Just before 停车, 带狗…: they can do without. (有没有停车位 asks for it.) */
const HASNT = /(?:不用|不需要|不必|无需|不要|不想|别|(?:^|[^有])没有?|(?:^|[^能可要])不|\bno|\bwithout|\bnot|\bdon'?t need)\s*(?:any )?$/;

/** What they don't eat that nobody here has a word for: 不吃牛蛙和折耳根, 芒果过敏, "no olives", "allergic to kiwi". */
const NO_ZH = /(?:^|[^要能可想是会吃])(不(?:太|怎么|大)?(?:能|会|敢)?吃|不可以吃|吃不(?:了|得|惯)|受不了|唔食得?|戒|不(?:太|怎么|大)?(?:想|爱|喜欢)吃?|不要吃?|别吃?|唔(?:想|好)食?|除了|讨厌)\s*([^\s¦,，。;；!！?？]{1,24})/g;
const ALLERGIC_ZH = /([^\s¦,，。;；!！?？对有我他她]{1,24}?)(?:都|也|有点|严重)*过敏/g;
const NO_EN = /\b(allergic to|allerg(?:y|ies) to|don'?t eat|doesn'?t eat|can(?:'?t|not) (?:eat|have)|no|without|not|don'?t (?:want|like)|doesn'?t like|except(?: for)?|anything but|avoid|hates?|tired of)\s+(?:any |the |eat )?([a-z][a-z' -]{2,40})/g;
/** Not wanting these is no diet ("no chains", "no rush"). */
const NO_DIET = /^(?:chains?|fast(?: food)?|line-?ups?|lines?|rush|problem|worries|idea|kids|children|reservations?|car|parking|buffets?|one|more|too|very|sure|far)\b/;
/** `named`: something in particular was refused, so anything else will do. */
function refusedToo(line: string, read: Span[]): { custom: CustomItem[]; read: Span[]; named: boolean } {
  let rest = line;
  for (const [a, b] of read) rest = rest.slice(0, a) + "¦".repeat(b - a) + rest.slice(b);
  const custom: CustomItem[] = [];
  const spans: Span[] = [];
  let named = false;
  const add = (names: string[], level: AllergyLevel) => {
    for (const name of names) if (name.length > 1 && name.length <= 16 && !custom.some((c) => c.name === name)) custom.push({ name, level });
  };
  const zh = (said: string) => said.split(/[、\/和跟与及]|以及|还有/).map((x) => x.replace(/^(?:太|任何|那种|严重|非常|特别|轻微|有点|都|也)+|(?:的|了|吧|啊|呢|哦|都行|都可以)+$/g, "")).filter((x) => !/[不吃过]/.test(x) && !NOT_FOOD_ZH.test(x));
  for (const m of rest.matchAll(ALLERGIC_ZH)) {
    add(zh(m[1]), "severe");
    spans.push([m.index, m.index + m[0].length]);
  }
  for (const m of rest.matchAll(NO_ZH)) {
    // (芒果过敏 said it already)
    if (spans.some(([a, b]) => a < m.index + m[0].length && m.index < b)) continue;
    if (zh(m[2]).length) named = true;
    if (/^不(?:太|怎么|大)?(?:能|会|敢)?吃|^不可以|^吃不|^受不了|^唔食|^戒/.test(m[1])) add(zh(m[2]), "avoid");
    spans.push([m.index + m[0].length - m[2].length - m[1].length, m.index + m[0].length]);
  }
  for (const m of rest.matchAll(NO_EN)) {
    const said = m[2].split(/\s+(?:for|in|at|on|near|but|with|tonight|tomorrow|today|this|next|please|is|are|so|because)\b/)[0];
    const start = m.index + m[0].length - m[2].length;
    spans.push([m.index, start + said.length]);
    const severe = /^allerg/.test(m[1]);
    if (!COMMON.has(said.trim())) named = true;
    if (!severe && (/^(?:not|don'?t want|except|anything|tired)/.test(m[1]) || NO_DIET.test(said))) continue;
    add(said.split(/\s+(?:and|or|nor)\s+/).map((x) => x.trim()).filter((x) => x.length > 2 && !COMMON.has(x)), severe ? "severe" : "avoid");
  }
  return { custom, read: spans, named };
}

/** 哪里有, "where can I get": the question is only how they ask for it. */
const ASKS_ZH = /(?:哪(?:里|儿|家|间|边|个|有)?|边(?:度|间|家)|有(?:没有|冇)|有无)(?:店|餐厅)?(?:能|可以)?(?:吃到|食到|买到|有卖|有得?食|卖|有)?/g;
const ASKS_END = /(?:怎么样|好不好|行不行|好吗|行吗|可以吗|如何|点样|好唔好)[\s?？!！。.~～]*$/;
/** What is asked for comes right after one of these: "we want to try", "craving", "how about". */
const CRAVED = /(?:\b(?:want(?:s|ed)?|wanna|crav(?:e|es|ing)|tr(?:y|ying)|eat(?:ing)?|get(?:ting)?|have|having|grab(?:bing)?|find|feel(?:ing)? like|mood for|do|go(?:ing)? (?:to|for)|think(?:ing)?(?: of| about)?|(?:how|what) about|meet(?:ing)?(?: up)? at|look(?:ing)? for|book|reserve|(?:reservation|table) (?:at|for)|good at)\s+(?:(?:to|a|an|the|some|any|good|great|nice|really|authentic|real|more|eat|try|have|get|do|go|up|out|for)\s+)*)$/;
/** With only these beside it, a name is what the line is about: "georgian food", "miku saturday 6pm". */
const BESIDE_NAME = new Set("a an the some any at in on for with and or to near by of restaurant restaurants place food cuisine kitchen cafe diner bar please lunch dinner supper brunch tonight table reservation booking we i us me my".split(" "));

/** English words side by side that aren't everyday ones, and are what the line asks for: "hawaiian poke", "din tai fung". */
function namedEnglish(rest: string): string | undefined {
  const groups: { at: number; end: number }[] = [];
  let alone = true;
  for (const m of rest.matchAll(/[a-z][a-z'&-]*/g)) {
    const [w, at, end] = [m[0], m.index, m.index + m[0].length];
    if (w.length < 2 || COMMON.has(w)) {
      alone &&= w.length < 2 || BESIDE_NAME.has(w);
      continue;
    }
    const last = groups[groups.length - 1];
    if (last && /^ (?:(?:and|&|n) )?$/.test(rest.slice(last.end, at))) last.end = end;
    else groups.push({ at, end });
  }
  const g = groups.find((x) => CRAVED.test(rest.slice(0, x.at))) ?? (alone ? groups[0] : undefined);
  // A line of two or three words is a name even with an everyday one in it: "white spot", "hello nori".
  const short = rest.trim().replace(/^(?:at|the|a) /, "").replace(/ (?:food|restaurants?|place|please)$/, "");
  const words = g ? rest.slice(g.at, g.end) : groups.length && /^[a-z'&-]+(?: [a-z'&-]+){1,2}$/.test(short) ? short : undefined;
  return words && words.split(" ").length <= 4 ? cleanWords(words) : undefined;
}

/** Characters most dishes are written with: a leftover with one of them can be a food. */
const FOODISH = /[粉面饭粥菜肉鱼虾蟹贝蚝鸡鸭鹅鸽牛羊猪锅汤羹饼串饺糕豆腐丝丸卷肠茶奶酪蛋皮煲煎炸烤炒焖炖卤酱醋糖瓜薯芋笋菇藕肝肚蹄脚筋骨扒馍馕饨酥糍粑粿粽参螺蛙蛇酒]/;
/** … and what a sentence has in it, not a dish or a name: 不会太吵, 软一点, 我是湖南人. */
const SENTENCE = /[我你他她咱们是没哪谁请从这那]|不(?!二)|太(?!二)|很|会(?!所)|能|可以|什么|怎么|一[点些下顿会起共]|以[上下内外前后]|[有好快近远早晚][点些]|\d/;

/**
 * A food nobody here has a word for ("小龙虾", "poke"), or a place by its name: what follows 吃 or "craving", or
 * all there is when the line is only that. The rest of a sentence is neither (「老板请客」, "before the canucks game"):
 * it isn't searched for (2026-12-22: a third of a hundred new lines had some of it).
 */
function unknownFood(typed: string, read: Span[]): string | undefined {
  if (CHAT.test(typed)) return undefined;
  const asks = (m: string) => "吃".padStart(m.length, "¦");
  const line = typed.replace(ASKS_ZH, asks).replace(ASKS_END, (m) => " ".repeat(m.length));
  let rest = line;
  for (const [a, b] of read) rest = rest.slice(0, a) + "¦".repeat(b - a) + rest.slice(b);
  const place = matches(rest, names(true, PLACES))[0];
  if (place) return place.word;
  if (!/[\u3400-\u9fff]/.test(rest)) return namedEnglish(rest);
  const eats = [...rest.matchAll(EAT)];
  const last = eats[eats.length - 1];
  const after = last ? rest.slice(last.index + last[0].length) : rest;
  // A space ends a Chinese word, not an English name ("去吃 cactus club").
  const apart = after.replace(/([\u3400-\u9fff])\s+/g, "$1¦").replace(/\s+([\u3400-\u9fff])/g, "¦$1");
  const parts = apart.split(/[¦，。,.!！?？、;；:：]+/).map((x) => x.trim()).filter(Boolean);
  // 好的犒劳自己, 妈妈做的饭: what it is comes after the last 的.
  const said = parts.map((x) => x.replace(AROUND_ZH, "").replace(AROUND_ZH, "").split("的").pop()!.trim());
  const good = (x: string, sure: boolean) => x.length > 1 && x.length <= 20 && !NOT_FOOD_ZH.test(x) && !QUESTION.test(x) && !SENTENCE.test(x) && (sure || FOODISH.test(x) || !!cuisinesNamed(x).length);
  const found = last
    ? (good(said[0] ?? "", /^\s*[^¦\s，。,.!！?？、;；:：]/.test(after)) ? said[0] : said.slice(1).find((x) => good(x, false)))
    : // Without a word for eating, only a line that is nothing but a food's name.
      said.filter((x) => !NOT_FOOD_ZH.test(x)).length === 1 ? said.find((x) => x.length <= 8 && good(x, parts.length === 1)) : undefined;
  return cleanWords(found && /^[a-z]/.test(found) ? namedEnglish(found) : found);
}

/** Words before a food that say nothing about which: 正宗的, 一家, "some good". */
const PLAIN_ZH = /^(?:给|带|请|陪|让|尝尝|尝试|尝一?下|尝|试试|试一?下|要不要|想不想|有没有|没有|上次|那家|这家|那|这|我们?|咱们?|大家|你们?|[他她]们?|一起|几个|想|要|去|找|有|是|来|约|开|组|搞|整|的|地道|正宗|传统|特色|人气|新开|老牌|高级|好吃|最好|推荐|哪|什么|家|个|顿|点|些|份|碗|种|一|和|跟|同|在|到|吃|食|喝|饮|撸|涮|或者?|还是|也|都|就|可以|比较|超|很|真|了|吗|呢|吧|嘅|啲)+/;

/**
 * Where a food's own words begin, with a name right in front of it: 海底捞火锅, "miku sushi". The one place
 * by that name is what they mean, not any hot pot.
 */
function calledBefore(line: string, at: number, read: Span[]): number {
  const from = Math.max(0, ...read.filter(([, b]) => b <= at).map(([, b]) => b));
  const before = line.slice(from, at);
  const zh = before.match(/[\u3400-\u9fff]+$/)?.[0];
  if (zh) {
    const name = zh.slice(Math.max(0, ...[...zh.matchAll(EAT)].map((m) => m.index + m[0].length))).replace(PLAIN_ZH, "");
    return name.length >= 2 && name.length <= 6 && !name.endsWith("的") && !NOT_FOOD_ZH.test(name) && !QUESTION.test(name) ? at - name.length : at;
  }
  const en = before.match(/([a-z][a-z'&-]*(?:\s+[a-z][a-z'&-]*)?)\s+$/);
  if (!en) return at;
  const words = en[1].split(/\s+/);
  while (words.length && COMMON.has(words[0])) words.shift();
  return words.length && !words.some((w) => COMMON.has(w)) ? before.lastIndexOf(words.join(" ")) + from : at;
}

/** … or with one right after it: "ramen danbo", "poke bowl", 韩国烤五花肉, 金满堂海鲜酒家. */
function calledAfter(line: string, at: number, read: Span[]): number {
  const zh = line.slice(at, Math.min(line.length, ...read.filter(([a]) => a >= at).map(([a]) => a))).match(/^(?![配加和或还也都就去吃喝不要跟与的])[\u3400-\u9fff]{1,4}/)?.[0].replace(AROUND_ZH, "");
  if (zh) return (FOODISH.test(zh) || /^(?:酒家|酒楼|饭店|食府|小馆|小厨|料理|小吃|菜|餐|风味)$/.test(zh)) && !SENTENCE.test(zh) && (/^[饭菜餐]$/.test(zh) || !NOT_FOOD_ZH.test(zh)) ? at + zh.length : at;
  const m = line.slice(at).match(/^ ([a-z][a-z'&-]+)(?: ([a-z][a-z'&-]+))?/);
  if (!m || read.some(([a, b]) => a < at + m[1].length + 1 && at + 1 < b) || COMMON.has(m[1])) return at;
  const both = m[2] && !COMMON.has(m[2]) && !read.some(([a, b]) => a < at + m[0].length && at + m[1].length + 2 < b);
  return at + (both ? m[0].length : m[1].length + 1);
}

/**
 * Are these words a kind of food ("火锅", "自助烤肉"), as opposed to a place's own name ("海底捞")? A
 * place with 火锅 in its name is one more hot pot; the one called 海底捞 is the one they meant.
 */
export function isFoodWord(words: string): boolean {
  const line = simple(words.trim());
  return matches(line, EDIBLES).reduce((rest, n) => (n.value.food === null ? rest : rest - n.word.length), line.replace(/[\s的]/g, "").length) <= 0;
}

/** The names of the cuisines themselves, and what a whole group of them is called. */
const CUISINE_NAMES = new Set([...MENU.flatMap((c) => [CUISINES[c].zh, CUISINES[c].en]).flatMap((s) => s.toLowerCase().split(/\s*[/·]\s*/)), "chinese", "western", "asian", "bbq", "放题"]);
/**
 * Are these words only a cuisine's name (川菜, 中餐, "korean food"), and not a dish (酸菜鱼) or a kind of place?
 * Then the searches for the cuisine ask that already, and what Google answers first says no more of a place.
 */
export function isCuisineName(words: string): boolean {
  const line = simple(words.trim()).replace(/的$/, "");
  return CUISINE_NAMES.has(line) || CUISINE_NAMES.has(line.replace(/\s(?:food|restaurants?|cuisine|places?)$/, "")) || /(?:菜|餐|料理|餐[厅馆])$/.test(line);
}

/** Where the phone is, by another name. */
const HERE = /^(?:我|我们|咱们?|这|这里|这边|这儿|那边|家|我家|在家|家里|公司|我公司|单位|学校|酒店|办公室|住处|地铁站?|天车站?|都|也|就|最|想吃|the|a|my|our|me|us|here|home|work|office|place|hotel|house|by|skytrain|station|some|good)$/;
/**
 * What a line wants to eat near, when it isn't one of our areas: 「VGH附近」, "near costco". Around the phone
 * would be somewhere else, unless it's 我家 or 公司. `at`: where in the line it says so.
 */
function besides(line: string, read: Span[]): { place?: string; at?: Span } {
  let rest = line;
  for (const [a, b] of read) rest = rest.slice(0, a) + "¦".repeat(b - a) + rest.slice(b);
  const zh = line.match(/附近|周边|旁边|隔壁|隔篱|楼下|近一点|近点/);
  if (zh) {
    const said = rest.slice(0, zh.index).match(/([a-z0-9][a-z0-9'&. -]*|[\u3400-\u9fff]+)\s*的?\s*$/);
    if (!said) return {};
    const place = said[1].replace(/^(?:想?[在去到找吃]|离|我们?在)+/, "").replace(/的$/, "").trim();
    // 螺蛳粉附近: what to eat, said first.
    if (/[粉面饭菜肉鱼鸡锅汤虾饼串]$/.test(place)) return {};
    return { place: place.length > 1 && place.length <= 20 && !HERE.test(place) ? place : undefined, at: [said.index!, zh.index!] };
  }
  const en = rest.match(/\b(?:near|close to|around)\s+(?:the\s+)?([a-z][a-z0-9'&-]*(?:\s+[a-z][a-z0-9'&-]*)?)/);
  if (!en) return {};
  return { place: en[1].split(" ").some((w) => HERE.test(w)) ? undefined : en[1], at: [en.index!, en.index! + en[0].length] };
}

/** Of several people or reasons named, the one that says most about where to go: 朋友生日 is a birthday. */
const SAYS_MOST: OccasionId[] = ["birthday", "business", "latenight", "family", "date", "colleagues", "friends", "solo", "casual"];

/** Read only named choices, without a request, a key or the host computer's timezone. */
export function readLine(text: string, now: number): Intent {
  const typed = text.trim();
  const line = simple(typed);
  // The food goes on as it was typed: "Malaysian", 壽司.
  const asTyped = (words: string | undefined) => {
    const at = words && typed.length === line.length ? line.indexOf(words) : -1;
    return at < 0 ? words : typed.slice(at, at + words!.length);
  };
  const result: Intent = {};
  const days = daysSaid(line, now);
  const clock = clockOf(line, days);
  const later = laterBy(line);
  const money = budgetOf(line);
  const everyone = matches(line, COMPANY);
  const company = everyone.filter((n) => ruledOut(line, n) === undefined);
  const near = matches(line, names(true, NEAR));
  const open = matches(line, names(true, OPEN_NOW));
  const places = matches<Area | null>(line, [...AREAS, ...ELSEWHERE]);
  const foods = foodsOf(line, [...places, ...everyone]);
  const areas = places.filter((n) => ruledOut(line, n) === undefined && !cameFrom(line, n));

  // ---- what ----
  // 有露台的火锅店 is hot pot: a food says more than what the place has.
  const extra = (n: Found<Edible>) => SEARCHED.some(([said]) => said.test(n.word));
  const wanted = foods.wanted.every(extra) ? foods.wanted : foods.wanted.filter((n) => !extra(n));
  const kinds = wanted.filter((n) => n.value.food);
  // "cantonese bbq" is Cantonese; "bbq" by itself is any at the table or on a smoker.
  const plain = kinds.filter((n) => kinds.length < 2 || !/^(?:bbq|barbecue)$/.test(n.word));
  result.likes = [...new Set(plain.flatMap((n) => n.value.food!))];
  result.bans = foods.bans;
  // Foods said in one breath are one thing to search for, as typed (牛肉火锅, 自助烤肉); several apart are choices.
  const joined = wanted.every((n, i, all) => {
    const between = i ? line.slice(all[i - 1].end, n.start) : "";
    return JOINED.test(between) || (/^ [a-z'-]+ $/.test(between) && !COMMON.has(between.trim()));
  });
  const read: Span[] = [
    ...foods.read, ...clock.read, ...later.read, ...money.read,
    ...[...places, ...everyone, ...matches(line, MEALS), ...near, ...open, ...days, ...matches(line, names(0, [...ANYWHERE, ...WALKABLE, ...NOT_FAR]))].map((n): Span => [n.start, n.end]),
    ...[PEOPLE, new RegExp(TRAVEL_FIRST, "g"), new RegExp(TRAVEL_LAST, "g"), new RegExp(AWAY, "g"), new RegExp(KM, "g"), new RegExp(WITH_KIDS, "g"), new RegExp(NOT_HOT, "g"), new RegExp(VEGETARIAN, "g"), /以内|之内|左右|现在|以后|之后|以前|之前|\d{1,2}(?:st|nd|rd|th)\b/g].flatMap((re) => spans(line, re)),
  ];
  const beside = besides(line, [...read.filter(([a, b]) => !near.some((n) => n.start === a && n.end === b)), ...foods.wanted.map((n): Span => [n.start, n.end])]);
  if (beside.at) read.push(beside.at);
  const no = refusedToo(line, [...read, ...foods.wanted.map((n): Span => [n.start, n.end])]);
  read.push(...no.read, ...spans(line, /过敏/g));
  // 不带孩子, "anywhere but downtown": what they don't want is read, and so is the not.
  for (const n of [...places, ...everyone]) {
    const no = ruledOut(line, n);
    if (no !== undefined) read.push([no, n.end]);
  }
  if (kinds.length && joined) {
    const words = line.slice(calledBefore(line, wanted[0].start, read), calledAfter(line, wanted[wanted.length - 1].end, read));
    const like = SEARCHED.find(([said]) => said.test(wanted[0].word));
    result.words = like ? like[/[\u3400-\u9fff]/.test(line) ? 1 : 2] : VAGUE.test(words) ? undefined : asTyped(cleanWords(words));
  } else if (kinds.length && !result.likes.length) {
    // 室外的 有露台的 能带狗: the first of them.
    result.words = SEARCHED.find(([said]) => said.test(kinds[0].word))?.[/[\u3400-\u9fff]/.test(line) ? 1 : 2] ?? asTyped(kinds[0].word);
  } else if (!kinds.length) {
    // An ingredient ("想吃牛肉"), or a food or a place nobody here has a word for.
    result.words = asTyped(unknownFood(line, read));
    if (result.words) result.likes = cuisinesNamed(result.words).filter((c) => MENU.includes(c)).slice(0, 2);
  }
  result.limits = { ...foods.limits, custom: [...foods.limits.custom, ...no.custom].slice(0, MAX_CUSTOM), budget: money.budget ?? 0 };
  result.open = open.length > 0;
  result.has = HAS_IDS.filter((id) => {
    const m = line.match(HAS[id].said);
    return m && !HASNT.test(line.slice(0, m.index));
  });

  // ---- where ----
  // Two areas in a line are usually one inside the other ("metrotown, burnaby"): the smaller one.
  const ours = areas.flatMap((n) => n.value ?? []);
  // "Downtown New West" isn't downtown Vancouver.
  const said = ours.some((n) => n.cities && n.en !== "Vancouver") ? ours.filter((n) => n.en !== "Downtown") : ours;
  result.hood = (said.find((n) => !n.cities) ?? said[0])?.en;
  if (!result.hood) result.lost = asTyped(areas[0]?.word ?? beside.place);
  result.not = places.find((n) => n.value && ruledOut(line, n) !== undefined)?.value?.en;
  result.near = near.length > 0 || matches(line, names(true, NOT_FAR)).length > 0;
  result.range = matches(line, names(true, ANYWHERE)).length ? "any" : (travel(line) ?? (matches(line, names(true, WALKABLE)).length ? "walk15" : undefined));

  // ---- who with ----
  const counted = [...line.matchAll(PEOPLE)].filter((m) => !money.read.some(([a, b]) => a < m.index + m[0].length && m.index < b));
  const people = Math.max(0, ...counted.map((m) => (m[1] ? COUNT_EN.indexOf(m[1]) + 1 : numberOf(m[2] ?? m[3] ?? m[4]))));
  // 50块以内两个人, "$100 for 4": the amount beside the number of people is all of theirs together, unless that's too little to eat on.
  if (money.budget && money.read.length) {
    const [a, b] = money.read[0];
    const beside = counted.some((m) => /^[^\d]{0,3}$/.test(m.index >= b ? line.slice(b, m.index) : line.slice(m.index + m[0].length, a)));
    const each = Math.round(money.budget / Math.max(1, people));
    if (people > 1 && (money.all || (beside && !money.each)) && each >= 12) result.limits!.budget = each;
    else if (money.all) result.limits!.budget = 0;
  }
  // 40一个人 is a price, not somebody alone.
  const who = company.filter((n) => n.value !== "solo" || (people < 2 && !money.read.some(([a, b]) => a < n.end && n.start < b))).map((n) => n.value);
  if (WITH_KIDS.test(line)) who.push("family");
  result.occasion = SAYS_MOST.find((o) => who.includes(o)) ?? (people >= MANY ? "friends" : undefined);

  // ---- when ----
  const { minutes: mins } = vancouverClock(now);
  if (later.minutes) {
    // On the half hour after that, as the time picker has them.
    const at = Math.ceil((mins + later.minutes) / 30) * 30;
    result.day = Math.floor(at / 1440);
    result.minutes = at % 1440;
    return cleanIntent(result);
  }
  result.day = dayOf(days);
  const meals = matches(line, MEALS).flatMap((n) => n.value ?? []);
  // 今晚宵夜 is late, not dinner. Asked for late in the evening, it's now.
  const late = meals.find((m) => m >= LATE);
  const already = mins < 5 * 60 || (late !== undefined && late < 1440 && mins >= 21 * 60);
  const meal = late === undefined ? meals[0] : result.day === undefined && already ? undefined : late;
  // 早茶 or 下午茶 without a day is what to eat, not when.
  const named = meal !== undefined && (![660, 900].includes(meal) || result.day !== undefined || /早上|上午|今早|朝早|下午(?!茶)|\bmorning\b|\bafternoon\b(?! tea)/.test(line)) ? meal : undefined;
  result.minutes = clock.minutes ?? named;
  if (result.minutes !== undefined && result.minutes >= 1440) {
    // After midnight. 周六晚上一点 is Sunday by the calendar, 周六凌晨一点 is Saturday; with no day, the next time it comes round.
    result.minutes -= 1440;
    if (!result.day) result.day = mins < result.minutes ? 0 : 1;
    else if (!clock.small) result.day += 1;
  }
  // 今天 alone is the next meal: now, around noon and in the evening; lunch, in the morning.
  if (result.day === 0 && result.minutes === undefined && days.every((d) => d.weak)) {
    if ((mins >= 10.5 * 60 && mins < 13.5 * 60) || mins >= 17 * 60) result.day = undefined;
    else result.minutes = mins < 10.5 * 60 ? LUNCH : DINNER;
  }
  // A time that has gone by and no day with it: tomorrow's. Lunch an hour or two late is still today's, now.
  if (result.day === undefined && result.minutes !== undefined && !/今|tonight|tonite|today/.test(line)) {
    const gone = mins - result.minutes;
    if (gone > (clock.minutes === undefined ? 180 : 60) && result.minutes <= (clock.minutes === undefined ? 900 : 1440)) result.day = 1;
  }
  return cleanIntent({ ...result, ...(no.named ? { any: true } : {}), ...whatever(line) });
}
