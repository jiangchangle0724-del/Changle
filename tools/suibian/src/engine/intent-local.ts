// A small, offline reader for the same choices as the server's one-line start.
import { CUISINES, MENU } from "./cuisines";
import { DINNER, LUNCH, NEIGHBOURHOODS, RANGE_MODES, RANGES, vancouverClock } from "./clock";
import { cleanIntent, type Intent } from "./intent";
import type { OccasionId } from "./occasion";
import type { CuisineId } from "./types";

type Name<T> = { word: string; value: T };
const names = <T>(value: T, words: string[]): Name<T>[] => words.map((word) => ({ word: word.trim().toLowerCase(), value })).filter((n) => n.word);

/** Whole English words, Chinese substrings; longer phrases occupy their text before shorter ones. */
function matches<T>(line: string, entries: Name<T>[]): Name<T>[] {
  const found: (Name<T> & { start: number; end: number; order: number })[] = [];
  entries.forEach((n, order) => {
    let start = line.indexOf(n.word);
    while (start !== -1) {
      const end = start + n.word.length;
      if (!(/[a-z0-9]/.test(n.word[0]) && /[a-z0-9]/.test(line[start - 1] ?? "")) &&
          !(/[a-z0-9]/.test(n.word[n.word.length - 1]) && /[a-z0-9]/.test(line[end] ?? ""))) {
        found.push({ ...n, start, end, order });
      }
      start = line.indexOf(n.word, start + 1);
    }
  });
  // Explicit aliases come last, so they also settle ties (饺子, 烧烤).
  found.sort((a, b) => b.word.length - a.word.length || b.order - a.order || a.start - b.start);
  const kept: typeof found = [];
  for (const n of found) if (!kept.some((k) => n.start < k.end && n.end > k.start)) kept.push(n);
  return kept.sort((a, b) => a.start - b.start);
}

const FOOD_ALIASES: Partial<Record<CuisineId, string>> = {
  cantonese: "粤菜|早茶|点心|饮茶|dim sum", hk_cafe: "茶餐厅|港式", sichuan: "川菜|湘菜|麻辣",
  hotpot: "火锅|涮锅|hot pot", taiwanese: "台湾菜|台式", shanghai: "上海菜|江浙菜|本帮菜",
  northern: "东北菜|西北菜|北方菜|饺子|northern chinese", noodles: "面|汤面|吃碗面|兰州拉面|牛肉面",
  chinese_bbq: "烧烤|撸串|串串|烤串", japanese: "日料|日本菜|寿司|sushi|刺身", ramen: "拉面|ramen",
  izakaya: "居酒屋", korean: "韩餐|韩国菜|korean", kbbq: "韩国烤肉|韩烤|kbbq|korean bbq",
  vietnamese: "越南菜|越南粉|河粉|pho", thai: "泰国菜|泰餐", indian: "印度菜|咖喱|curry",
  italian: "意大利菜|意餐|披萨|pizza|pasta|意面", mexican: "墨西哥菜|taco", western: "西餐|汉堡|burger",
  steak: "牛排", french: "法餐|法国菜", seafood: "海鲜", vegetarian: "素食|吃素|vegan",
  brunch: "早午餐|brunch|egg benny", cafe: "咖啡", ayce: "自助|放题|任吃|all you can eat|ayce",
};
const FOODS = [
  ...MENU.flatMap((c) => names(c, [CUISINES[c].zh, CUISINES[c].en].flatMap((s) => s.split(/\s*\/\s*|·/)))),
  ...MENU.flatMap((c) => names(c, (FOOD_ALIASES[c] ?? "").split("|"))),
  // 面 also means a side/surface: 上面的规则 and 见面 aren't noodle requests.
  ...names(null, ["上面", "下面", "前面", "后面", "里面", "外面", "对面", "方面", "见面", "会面", "表面", "页面", "全面", "面前", "面积", "面试", "面子", "面包"]),
];

