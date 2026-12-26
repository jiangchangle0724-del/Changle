// 类似商品 · 为你推荐 (Steve, 2026-12-25), under a good on its own page: six goods of other shops. Four are promoted (推广), those
// that are really like it first; then two that are like it and that nobody promotes. What's promoted is always marked, what
// isn't never is. Pure rules: the server keeps the promoted ones and finds the rest (src/server/near.ts).
import { simplified } from "./alike";
import { asCompared } from "./text";

/** How many stand there, and how many of them are promoted. */
export const NEAR = 6;
export const NEAR_ADS = 4;
/** One shop's goods among those, while other shops have some too. */
export const NEAR_EACH = 2;

/**
 * What a good is, by its name. A family a line, after the aisle it would be in; between two "|" what is one thing, with the
 * names it goes by, in simplified characters and in English (one or many). A name's thing is the last it says: 梅菜扣肉 is
 * 扣肉, "pork and chive dumplings" are dumplings. What's made comes before what it's made of: 番茄牛腩面 is noodles, not a
 * tomato and not beef.
 */
const MADE = `
dough/dumpling 饺子 水饺 蒸饺 虾饺 蛋饺 饺 dumpling jiaozi | 锅贴 煎饺 potsticker gyoza | 馄饨 云吞 抄手 扁食 wonton | 烧卖 烧麦 shumai siumai
dough/bun 包子 肉包 菜包 豆沙包 叉烧包 奶黄包 流沙包 小笼包 小笼 灌汤包 汤包 生煎 水煎包 bao bun steamedbun | 馒头 花卷 窝头 刈包 割包 mantou
dough/pancake 煎饼 葱油饼 手抓饼 馅饼 肉饼 烧饼 春饼 鸡蛋饼 韭菜盒子 饼 pancake | 春卷 springroll | 肉夹馍 roujiamo | 凉皮 肠粉 米皮
staple/noodle 面条 拉面 拌面 炒面 汤面 牛肉面 刀削面 担担面 热干面 炸酱面 凉面 手擀面 意大利面 意面 方便面 面 noodle noodlesoup ramen udon pasta spaghetti | 米粉 河粉 螺蛳粉 酸辣粉 粉丝 米线 pho vermicelli
staple/rice 炒饭 盖饭 盖浇饭 煲仔饭 卤肉饭 便当 盒饭 拌饭 寿司 饭团 焖饭 米饭 饭 friedrice bento sushi onigiri riceball | 糯米鸡 粽子 粽 糯米饭 油饭 zongzi stickyrice | 粥 稀饭 congee porridge
cooked/soup 汤 羹 炖盅 煲汤 soup broth chowder
cooked/hotpot 火锅 麻辣烫 冒菜 串串 关东煮 锅底 hotpot malatang oden
staple/west 披萨 比萨 pizza | 汉堡 热狗 burger hamburger hotdog | 三明治 三文治 sandwich
cooked/braised 卤味 卤肉 卤蛋 卤牛 卤鸡 卤鸭 卤猪 茶叶蛋 酱牛肉 酱肉 鸭脖 鸭货 凤爪 白切鸡 口水鸡 盐焗鸡 夫妻肺片 teaegg | 腊肠 香肠 腊肉 培根 sausage bacon
cooked/roast 烤鸭 烧鸭 烧鹅 叉烧 烧肉 烤鸡 炸鸡 烤肉 烤串 羊肉串 烧烤 bbq kebab skewer friedchicken
cooked/dish 红烧 清蒸 小炒 爆炒 炒 炖 焖 煲 蒸 煎 拌 烩 扣肉 狮子头 东坡肉 回锅肉 水煮 酸菜鱼 毛血旺 麻婆 宫保 糖醋 鱼香 肉丝 干锅 椒盐 孜然 蒜蓉 白灼 葱爆 剁椒 大盘鸡 咖喱 沙拉 沙律 凉菜 家常菜 热菜 预制菜 私房菜 stew curry stirfry salad meatball
bake/bread 吐司 多士 土司 toast sandwichbread loaf | 面包 欧包 餐包 软包 法棍 bread baguette | 可颂 牛角包 羊角包 丹麦酥 croissant danish | 贝果 百吉饼 bagel | 麻薯包 甜甜圈 司康 肉桂卷 菠萝包 蛋挞 泡芙 donut doughnut scone cinnamonroll muffin eggtart puff
bake/cake 蛋糕 戚风 巴斯克 慕斯 千层 提拉米苏 cake cheesecake tiramisu mousse cupcake | 派 pie tart quiche
bake/cookie 曲奇 饼干 姜饼 蛋卷 马卡龙 布朗尼 cookie biscuit macaron brownie gingerbread | 雪花酥 牛轧糖 蛋黄酥 凤梨酥 桃酥 酥饼 酥 nougat | 月饼 mooncake
bake/sweet 汤圆 元宵 双皮奶 杨枝甘露 布丁 糖水 甜品 芋圆 豆花 豆腐花 冰粉 酒酿 圆子 pudding dessert | 雪媚娘 大福 麻薯 糍粑 年糕 mochi ricecake | 冰淇淋 雪糕 icecream gelato
drink/drink 奶茶 果茶 柠檬茶 酸梅汤 豆浆 果汁 咖啡 饮料 气泡水 milktea bubbletea coffee juice soymilk lemonade | 茶叶 红茶 绿茶 乌龙茶 普洱 花茶 白茶 茶 tea | 米酒 梅酒 酒 wine sake
snack/snack 零食 肉松 牛肉干 猪肉脯 果干 薯片 海苔 辣条 糖果 巧克力 jerky snack chip chocolate candy | 坚果 瓜子 花生 核桃 腰果 炒货 nut walnut almond cashew peanut pistachio
larder/pickle 泡菜 咸菜 酸菜 榨菜 腌菜 酱菜 辣白菜 pickle kimchi
larder/oil 玉米油 花生油 菜籽油 葵花籽油 橄榄油 芝麻油 香油 食用油 油 oil
larder/sauce 辣椒油 辣酱 辣椒酱 油泼辣子 牛肉酱 香菇酱 沙茶酱 酱料 芝麻酱 花生酱 酱 sauce chilioil peanutbutter | 调料 酱油 生抽 老抽 蚝油 料酒 味精 鸡精 白糖 红糖 冰糖 糖 盐 醋 香料 底料 花椒 胡椒 soysauce vinegar sugar salt seasoning spice
honey/honey 蜂蜜 蜜糖 honey | 果酱 枫糖浆 枫糖 jam syrup
baby/baby 辅食 婴儿 宝宝 babyfood
pet/pet 猫粮 狗粮 猫条 猫咪 狗狗 宠物 cat dog pet
made/candle 蜡烛 香薰 香氛 扩香 线香 candle diffuser incense
care/soap 手工皂 香皂 皂 soap | 面膜 护肤 面霜 精华 唇膏 口红 护手霜 lotion serum lipbalm skincare
made/jewelry 耳环 耳钉 项链 手链 手串 戒指 首饰 饰品 发夹 胸针 earring necklace bracelet jewelry
made/craft 钩针 毛线 编织 刺绣 玩偶 公仔 钥匙扣 crochet knit plush keychain | 冰箱贴 贴纸 明信片 贺卡 sticker card magnet | 陶瓷 杯子 杯垫 花瓶 ceramic mug vase
made/wear 衣服 裙子 裤子 毛衣 外套 卫衣 t恤 dress shirt hoodie sweater | 帽子 围巾 手套 袜子 hat scarf glove sock | 包包 托特包 帆布包 tote handbag backpack
salon/nail 美甲 甲油胶 穿戴甲 延长甲 nail manicure pedicure | 美睫 睫毛 eyelash lash | 剪发 染发 烫发 发型 haircut perm | 按摩 推拿 massage | 纹眉 brow
play/table 台球 八球 九球 斯诺克 billiard pool snooker | 麻将 mahjong | 桌游 boardgame | 包厢 卡拉ok ktv karaoke`;
const RAW = `
meat/beef 牛肉 牛腩 牛排 牛腱 牛展 牛尾 肥牛 牛筋 牛小排 和牛 beef steak brisket
meat/pork 猪肉 排骨 五花肉 猪蹄 肘子 里脊 猪排 pork rib
meat/lamb 羊肉 羊排 羊腿 羊蝎子 羊肉片 lamb mutton goat
meat/poultry 鸡肉 鸡腿 鸡翅 鸡胸 鸡爪 土鸡 走地鸡 三黄鸡 乌鸡 鸡 chicken | 鸭腿 鸭 duck | 鹅 火鸡 鹌鹑 goose turkey quail
egg/egg 鸡蛋 土鸡蛋 鸭蛋 鹌鹑蛋 皮蛋 咸蛋 咸鸭蛋 蛋 egg
sea/fish 三文鱼 鳕鱼 带鱼 黄鱼 鲈鱼 银鳕鱼 鱼片 鱼丸 鱼蛋 鱼头 鱼 fish salmon cod sablefish
sea/seafood 虾仁 大虾 虾 shrimp prawn | 螃蟹 大闸蟹 蟹 crab | 生蚝 扇贝 带子 蛤蜊 花甲 花蛤 青口 鲍鱼 海参 鱿鱼 章鱼 龙虾 海鲜 oyster scallop clam mussel abalone squid lobster seafood
veg/leaf 青菜 菠菜 白菜 大白菜 上海青 小白菜 油麦菜 生菜 空心菜 菜心 芥兰 韭菜 香菜 芹菜 豆苗 苋菜 蔬菜 菜 spinach bokchoy lettuce cabbage kale celery chive vegetable veggie greens
veg/root 萝卜 胡萝卜 白萝卜 土豆 红薯 山药 芋头 莲藕 藕 洋葱 大蒜 姜 carrot potato radish yam taro onion garlic ginger | 南瓜 冬瓜 pumpkin squash
veg/gourd 番茄 小番茄 黄瓜 茄子 辣椒 青椒 椒 苦瓜 丝瓜 玉米 豆角 四季豆 毛豆 西兰花 花菜 芦笋 tomato tomatoes cucumber eggplant pepper corn bean broccoli cauliflower asparagus
veg/mushroom 香菇 蘑菇 平菇 金针菇 木耳 松茸 鸡枞 菌菇 菌 mushroom matsutake chanterelle
veg/tofu 豆腐 豆干 腐竹 豆皮 千张 tofu beancurd
fruit/fruit 苹果 梨 桃子 樱桃 车厘子 提子 蓝莓 草莓 葡萄 西瓜 哈密瓜 橙子 橘子 柚子 柠檬 芒果 榴莲 荔枝 龙眼 猕猴桃 火龙果 牛油果 石榴 杨梅 柿子 菠萝 凤梨 水果 apple pear peach cherry cherries blueberry blueberries strawberry strawberries grape watermelon melon orange mandarin pomelo lemon mango mangoes durian lychee kiwi avocado persimmon pineapple fruit berries
larder/grain 大米 珍珠米 香米 糙米 糯米 米 rice | 面粉 flour | 小米 黑米 燕麦 杂粮 红豆 绿豆 黄豆 薏米 豆 millet oat grain
dried/dried 干货 枸杞 红枣 桂圆 银耳 燕窝 花胶 人参 海带 紫菜 虾米 干贝 goji jujube seaweed ginseng
dairy/dairy 牛奶 酸奶 奶酪 黄油 芝士 milk yogurt cheese butter
plant/flower 鲜花 花束 干花 永生花 玫瑰 向日葵 郁金香 flower bouquet rose tulip | 绿植 多肉 盆栽 种子 花苗 菜苗 苗 plant succulent seedling`;
/** Said of a few things together, it says the least: 月饼礼盒 is 月饼. */
const SETS = "\nset/set 套餐 拼盘 礼盒 礼包 礼篮 组合 全家桶 家宴 篮子 篮 combo set platter hamper basket box bundle";
/** Words that say how it's cooked: anywhere in a name. (Any other single character is a thing only where it ends the word: 面 of 牛腩面, not of 面筋.) */
const COOKED = "炒炖焖煲蒸煎拌烩";

