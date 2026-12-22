// A small, offline reader for the same choices as the server's one-line start. It runs on the phone,
// so it has to know a lot of words: 「周六晚上在 richmond 跟朋友吃自助烤肉」 is a day, a time, an area,
// who with, and two kinds of food that belong together.
import { NEIGHBOURHOODS } from "./areas";
import { CUISINES, MENU, cuisinesNamed } from "./cuisines";
import { DINNER, LUNCH, RANGE_MODES, RANGES, vancouverClock } from "./clock";
import { cleanIntent, cleanWords, type Intent } from "./intent";
import type { OccasionId } from "./occasion";
import type { CuisineId } from "./types";

type Name<T> = { word: string; value: T };
type Found<T> = Name<T> & { start: number; end: number; order: number };
const names = <T>(value: T, words: string[]): Name<T>[] => words.map((word) => ({ word: word.trim().toLowerCase(), value })).filter((n) => n.word);

/** Whole English words, Chinese substrings; longer phrases occupy their text before shorter ones. */
function matches<T>(line: string, entries: Name<T>[]): Found<T>[] {
  const found: Found<T>[] = [];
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
  const kept: Found<T>[] = [];
  for (const n of found) if (!kept.some((k) => n.start < k.end && n.end > k.start)) kept.push(n);
  return kept.sort((a, b) => a.start - b.start);
}

const FOOD_ALIASES: Partial<Record<CuisineId, string>> = {
  cantonese: "粤菜|早茶|点心|饮茶|烧腊|烧鹅|叉烧|肠粉|煲仔饭|dim sum", hk_cafe: "茶餐厅|港式", sichuan: "川菜|湘菜|川湘菜|四川菜|重庆菜|湖南菜|麻辣|辣的|辣子鸡|酸菜鱼|水煮鱼|烤鱼|szechuan",
  hotpot: "火锅|涮锅|涮羊肉|麻辣烫|冒菜|hot pot|hotpot", taiwanese: "台湾菜|台菜|台式|卤肉饭|盐酥鸡", shanghai: "上海菜|江浙菜|本帮菜|小笼包|生煎",
  northern: "东北菜|西北菜|新疆菜|北方菜|清真菜|铁锅炖|大盘鸡|肉夹馍|烤鸭|northern chinese", noodles: "面|汤面|吃碗面|兰州拉面|牛肉面|馄饨|云吞|米线|刀削面|noodles",
  chinese_bbq: "烧烤|撸串|串串|串串香|烤串|羊肉串|skewers", japanese: "日料|日本菜|日本料理|日式|寿司|sushi|刺身|omakase|乌冬|鳗鱼饭", ramen: "拉面|日式拉面|ramen",
  izakaya: "居酒屋|烧鸟|日式烧肉|yakiniku", korean: "韩餐|韩国菜|韩国料理|韩式|石锅拌饭|部队锅|炸鸡|korean", kbbq: "韩国烤肉|韩式烤肉|韩烤|烤肉|kbbq|korean bbq",
  vietnamese: "越南菜|越南粉|越南河粉|河粉|pho|banh mi", thai: "泰国菜|泰餐|泰式|冬阴功|pad thai", filipino: "菲律宾菜", sea: "马来菜|马来西亚菜|新加坡菜|印尼菜|海南鸡饭|叻沙|laksa",
  indian: "印度菜|印度餐|咖喱|curry", italian: "意大利菜|意餐|披萨|比萨|pizza|pasta|意面", mexican: "墨西哥菜|taco|tacos|burrito", western: "西餐|汉堡|burger|burgers|美式|wings",
  steak: "牛排|牛扒|steak|ribs", french: "法餐|法国菜|tapas", mediterranean: "希腊菜|地中海菜|greek", middle_eastern: "中东菜|波斯菜|土耳其菜|沙威玛|shawarma|kebab", seafood: "海鲜|生蚝|螃蟹|帝王蟹|龙虾|oysters|crab|lobster",
  vegetarian: "素食|吃素|素菜|vegan|vegetarian", brunch: "早午餐|brunch|egg benny|早餐|breakfast", cafe: "咖啡|咖啡店|甜品|奶茶|糖水|蛋糕|面包|下午茶|coffee|dessert|bubble tea", ayce: "自助|自助餐|放题|任吃|任食|吃到饱|all you can eat|ayce|buffet",
};
const inGroup = (g: string) => MENU.filter((c) => CUISINES[c].group === g);
/** Words for several kinds at once: any of them will do. Or for none on the menu: only the words are searched for. */
const FOOD_GROUPS: [CuisineId[], string][] = [
  [inGroup("chinese"), "中餐|中国菜|中餐馆|华人餐厅|chinese|chinese food"],
  [["thai", "vietnamese", "sea", "filipino"], "东南亚菜|东南亚"],
  [["kbbq", "steak"], "bbq|barbecue"],
  [["noodles", "northern"], "饺子|水饺|锅贴|dumplings"],
  [[], "小龙虾|麻小|crawfish|crayfish|清真|halal"],
];
const HALAL = /清真|\bhalal\b/;
const FOODS: Name<CuisineId[] | null>[] = [
  ...MENU.flatMap((c) => names<CuisineId[] | null>([c], [CUISINES[c].zh, CUISINES[c].en].flatMap((s) => s.split(/\s*\/\s*|·/)))),
  ...FOOD_GROUPS.flatMap(([ids, words]) => names<CuisineId[] | null>(ids, words.split("|"))),
  ...MENU.flatMap((c) => names<CuisineId[] | null>([c], (FOOD_ALIASES[c] ?? "").split("|"))),
  // 面 also means a side/surface: 上面的规则 and 见面 aren't noodle requests.
  ...names(null, ["上面", "下面", "前面", "后面", "里面", "外面", "对面", "方面", "见面", "会面", "表面", "页面", "全面", "面前", "面积", "面试", "面子", "桌面", "不辣", "微辣", "别太辣"]),
];