const AREA_ALIASES: Record<string, string> = {
  "Richmond Centre / Aberdeen": "Richmond|列治文", "Burnaby Metrotown": "Metrotown|本拿比|铁道|Burnaby",
  Downtown: "downtown|市中心", "Chinatown / Gastown": "Gastown|唐人街|煤气镇",
  "Main St": "Main Street|缅街", "Commercial Dr": "Commercial Drive", Kitsilano: "Kits",
  "Kerrisdale / Oakridge": "Oakridge|橡树岭",
};
// Halves of names that mean something else alone ("main" course, "city centre", "St. Patrick's"),
// or that two areas share (本拿比 goes to Metrotown through the aliases).
const AREA_STOP = new Set(["main", "st", "dr", "commercial", "centre", "center", "central", "north", "van", "burnaby", "本拿比"]);
const AREAS = [
  ...NEIGHBOURHOODS.flatMap((n) => names(n.en, [n.en, n.zh].flatMap((s) => [s, ...s.split(/\s*\/\s*|\s+/)]))).filter((n) => !AREA_STOP.has(n.word)),
  ...Object.entries(AREA_ALIASES).flatMap(([area, words]) => names(area, words.split("|"))),
];
const OCCASIONS: Record<OccasionId, string> = {
  casual: "随便", friends: "朋友|聚会|friends", date: "约会|date", colleagues: "同事|colleagues|coworkers",
  family: "家人|爸妈|父母|家庭|带娃|family|parents", birthday: "生日|birthday",
  business: "商务|宴请|客户|business|client", solo: "一个人|自己吃|solo|alone", latenight: "宵夜|夜宵|半夜|late night",
};
const COMPANY = (Object.keys(OCCASIONS) as OccasionId[]).flatMap((o) => names(o, OCCASIONS[o].split("|")));

const NUMBER = "(?:\\d+|[零〇一二三四五六七八九十两]+)";
function number(word: string): number {
  if (/^\d+$/.test(word)) return Number(word);
  const digit = (s: string) => "零一二三四五六七八九".indexOf(s.replace("两", "二").replace("〇", "零"));
  if (word.includes("十")) {
    const [tens, ones] = word.split("十");
    return (tens ? digit(tens) : 1) * 10 + (ones ? digit(ones) : 0);
  }
  return digit(word);
}

function days(line: string, now: number): Set<number> {
  const out = new Set<number>();
  for (const m of line.matchAll(/今天|今晚|下班|明天|明晚|明早|后天|\b(?:today|tonight|tomorrow)\b/g)) {
    out.add(/明|tomorrow/.test(m[0]) ? 1 : m[0] === "后天" ? 2 : 0);
  }
  const { dow } = vancouverClock(now);
  for (const m of line.matchAll(/(下|这|本)?(?:周|星期|礼拜)([一二三四五六日天1-7])/g)) {
    const weekday = /[日天]/.test(m[2]) ? 0 : number(m[2]) % 7;
    out.add(m[1] === "下" ? (7 - dow) % 7 + (weekday || 7) : (weekday - dow + 7) % 7);
  }
  // The weekend is the coming Saturday, or today on Saturday or Sunday; 下周末 is a week on.
  for (const m of line.matchAll(/(下)?(?:个)?周末|\b(next )?weekend\b/g)) {
    out.add((dow === 0 ? 0 : 6 - dow) + (m[1] || m[2] ? 7 : 0));
  }
  const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  for (const m of line.matchAll(/\b(sun(?:day)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?)\b/g)) {
    out.add((weekdays.indexOf(m[0].slice(0, 3)) - dow + 7) % 7);
  }
  return out;
}