interface Thing {
  aisle: string;
  family: string;
  thing: string;
  /** made 3, what it's made of 2, some together 1 */
  rank: number;
}
const NAMED = new Map<string, Thing>();
for (const [n, table] of [SETS, RAW, MADE].entries())
  for (const line of table.trim().split("\n")) {
    const [where, ...words] = line.split(" ");
    const [aisle, family] = where.split("/");
    let nth = 0;
    for (const word of words) word === "|" ? nth++ : NAMED.set(word, { aisle, family, thing: `${family} ${nth}`, rank: n + 1 });
  }
const HAN = /\p{Script=Han}/u;
const END = "(?!\\p{Script=Han})";
/** (the longest first: 牛肉面 isn't read as beef and then noodles) */
const WORDS = new RegExp(
  [...NAMED.keys()]
    .sort((a, b) => b.length - a.length)
    .map((word) => (!HAN.test(word) ? `\\b${word}(?:s|es)?\\b` : word.length === 1 && !COOKED.includes(word) ? word + END : word))
    .join("|"),
  "gu",
);
const one = (word: string): Thing | undefined => NAMED.get(word) ?? NAMED.get(word.replace(/s$/, "")) ?? NAMED.get(word.replace(/es$/, ""));
const thingsIn = (text: string): Thing[] => [...text.matchAll(WORDS)].flatMap(([word]) => one(word) ?? []);
/** The last of the highest rank it says. */
const thingOf = (said: readonly Thing[]): Thing | null => said.reduce<Thing | null>((best, thing) => (!best || thing.rank >= best.rank ? thing : best), null);