/** An area by its whole names: half of one ("main" course, "north") means something else alone. */
const AREAS = NEIGHBOURHOODS.flatMap((n) => names(n, [n.en, n.zh, n.short.zh, n.short.en, ...[n.en, n.zh].flatMap((s) => s.split(/\s*\/\s*/)), ...(n.words ?? [])]));

const OCCASIONS: Record<OccasionId, string> = {
  casual: "随便", friends: "朋友|聚会|闺蜜|兄弟|哥们|姐妹|同学|friends|buddies", date: "约会|女朋友|男朋友|老婆|老公|纪念日|date|date night|girlfriend|boyfriend|wife|husband|anniversary", colleagues: "同事|公司聚餐|团建|colleagues|coworkers|team dinner|team lunch",
  family: "家人|爸妈|父母|家庭|带娃|孩子|小孩|老人|爷爷奶奶|外公外婆|family|parents|kids", birthday: "生日|birthday",
  business: "商务|宴请|客户|business|client|clients", solo: "一个人|自己吃|solo|alone|by myself", latenight: "宵夜|夜宵|半夜|深夜|late night",
};
const COMPANY = (Object.keys(OCCASIONS) as OccasionId[]).flatMap((o) => names(o, OCCASIONS[o].split("|")));

const NEAR = ["附近", "周边", "旁边", "就近", "近一点", "近点", "离我近", "nearby", "near me", "near here", "around me", "around here", "close by"];
const ANYWHERE = ["距离不限", "不限距离", "远近不限", "多远都行", "远点也行", "远一点也行", "anywhere", "any distance"];
const MEALS = [
  ...names<number | null>(LUNCH, ["中午", "午饭", "午餐", "lunch", "noon"]),
  ...names<number | null>(DINNER, ["晚上", "晚饭", "晚餐", "今晚", "明晚", "傍晚", "dinner", "tonight", "night", "evening"]),
  ...names<number | null>(660, ["早茶", "早餐", "breakfast", "brunch", "早午餐", "早上", "上午", "morning"]),
  ...names<number | null>(null, ["late night", "date night", "宵夜", "夜宵", "半夜", "深夜"]),
];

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