function clock(line: string): number | undefined {
  const re = new RegExp(`(${NUMBER})\\s*(?:点(?:(半)|\\s*(${NUMBER})\\s*分)?|[:：]\\s*(\\d{2}))\\s*(am|pm)?|(${NUMBER})\\s*(am|pm)\\b`, "g");
  for (const m of line.matchAll(re)) {
    let hour = number(m[1] ?? m[6]);
    const minute = m[2] ? 30 : m[3] ? number(m[3]) : Number(m[4] ?? 0);
    const meridiem = m[5] ?? m[7];
    if (hour > 23 || minute > 59 || (meridiem && (hour < 1 || hour > 12))) continue;
    const before = line.slice(0, m.index);
    // 近一点, 便宜一点, 一点点: "a bit", not one o'clock, unless a day or a part of the day says so.
    if (m[1] === "一" && !m[2] && !m[3] && !m[4] && !meridiem && !/(?:中午|下午|晚上|今晚|明晚|凌晨|早上|上午|今天|明天|后天|[周期拜][一二三四五六日天])\s*$/.test(before)) continue;
    const periods = [...before.matchAll(/下午|傍晚|晚上|今晚|明晚|中午|上午|早上|凌晨/g)];
    const period = periods[periods.length - 1]?.[0];
    if (meridiem === "am") hour %= 12;
    else if (hour < 12 && (meridiem === "pm" || /下午|傍晚|晚上|今晚|明晚|中午/.test(period ?? ""))) hour += 12;
    // A meal at a bare 1 to 9 o'clock is afternoon or evening, unless it's a morning meal.
    else if (!period && !meridiem && hour >= 1 && hour <= 9 && !/早茶|早餐|早上|上午|早晨|早午餐|breakfast|brunch|morning/.test(line)) hour += 12;
    return hour * 60 + minute;
  }
  return undefined;
}

const MODE = "(走路|步行|\\bwalk(?:ing)?\\b|开车|驾车|车程|\\bdriv(?:e|ing)\\b)";
const AMOUNT = `(半|${NUMBER})\\s*(?:个)?\\s*(小时|hours?\\b|hrs?\\b|分钟|分|mins?\\b|minutes?\\b)`;

/** How far on foot or by car: "走路十分钟", "walk 18 min", "10分钟走路", "开车半小时". */
function travel(line: string): { mode: "walk" | "drive"; minutes: number } | undefined {
  const first = line.match(new RegExp(`${MODE}\\s*(?:大概|大约|约)?\\s*(?:${AMOUNT}|(\\d+))`));
  const last = line.match(new RegExp(`${AMOUNT}\\s*(?:的)?\\s*${MODE}`));
  const m = first ?? last;
  if (!m) return undefined;
  const [mode, amount, unit] = first ? [first[1], first[2] ?? first[4], first[3]] : [last![3], last![1], last![2]];
  const n = amount === "半" ? 0.5 : number(amount);
  const minutes = /小时|hour|hr/.test(unit ?? "") ? n * 60 : n;
  return { mode: /走路|步行|walk/.test(mode) ? "walk" : "drive", minutes };
}

/** Read only named choices, without a request, a key or the host computer's timezone. */
export function readLine(text: string, now: number): Intent {
  const line = text.trim().toLowerCase();
  const result: Intent = {};
  result.likes = [...new Set(matches(line, FOODS).map((n) => n.value).filter((c): c is CuisineId => c !== null))];
  result.hood = matches(line, AREAS)[0]?.value;
  result.occasion = matches(line, COMPANY)[0]?.value;

  const day = days(line, now);
  const onlyDay = [...day][0];
  if (day.size === 1 && onlyDay <= 6) result.day = onlyDay;
  // Ambiguous days and days outside the planning week must not turn into today in cleanIntent.
  if (!day.size || result.day !== undefined) {
    result.minutes = clock(line);
    if (result.minutes === undefined) {
      const meals = matches(line, [
        ...names(LUNCH, ["中午", "午饭", "午餐", "lunch", "noon"]),
        ...names(DINNER, ["晚上", "晚饭", "晚餐", "今晚", "明晚", "dinner", "tonight", "night"]),
        ...names(660, ["早茶", "早餐", "breakfast", "brunch", "早午餐"]),
        ...names(null, ["late night", "宵夜", "半夜"]),
      ])[0]?.value;
      if (meals !== null && (meals !== 660 || result.day !== undefined)) result.minutes = meals;
    }
  }

  const distance = travel(line);
  if (matches(line, names(true, ["距离不限", "不限距离", "远近不限", "多远都行", "远点也行", "远一点也行", "anywhere", "any distance"])).length) result.range = "any";
  else if (distance) {
    const { mode, minutes } = distance;
    result.range = RANGE_MODES[mode].reduce((a, b) => Math.abs(RANGES[b].minutes! - minutes) < Math.abs(RANGES[a].minutes! - minutes) ? b : a);
  } else if (!result.hood && matches(line, names(true, ["附近", "nearby", "near me", "近一点"])).length) result.range = "walk10";
  return cleanIntent(result);
}