/** Two words of English that are one thing here. */
const JOINED = new RegExp(
  ["steamed bun", "spring roll", "hot pot", "hot dog", "fried chicken", "fried rice", "sticky rice", "rice cake", "rice ball", "noodle soup", "stir fry", "sandwich bread", "cinnamon roll", "egg tart", "tea egg", "ice cream", "milk tea", "bubble tea", "soy milk", "baby food", "chili oil", "peanut butter", "lip balm", "board game", "bean curd", "bok choy", "siu mai", "soy sauce"]
    .map((words) => `\\b${words.replace(" ", "[ -]")}(?=s?\\b)`)
    .join("|"),
  "g",
);
/** How much of it there is: 6 寸, 30 枚, 10kg, 一只, 半打. */
const AMOUNT = /(?:\d[\d./×x*-]*\s*|[一二三四五六七八九十半两]+)(?:寸|厘米|毫米|米|克|千克|公斤|斤|两|磅|毫升|升|个|只|枚|颗|粒|块|片|条|包|袋|盒|瓶|罐|份|件|支|束|人份|人|位|层|打)(?!\p{Script=Han})|\d[\d./×x*-]*\s*(?:kg|g|lbs?|oz|ml|l|cm|mm|inch(?:es)?|in|pcs?|packs?|ct|dozen|people)?(?![a-z])/gu;
const read = (text: string): string => simplified(asCompared(text)).replace(JOINED, (words) => words.replace(/[ -]/g, "")).replace(AMOUNT, " ");
/** What a name says before what's in it: "水饺（猪肉白菜）", "Dumplings with pork". */
const headOf = (name: string): string => name.split(/[（(【[{,，、:：;；/|·+]|\s[-–—]\s|\s(?:with|w\/|for|in|of|from)\s/u).find((part) => part.trim()) ?? "";
/** Words that say nothing of what it is: how it's made, how good it is, for whom. */
const PLAIN = /手工|自制|现做|现烤|新鲜|有机|本地|特价|招牌|经典|原味|家常|秘制|特色|传统|正宗|老式|家庭装|大份|小份|速冻|冷冻|限定|每日|今日|散养|称重|推荐|热卖|热销|人气|新品|其他|全部|主食|特级|精选|优选|精品|homemade|fresh|organic|local|special|classic|original|handmade|frozen|daily|small|medium|large|family|popular|other/gu;
const wordsOf = (text: string): string[] => [...text.replace(PLAIN, " ").matchAll(/\p{Script=Han}+|[a-z]{3,}/gu)].map(([run]) => run);
const single = (word: string): string => (HAN.test(word) ? word : word.replace(/(?:es|s)$/, ""));

export interface NearGood {
  name: string;
  /** the part of its shop's list it's in */
  section: string;
  /** its kind of shop */
  trade: string;
  /** in cents */
  price: number;
}
/** A good as it's compared: the thing it is, if that's known; the families of all it says; its name two characters at a time (word by word in English); how it ends, where that isn't known (酸嘢 of 芒果酸嘢). */
interface Known {
  is: Thing | null;
  says: ReadonlySet<string>;
  pairs: ReadonlySet<string>;
  tail: string;
  shelf: string;
}
const KEPT = new Map<string, Known>();
function known({ name, section }: NearGood): Known {
  const key = `${name}\n${section}`;
  const had = KEPT.get(key);
  if (had) return had;
  const whole = read(name);
  const head = headOf(whole);
  const shelf = read(section);
  const last = wordsOf(head).at(-1) ?? "";
  const end = [...last.matchAll(WORDS)].at(-1);
  const told = !!end && end.index + end[0].length === last.length;
  const fresh: Known = {
    // (by its name up to what's in it; else by all of it; else by the shelf it's on)
    is: thingOf([thingsIn(head), thingsIn(whole), thingsIn(shelf)].find((said) => said.length) ?? []),
    says: new Set(thingsIn(whole).map(({ family }) => family)),
    pairs: new Set(wordsOf(whole).flatMap((word) => (HAN.test(word) && word.length > 1 ? Array.from(word).slice(1).map((char, at) => Array.from(word)[at] + char) : [single(word)]))),
    tail: told ? "" : HAN.test(last) ? (last.length > 1 ? Array.from(last).slice(-2).join("") : "") : single(last),
    shelf: wordsOf(shelf).join(" "),
  };
  if (KEPT.size > 5000) KEPT.clear();
  KEPT.set(key, fresh);
  return fresh;
}

/** From here up two goods are really alike: the same thing, one of its family, or of the same aisle. */
export const ALIKE = 200;

/**
 * How like one another two goods are: 400 and up, the same thing (水饺, 蒸饺); 300, of its family (馄饨); 200, of the same aisle
 * (包子, 葱油饼); 100, on a shelf of the same name at the same kind of shop; and up to 99 more for the words they share, what's
 * in them, the kind of shop and what they cost.
 */
export function likeness(a: NearGood, b: NearGood): number {
  const [x, y] = [known(a), known(b)];
  const trade = a.trade === b.trade;
  const kin = !!x.is && !!y.is && x.is.family === y.is.family;
  const near = !!x.is && !!y.is && x.is.aisle === y.is.aisle;
  // (what they end with isn't known here, and it's the same: 南宁酸嘢, 芒果酸嘢)
  const called = x.tail !== "" && x.tail === y.tail;
  const shared = [...x.pairs].filter((pair) => y.pairs.has(pair)).length;
  const words = shared && (2 * shared) / (x.pairs.size + y.pairs.size);
  const within = Math.min(2, [...x.says].filter((family) => y.says.has(family)).length);
  const cost = a.price > 0 && b.price > 0 ? Math.min(a.price, b.price) / Math.max(a.price, b.price) : 0;
  const step = (kin && x.is!.thing === y.is!.thing) || called ? 4 : kin ? 3 : near ? 2 : trade && x.shelf !== "" && x.shelf === y.shelf ? 1 : 0;
  return 100 * step + Math.round(40 * words + 10 * within + (trade ? 20 : 0) + 15 * cost);
}
const stepOf = (like: number): number => Math.floor(like / 100);

export interface Ranked<T> {
  good: T;
  shop: string;
  /** `likeness` to the good whose page it is */
  like: number;
  promoted: boolean;
  /** among equals: one with a picture, then the one more of which has gone */
  pictured: boolean;
  sold: number;
}
/** So many of them, in their order; more than `each` of one shop's only where there aren't enough others. */
export function fair<T>(list: readonly Ranked<T>[], most: number, each = NEAR_EACH): Ranked<T>[] {
  const count = new Map<string, number>();
  const first = list.filter(({ shop }) => {
    count.set(shop, (count.get(shop) ?? 0) + 1);
    return count.get(shop)! <= each;
  });
  const chosen = new Set(first.slice(0, most));
  for (const more of list) if (chosen.size < most) chosen.add(more);
  return list.filter((good) => chosen.has(good));
}

/**
 * What stands under a good: up to four promoted, those really like it first, and those as like it as each other in turn
 * (`dice`: 0 to 1, new each time); then what's most like it that nobody promotes, two of them, and as many more as there
 * aren't promoted ones. A promoted good that has no place here just now isn't shown as one nobody promotes.
 */
export function nearBy<T>(goods: readonly Ranked<T>[], dice: () => number): { ads: Ranked<T>[]; rest: Ranked<T>[] } {
  const turn = new Map(goods.map((good) => [good, dice()]));
  const byStep = (a: Ranked<T>, b: Ranked<T>) => stepOf(b.like) - stepOf(a.like);
  const ads = fair(goods.filter((good) => good.promoted).sort((a, b) => byStep(a, b) || turn.get(a)! - turn.get(b)!), NEAR_ADS);
  const rest = fair(goods.filter((good) => !good.promoted).sort((a, b) => byStep(a, b) || Number(b.pictured) - Number(a.pictured) || b.like - a.like || b.sold - a.sold), NEAR - ads.length);
  return { ads, rest };
}