const DAY_WORDS = /今天|今晚|今日|下班|明天|明晚|明早|后天|\b(?:today|tonight|tomorrow)\b/g;
const WEEKDAY_ZH = /(下|这|本)?(?:个)?(?:周|星期|礼拜)([一二三四五六日天1-7])/g;
const WEEKEND = /(下)?(?:个)?周末|\b(next )?weekend\b/g;
const WEEKDAY_EN = /\b(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/g;

function days(line: string, now: number): Set<number> {
  const out = new Set<number>();
  for (const m of line.matchAll(DAY_WORDS)) out.add(/明|tomorrow/.test(m[0]) ? 1 : m[0] === "后天" ? 2 : 0);
  const { dow } = vancouverClock(now);
  for (const m of line.matchAll(WEEKDAY_ZH)) {
    const weekday = /[日天]/.test(m[2]) ? 0 : number(m[2]) % 7;
    out.add(m[1] === "下" ? (7 - dow) % 7 + (weekday || 7) : (weekday - dow + 7) % 7);
  }
  // The weekend is the coming Saturday, or today on Saturday or Sunday; 下周末 is a week on.
  for (const m of line.matchAll(WEEKEND)) out.add((dow === 0 ? 0 : 6 - dow) + (m[1] || m[2] ? 7 : 0));
  const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  for (const m of line.matchAll(WEEKDAY_EN)) out.add((weekdays.indexOf(m[0].slice(0, 3)) - dow + 7) % 7);
  return out;
}

const CLOCK = new RegExp(`(${NUMBER})\\s*(?:点(?:(半)|\\s*(${NUMBER})\\s*分|钟)?|[:：]\\s*(\\d{2}))\\s*(am|pm)?|(${NUMBER})\\s*(am|pm)\\b`, "g");

function clock(line: string): number | undefined {
  for (const m of line.matchAll(CLOCK)) {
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
const TRAVEL_FIRST = new RegExp(`${MODE}\\s*(?:大概|大约|约)?\\s*(?:${AMOUNT}|(\\d+))`);
const TRAVEL_LAST = new RegExp(`${AMOUNT}\\s*(?:的)?\\s*${MODE}`);

/** How far on foot or by car: "走路十分钟", "walk 18 min", "10分钟走路", "开车半小时". */
function travel(line: string): { mode: "walk" | "drive"; minutes: number } | undefined {
  const first = line.match(TRAVEL_FIRST);
  const last = line.match(TRAVEL_LAST);
  const m = first ?? last;
  if (!m) return undefined;
  const [mode, amount, unit] = first ? [first[1], first[2] ?? first[4], first[3]] : [last![3], last![1], last![2]];
  const n = amount === "半" ? 0.5 : number(amount);
  const minutes = /小时|hour|hr/.test(unit ?? "") ? n * 60 : n;
  return { mode: /走路|步行|walk/.test(mode) ? "walk" : "drive", minutes };
}

/** Just before a food: they don't want it ("不想吃火锅", "除了日料都行", "no sushi"). */
const REFUSED = /(?:不想?吃?|不要吃?|别吃?|不能吃|不喜欢吃?|除了|吃腻了|\bno|\bnot|\bexcept|\bdon'?t (?:want|like|eat)|\bwithout|\btired of)\s*$/;
/** Between two foods that are one thing: 自助的烤肉, "korean bbq all you can eat". */
const JOINED = /^[\s的式]{0,2}$/;

/** What eating sounds like: what follows is the food. */
const EAT = /(?:想吃|要吃|去吃|吃|喝|撸|涮|来(?:点|个|份|碗|顿)|整(?:点|个)|搞(?:点|个)|找(?:个|家)?)/g;
/** Words around a food that aren't it. */
const AROUND_ZH = /^(?:的|点儿?|个|些|顿|份|碗|家|一家|一顿|一个|那种|正宗的?|好吃的|最好吃的|便宜的?|新鲜的?)+|(?:吧|呢|啊|呀|吗|了|的|的店|店|的餐厅|餐厅|餐馆|馆子|饭馆|的地方|那种|之类的?)+$/g;
const NOT_FOOD_ZH = /什么|啥|哪|随便|都行|都可以|都好|无所谓|^(?:饭|东西|点东西|好的|大餐|一起|饱|喝|晚饭|午饭|早饭|夜宵|宵夜|正餐)?$/;
const QUESTION = /什么|怎么|为什么|哪|吗|会不会|是不是|看看|帮我|能不能|可以|规则|how|what|why|when|where|which|weather|rain/;
const FILLER_EN = new Set("a an the some any i i'd we we'd want wants wanna would like to eat eating have having get getting grab craving for in at on with and or near by of my our me us is are it's its place places restaurant restaurants food foods spot spots best good great nice cheap somewhere something anything really feel feeling let's lets go going out please find show recommend this next around lunch dinner supper meal people person fine ok".split(" "));

/** The line with everything it says besides food taken out, so what's left can be looked at. */
function leftOver(line: string): string {
  let s = line;
  const cut = (from: number, to: number) => (s = s.slice(0, from) + "¦".repeat(to - from) + s.slice(to));
  for (const n of [...matches(line, AREAS), ...matches(line, COMPANY), ...matches(line, MEALS), ...matches(line, names(0, [...NEAR, ...ANYWHERE]))]) cut(n.start, n.end);
  for (const re of [DAY_WORDS, WEEKDAY_ZH, WEEKEND, WEEKDAY_EN, CLOCK, new RegExp(TRAVEL_FIRST, "g"), new RegExp(TRAVEL_LAST, "g"), /[一二两三四五六七八九十\d]+\s*(?:个人|人|位|people|ppl)/g, /以内|之内|左右/g]) {
    for (const m of s.matchAll(re)) cut(m.index, m.index + m[0].length);
  }
  return s;
}

/** A food nobody here has a word for ("小龙虾", "poke"): what follows 吃, or all there is when the line is only that. */
function unknownFood(line: string): string | undefined {
  const rest = leftOver(line);
  if (/[\u3400-\u9fff]/.test(rest)) {
    const eats = [...rest.matchAll(EAT)];
    const last = eats[eats.length - 1];
    const after = last ? rest.slice(last.index + last[0].length) : rest;
    if (!last && QUESTION.test(line)) return undefined;
    // A space ends a Chinese word, not an English name ("去吃 cactus club").
    const apart = after.replace(/([\u3400-\u9fff])\s+/g, "$1¦").replace(/\s+([\u3400-\u9fff])/g, "¦$1");
    const said = apart.split(/[¦，。,.!！?？、;；:：]+/).map((x) => x.trim()).map((x) => x.replace(AROUND_ZH, "").replace(AROUND_ZH, "")).filter((x) => !NOT_FOOD_ZH.test(x));
    // Without a word for eating, only a line that is nothing but a food's name.
    if (!last && (said.length !== 1 || said[0].length > 8 || said[0].length < 2)) return undefined;
    return said[0]?.length <= 20 && !QUESTION.test(said[0]) ? cleanWords(said[0]) : undefined;
  }
  if (QUESTION.test(line)) return undefined;
  const words = rest.split(/[^a-z'&-]+/).filter((w) => w.length > 1 && !FILLER_EN.has(w));
  return words.length && words.length <= 3 ? cleanWords(words.join(" ")) : undefined;
}

/**
 * Are these words a kind of food ("火锅", "自助烤肉"), as opposed to a place's own name ("海底捞")? A
 * place with 火锅 in its name is one more hot pot; the one called 海底捞 is the one they meant.
 */
export function isFoodWord(words: string): boolean {
  const line = words.trim().toLowerCase();
  return matches(line, FOODS).reduce((rest, n) => rest - n.word.length, line.replace(/[\s的]/g, "").length) <= 0;
}

/** Read only named choices, without a request, a key or the host computer's timezone. */
export function readLine(text: string, now: number): Intent {
  const typed = text.trim();
  const line = typed.toLowerCase();
  // The food goes on as it was typed: "Malaysian", not "malaysian".
  const asTyped = (words: string | undefined) => {
    const at = words && typed.length === line.length ? line.indexOf(words) : -1;
    return at < 0 ? words : typed.slice(at, at + words!.length);
  };
  const result: Intent = {};
  const foods = matches(line, FOODS).filter((n): n is Found<CuisineId[]> => n.value !== null);
  const wanted = foods.filter((n) => !REFUSED.test(line.slice(0, n.start)));
  result.likes = [...new Set(wanted.flatMap((n) => n.value))];
  result.bans = foods.filter((n) => !wanted.includes(n)).flatMap((n) => n.value);
  // Foods said in one breath are one thing to search for, as typed; several apart are choices.
  if (wanted.length && wanted.every((n, i) => !i || JOINED.test(line.slice(wanted[i - 1].end, n.start)))) {
    result.words = asTyped(cleanWords(line.slice(wanted[0].start, wanted[wanted.length - 1].end)));
  } else if (!foods.length) {
    result.words = asTyped(unknownFood(line));
    if (result.words) result.likes = cuisinesNamed(result.words).filter((c) => MENU.includes(c)).slice(0, 2);
  }

  // Two areas in a line are usually one inside the other ("metrotown, burnaby"): the smaller one.
  const said = matches(line, AREAS).map((n) => n.value);
  // "Downtown New West" isn't downtown Vancouver.
  const areas = said.some((n) => n.cities && n.en !== "Vancouver") ? said.filter((n) => n.en !== "Downtown") : said;
  result.hood = (areas.find((n) => !n.cities) ?? areas[0])?.en;
  result.halal = HALAL.test(line);
  result.near = matches(line, names(true, NEAR)).length > 0;
  result.occasion = matches(line, COMPANY)[0]?.value;

  const day = days(line, now);
  const onlyDay = [...day][0];
  if (day.size === 1 && onlyDay <= 6) result.day = onlyDay;
  // Ambiguous days and days outside the planning week must not turn into today in cleanIntent.
  if (!day.size || result.day !== undefined) {
    result.minutes = clock(line);
    if (result.minutes === undefined) {
      const meals = matches(line, MEALS)[0]?.value;
      if (meals !== null && (meals !== 660 || result.day !== undefined)) result.minutes = meals;
    }
  }

  const distance = travel(line);
  if (matches(line, names(true, ANYWHERE)).length) result.range = "any";
  else if (distance) {
    const { mode, minutes } = distance;
    result.range = RANGE_MODES[mode].reduce((a, b) => Math.abs(RANGES[b].minutes! - minutes) < Math.abs(RANGES[a].minutes! - minutes) ? b : a);
  }
  return cleanIntent(result);
}
