// The words people use for what they want to eat, who with, when and where, in simplified Chinese,
// Cantonese and English. A line is read against them (intent-local.ts) after simple() has turned its
// traditional characters into simplified ones, so each is written once.
import { NEIGHBOURHOODS } from "./areas";
import { CUISINES, MENU } from "./cuisines";
import { DINNER, LUNCH } from "./clock";
import type { OccasionId } from "./occasion";
import type { AllergenId, CuisineId } from "./types";

/** A food in a line, as one of these: something to eat out for, something people don't eat, or both (海鲜). */
export interface Edible {
  /** The cuisines it means; null: it isn't a food here (见面). */
  food?: CuisineId[] | null;
  allergen?: AllergenId[];
  /** Neither on the menu nor on the diet card's list: 牛肉, 香菜. */
  other?: true;
}

export type Name<T> = { word: string; value: T };
export type Found<T> = Name<T> & { start: number; end: number; order: number };
export const names = <T>(value: T, words: string[]): Name<T>[] => words.map((word) => ({ word: word.trim().toLowerCase(), value })).filter((n) => n.word);
const list = <T>(value: T, words: string) => names(value, words.split("|"));

/** Whole English words, Chinese substrings; longer phrases occupy their text before shorter ones. */
export function matches<T>(line: string, entries: Name<T>[]): Found<T>[] {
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

// ---- food ----

const FOOD: Partial<Record<CuisineId, string>> = {
  cantonese: "粤菜|广东菜|广式|粤式|早茶|点心|饮茶|烧腊|烧味|烧鹅|烧鸭|叉烧|肠粉|煲仔饭|顺德菜|潮州菜|潮汕菜|潮汕|客家菜|粥|砂锅粥|潮汕粥|虾饺|酒楼|dim sum|yum cha|congee|cantonese",
  hk_cafe: "茶餐厅|港式|港餐|茶记|冰室|菠萝包|hk cafe|hong kong cafe|hong kong style",
  sichuan: "下饭|下饭菜|开胃|川菜|湘菜|川湘菜|四川菜|四川|重庆菜|重庆|湖南菜|湖南|贵州菜|麻辣|麻辣香锅|香锅|辣的|吃辣|辣一点|辣点|重口味|无辣不欢|辣子鸡|酸菜鱼|水煮鱼|烤鱼|毛血旺|麻婆豆腐|鱼香肉丝|回锅肉|口水鸡|szechuan|sichuan|spicy",
  hotpot: "火锅|小火锅|旋转火锅|旋转小火锅|涮锅|涮肉|涮羊肉|麻辣烫|冒菜|打边炉|羊蝎子|寿喜锅|寿喜烧|hot pot|hotpot|shabu shabu|shabu|sukiyaki",
  taiwanese: "台湾菜|台湾|台菜|台式|卤肉饭|盐酥鸡|三杯鸡|taiwanese",
  shanghai: "上海菜|上海|江浙菜|本帮菜|杭帮菜|淮扬菜|苏帮菜|小笼包|小笼|生煎|生煎包|xiaolongbao|xlb|soup dumplings|shanghainese",
  northern: "东北菜|东北|西北菜|西北|新疆菜|新疆|北方菜|清真菜|陕西菜|陕西|西安|北京菜|北京|老北京|山东菜|鲁菜|铁锅炖|大盘鸡|肉夹馍|烤鸭|烤全羊|锅包肉|羊肉泡馍|凉皮|northern chinese|peking duck",
  noodles: "面|面条|汤面|拌面|吃碗面|兰州拉面|牛肉面|云吞面|车仔面|馄饨|云吞|抄手|米线|米粉|过桥米线|刀削面|油泼面|重庆小面|noodle|noodles|wonton|wontons",
  chinese_bbq: "烧烤|撸串|串串|串串香|烤串|羊肉串|大排档|skewers|chinese bbq",
  japanese: "日料|日本菜|日本料理|日本|日式|日餐|寿司|刺身|生鱼片|乌冬|荞麦面|鳗鱼饭|天妇罗|炸猪排|猪排饭|铁板烧|盖饭|怀石|sushi|sashimi|omakase|udon|japanese|teppanyaki|donburi|katsu",
  ramen: "拉面|日式拉面|ramen",
  izakaya: "居酒屋|烧鸟|日式烧肉|日式烤肉|日式烧烤|日烧|yakiniku|yakitori|izakaya|japanese bbq",
  korean: "韩餐|韩料|韩国菜|韩国料理|韩国|韩式|石锅拌饭|部队锅|炸鸡|参鸡汤|豆腐锅|豆腐汤|泡菜锅|冷面|korean|korean food",
  kbbq: "韩国烤肉|韩式烤肉|韩国烧烤|韩式烧烤|韩国烧肉|韩式烧肉|韩烤|韩烧|烤肉|kbbq|k-bbq|korean bbq|korean barbecue",
  vietnamese: "越南菜|越南粉|越南河粉|越南|越式|河粉|pho|banh mi|vietnamese",
  thai: "泰国菜|泰国|泰餐|泰菜|泰式|冬阴功|pad thai|thai|thai food",
  filipino: "菲律宾菜|菲律宾|filipino",
  sea: "马来菜|马来西亚菜|马来西亚|新加坡菜|印尼菜|海南鸡饭|叻沙|肉骨茶|laksa|hainanese chicken|malaysian|singaporean|indonesian",
  indian: "印度菜|印度餐|咖喱|尼泊尔菜|curry|indian|biryani|butter chicken",
  italian: "意大利菜|意大利餐|意餐|意式|披萨|比萨|薄饼|意面|意粉|意大利面|pizza|pasta|italian",
  mexican: "墨西哥菜|墨西哥餐|塔可|taco|tacos|burrito|burritos|mexican",
  western: "西餐|汉堡|美式|burger|burgers|wings|chicken wings|fried chicken|poutine|american",
  steak: "牛排|牛扒|扒房|巴西烤肉|steak|steaks|steakhouse|ribs|smokehouse|brazilian bbq|brazilian steakhouse",
  french: "法餐|法国菜|法国餐|法式|西班牙菜|西班牙餐|tapas|french|spanish|paella",
  mediterranean: "希腊菜|地中海菜|greek",
  middle_eastern: "中东菜|波斯菜|伊朗菜|土耳其菜|黎巴嫩菜|阿富汗菜|沙威玛|shawarma|kebab|kebabs|donair|falafel|persian",
  seafood: "海鲜|海鲜大餐|鱼|虾|大虾|生蚝|螃蟹|帝王蟹|珍宝蟹|龙虾|seafood|oyster|oysters|crab|lobster|fish and chips|fish & chips",
  vegetarian: "素食|吃素|吃斋|斋|素菜|斋菜|vegan|vegetarian|plant based|plant-based",
  brunch: "早午餐|早餐|早饭|早点|松饼|brunch|breakfast|egg benny|eggs benedict|pancake|pancakes",
  cafe: "甜的|甜食|咖啡|咖啡店|咖啡厅|咖啡馆|甜品|甜点|奶茶|糖水|蛋糕|面包|下午茶|冰淇淋|coffee|cafe|dessert|desserts|bubble tea|boba|ice cream|gelato|bakery|high tea|afternoon tea",
  ayce: "自助|自助餐|放题|任吃|任食|吃到饱|无限量|all you can eat|all-you-can-eat|ayce|buffet|buffets",
};
const inGroup = (g: string) => MENU.filter((c) => CUISINES[c].group === g);
/** Words for several kinds at once: any of them will do. Or for none on the menu: only the words are searched for. */
const FOOD_GROUPS: [CuisineId[], string][] = [
  [inGroup("chinese"), "中餐|中国菜|中餐馆|中国餐馆|华人餐厅|家常菜|家乡菜|家乡味|家的味道|妈妈的味道|炒菜|小炒|私房菜|chinese|chinese food"],
  [["thai", "vietnamese", "sea", "filipino"], "东南亚菜|东南亚|southeast asian"],
  [["kbbq", "steak"], "bbq|barbecue"],
  [["noodles", "northern"], "饺子|水饺|锅贴|包子|dumplings|dumpling"],
  [["cantonese", "japanese"], "清淡|清淡的|清淡点|清淡一点|养胃"],
  [["japanese", "vegetarian", "cantonese"], "健康的|健康点|健康一点|低卡|低脂|轻食|减肥餐|减脂餐|healthy|something light"],
  [["hotpot", "noodles", "ramen"], "暖和的|暖和点|暖和一点|暖胃|暖胃的|暖身|暖身子|热乎的|热乎乎的|热腾腾的|soupy|warm and soupy|something warm"],
  [["cantonese", "noodles"], "喝汤|喝点汤|喝碗汤"],
  [["kbbq", "steak", "chinese_bbq"], "吃肉|无肉不欢|meat"],
  [[], "sports bar|sports bars|小龙虾|麻小|crawfish|crayfish|清真|halal|沙拉|salad|poke|酒吧|喝酒|有酒|喝一杯|喝两杯|喝点酒|小酌|鸡尾酒|精酿|啤酒|bar|bars|pub|pubs|cocktail|cocktails|beer|beers|beer garden|wine|wine bar|brewery|breweries|drinks|for drinks"],
];
export const FOODS: Name<CuisineId[] | null>[] = [
  ...MENU.flatMap((c) => names<CuisineId[] | null>([c], [CUISINES[c].zh, CUISINES[c].en].flatMap((s) => s.split(/\s*\/\s*|·/)))),
  ...FOOD_GROUPS.flatMap(([ids, words]) => list<CuisineId[] | null>(ids, words)),
  ...MENU.flatMap((c) => list<CuisineId[] | null>([c], FOOD[c] ?? "")),
  // 面 also means a side or a surface: 上面的规则 and 见面 aren't noodle requests.
  ...names(null, ["斋月", "皮蛋", "松花蛋", "咸蛋", "上面", "下面", "前面", "后面", "里面", "外面", "对面", "方面", "见面", "会面", "碰面", "表面", "页面", "全面", "面前", "面积", "面试", "面子", "桌面", "微辣"]),
];
/** A country or a city by itself is its food, unless it's where someone is from ("带上海朋友"). */
export const FROM_THERE = /^(?:人|来|朋友|同事|客户|同学|亲戚|室友|老板|阿姨|回来|那边)/;
/** Wishes, not dishes: what Google is asked for is the cuisine they mean. */
export const VAGUE = /^(?:辣的|吃辣|辣一点|辣点|重口味|麻辣|无辣不欢|spicy|清淡的?|清淡点|清淡一点|养胃|健康的|健康点|健康一点|低卡|低脂|轻食|减肥餐|减脂餐|暖和的|暖和点|暖和一点|暖胃的?|暖身子?|热乎的|热乎乎的|热腾腾的|soupy|warm and soupy|something warm|healthy|something light|喝点?汤|喝碗汤|甜的|甜食|吃斋|家乡味|家的味道|妈妈的味道|下饭菜?|开胃|吃素|吃肉|无肉不欢|meat)$/;
/** Going for a drink is a bar. */
export const DRINKS = /^(?:喝酒|有酒|喝一杯|喝两杯|喝点酒|小酌|drinks|for drinks)$/;

// ---- what someone doesn't eat ----

/** Foods the diet card asks about, by the words for them. */
export const ALLERGY_FOODS: Name<AllergenId[]>[] = [
  ...list<AllergenId[]>(["peanut"], "花生|peanut|peanuts"),
  ...list<AllergenId[]>(["treenut"], "坚果|树坚果|核桃|腰果|杏仁|tree nut|tree nuts"),
  ...list<AllergenId[]>(["peanut", "treenut"], "nut|nuts"),
  ...list<AllergenId[]>(["shellfish"], "虾|虾蟹|虾蟹贝类|蟹|螃蟹|贝类|贝壳类|甲壳类|shellfish|shrimp|shrimps|prawn|prawns|crab"),
  ...list<AllergenId[]>(["fish"], "鱼|fish"),
  ...list<AllergenId[]>(["shellfish", "fish"], "海鲜|seafood"),
  ...list<AllergenId[]>(["sesame"], "芝麻|sesame"),
  ...list<AllergenId[]>(["soy"], "大豆|黄豆|豆制品|soy"),
  ...list<AllergenId[]>(["chili"], "辣|辣的|辣椒|吃辣|太辣的|麻辣|重口味|spicy|spicy food|chili|chilli"),
  ...list<AllergenId[]>(["egg"], "鸡蛋|蛋|egg|eggs"),
  ...list<AllergenId[]>(["dairy"], "牛奶|奶制品|乳制品|乳糖|奶|dairy|milk|lactose"),
  ...list<AllergenId[]>(["gluten"], "麸质|无麸质|小麦|面筋|gluten|wheat"),
];
/** Others people say they don't eat: they go on the card as typed (their names in both languages, and which places are built on them: foods.ts). */
export const OTHER_FOODS: Name<true>[] = list<true>(true, "牛|猪|羊|鸡|鸭|牛肉|猪肉|羊肉|鸡肉|鸭肉|肥肉|红肉|内脏|下水|香菜|葱|洋葱|大蒜|蒜|姜|榴莲|茄子|苦瓜|蘑菇|菌菇|生的|生食|生冷|生冷的|beef|pork|lamb|mutton|chicken|duck|red meat|raw fish|raw food|cilantro|onion|onions|garlic|mushroom|mushrooms|offal|eggplant");

/** Every food there are words for, each word once. */
export const EDIBLES: Name<Edible>[] = (() => {
  const all = new Map<string, Edible>();
  const add = (word: string, e: Edible) => all.set(word, { ...all.get(word), ...e });
  // An explicit alias settles what a word is, so the later one wins (饺子, 烧烤).
  for (const n of FOODS) add(n.word, { food: n.value });
  for (const n of ALLERGY_FOODS) add(n.word, { allergen: n.value });
  for (const n of OTHER_FOODS) add(n.word, { other: true });
  return [...all].map(([word, value]) => ({ word, value }));
})();

// ---- who with, when, where ----

export const AREAS = NEIGHBOURHOODS.flatMap((n) => names(n, [n.en, n.zh, n.short.zh, n.short.en, ...[n.en, n.zh].flatMap((s) => s.split(/\s*\/\s*/)), ...(n.words ?? [])]));

/** Places people go to that aren't in Greater Vancouver: there is nothing here to show for them. */
export const ELSEWHERE = names(null, "whistler|惠斯勒|squamish|斯阔米什|abbotsford|阿伯茨福德|chilliwack|奇利瓦克|harrison|victoria|维多利亚|nanaimo|纳奈莫|kelowna|基隆拿|tofino|banff|班夫|seattle|西雅图|bellingham|calgary|卡尔加里|toronto|多伦多|bowen island|宝云岛".split("|"));

const OCCASIONS: Record<OccasionId, string> = {
  casual: "随便",
  friends: "朋友|聚会|聚餐|聚聚|聚一聚|约饭|饭局|闺蜜|兄弟|哥们|姐妹|死党|老友|室友|同学|friends|buddies|roommates|hangout|get together|get-together",
  date: "约会|有情调|情调|女朋友|男朋友|女友|男友|对象|老婆|老公|媳妇|情侣|二人世界|纪念日|相亲|浪漫|date|date night|girlfriend|boyfriend|wife|husband|anniversary|romantic",
  colleagues: "同事|公司聚餐|部门聚餐|团建|年会|colleagues|coworkers|co-workers|team dinner|team lunch|team building|work party",
  family: "儿童友好|儿童椅|宝宝椅|儿童餐|亲子|kid friendly|kid-friendly|high chair|high chairs|kids menu|家人|家里人|一家人|全家|一家三口|一家四口|一家五口|爸妈|爸爸|妈妈|父母|家庭|带娃|孩子|小孩|小朋友|宝宝|儿子|女儿|老人|长辈|岳父|岳母|公公|婆婆|爷爷|奶奶|外公|外婆|亲戚|family|parents|kids|children|toddler|grandparents|in-laws",
  birthday: "生日|过生日|庆生|大寿|寿宴|birthday|bday|b-day",
  business: "商务|宴请|应酬|客户|谈生意|谈事情|business|client|clients",
  solo: "一个人|1个人|一人|自己吃|自己一个|一人食|solo|alone|by myself|just me|table for one",
  latenight: "宵夜|夜宵|半夜|深夜|凌晨|通宵|late night|midnight",
};
export const COMPANY = (Object.keys(OCCASIONS) as OccasionId[]).flatMap((o) => list(o, OCCASIONS[o]));
/** This many or more, and nobody said who: friends, for places that take a big table. */
export const MANY = 5;

export const NEAR = ["附近", "周边", "旁边", "就近", "近一点", "近点", "离我近", "隔壁", "隔篱", "楼下", "nearby", "near me", "near here", "around me", "around here", "close by", "close to me"];
export const ANYWHERE = ["距离不限", "不限距离", "远近不限", "多远都行", "远点也行", "远一点也行", "anywhere", "any distance"];
/** Not a number, but it says how far: on foot, or not a long drive. */
export const WALKABLE = ["走路能到", "走路就能到", "走得到", "走路可到", "步行可达", "步行能到", "walkable", "walking distance"];
export const NOT_FAR = ["不要太远", "别太远", "不想太远", "不太远", "不远", "not too far", "not far"];
/** Only where the door is open now. */
export const OPEN_NOW = ["现在开着", "还开着", "还开门", "开着门", "开着的", "开着", "开门的", "营业中", "还营业", "在营业", "没关门", "没打烊", "open now", "still open", "open late"];

export const MEALS = [
  ...names<number | null>(LUNCH, ["中午", "午饭", "午餐", "晏昼", "lunch", "noon", "midday"]),
  ...names<number | null>(DINNER, ["晚上", "晚饭", "晚餐", "今晚", "明晚", "听晚", "傍晚", "夜晚", "下班", "下班后", "dinner", "supper", "tonight", "tonite", "night", "evening", "after work"]),
  ...names<number | null>(660, ["早茶", "早餐", "早饭", "早点", "breakfast", "brunch", "早午餐", "早上", "上午", "明早", "今早", "朝早", "听朝", "morning", "yum cha"]),
  ...names<number | null>(15 * 60, ["下午", "下午茶", "afternoon", "afternoon tea", "high tea"]),
  ...names<number | null>(null, ["late night", "date night", "宵夜", "夜宵", "半夜", "深夜", "凌晨"]),
];

// ---- traditional characters ----

/** Each traditional character beside its simplified one (OpenCC's table): the ones in the words above, in areas.ts and in days.ts. */
const PAIRS =
  "萬万與与業业東东兩两嚴严個个箇个爲为麗丽麼么烏乌樂乐雲云亞亚親亲們们價价會会侶侣兒儿黨党蘭兰關关興兴養养內内鼕冬涼凉淩凌" +
  "齣出劃划則则別别彆别製制務务動动勞劳華华滷卤鹵卤廳厅厭厌廂厢廚厨參参蔘参隻只臺台檯台颱台號号喫吃閤合衕同後后嗎吗聽听週周" +
  "迴回團团糰团國国聖圣塊块堅坚殼壳處处復复複复夠够頭头夾夹婦妇媽妈薑姜學学寧宁甯宁寶宝實实傢家賓宾對对壽寿爾尔侷局嶺岭嶽岳" +
  "幣币帶带幫帮廣广莊庄慶庆應应開开當当噹当唸念懷怀總总慼戚戶户揚扬撈捞擼撸齋斋鏇旋無无時时晝昼機机條条來来盃杯鬆松闆板楓枫" +
  "樹树覈核檔档橋桥樓楼檳槟歡欢氣气漢汉湯汤沒没滬沪潑泼漿浆漁渔溫温灣湾滿满濱滨爐炉燉炖點点燒烧燙烫熱热愛爱爺爷豬猪瑪玛環环" +
  "現现鹽盐蓋盖盤盘碼码禮礼離离俬私鞦秋種种祕秘積积籠笼籬篱類类粵粤紅红約约紀纪純纯納纳線线紹绍經经結结維维緬缅羅罗聯联肅肃" +
  "腸肠髒脏臟脏臘腊膩腻節节蘇苏甦苏囌苏蕎荞蓮莲蘿萝營营薩萨蔥葱矇蒙濛蒙懞蒙蝦虾蠔蚝螄蛳蠍蝎錶表見见規规訂订討讨記记試试詩诗" +
  "誕诞說说請请談谈謂谓貝贝質质貼贴貴贵車车轉转輩辈邊边達达過过還还這这遠远適适痠酸釀酿裏里鍾钟鐘钟鈡钟錢钱鐵铁銅铜鋪铺鍋锅" +
  "錫锡鎮镇長长門门間间鬧闹閨闺隊队陰阴陝陕隨随靜静麪面韓韩頁页順顺頓顿題题風风飩饨飯饭飲饮飽饱餃饺餅饼餛馄館馆饃馍馬马駕驾" +
  "魚鱼魯鲁鮮鲜鰻鳗鳥鸟雞鸡鴨鸭鵝鹅鷹鹰麥麦麩麸黃黄龍龙麵面裡里鷄鸡綫线枱台著着嚐尝幾几";
const SIMPLE = new Map(Array.from({ length: PAIRS.length / 2 }, (_, i) => [PAIRS[2 * i], PAIRS[2 * i + 1]]));

/** The line in lower case and simplified characters, letter for letter: a place in it is the same place in the line as typed. */
export function simple(line: string): string {
  const s = line.toLowerCase();
  let out = "";
  for (const c of s.length === line.length ? s : line) out += SIMPLE.get(c) ?? c;
  return out;
}
