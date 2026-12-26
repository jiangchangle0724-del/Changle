import { describe, expect, it } from "vitest";
import { ALIKE, likeness, NEAR, NEAR_ADS, nearBy, type NearGood, type Ranked } from "../src/engine/near";

// 类似商品 · 为你推荐 (src/engine/near.ts): what's like what, and which six stand under a good. Made-up goods, as shops here call theirs.

const good = (name: string, trade = "kitchen", section = "", price = 1500): NearGood => ({ name, section, trade, price });
/** Which of these is like the first: the names of those that are at least so like it, the likest first (300: of its family). */
const like = (name: string, others: string[], least = 300): string[] =>
  others.map((other) => [other, likeness(good(name), good(other))] as const).filter(([, n]) => n >= least).sort((a, b) => b[1] - a[1]).map(([other]) => other);

const SHELF = [
  "韭菜鸡蛋水饺", "手工鲜肉大馄饨 30 只", "梅菜扣肉", "红烧牛腩", "番茄牛腩面", "葱油拌面", "扬州炒饭", "冬瓜薏米排骨汤", "老母鸡汤", "奶黄包", "鲜肉小笼 12 个", "豆沙粽子", "北海道牛奶吐司", "黄油可颂",
  "巴斯克芝士蛋糕 6 寸", "草莓奶油蛋糕", "手工曲奇（称重）", "鲜肉月饼礼盒", "五常大米 10kg", "散养土鸡蛋 30 枚", "菠菜", "冬季胡萝卜", "本地蜂蜜 500 克", "手切羊肉片", "三黄鸡一只", "银鳕鱼 2lb", "大豆蜡香薰蜡烛", "手工皂",
  "珍珠奶茶", "云南鲜花", "杨枝甘露", "辣椒油", "四川泡菜", "卤牛肉", "北京烤鸭",
];

describe("what is like what", () => {
  it.each([
    ["手工猪肉白菜水饺", ["韭菜鸡蛋水饺", "手工鲜肉大馄饨 30 只"]],
    ["Pork & chive dumplings (50 pc)", ["韭菜鸡蛋水饺", "手工鲜肉大馄饨 30 只"]],
    ["Dumplings with pork and cabbage", ["韭菜鸡蛋水饺", "手工鲜肉大馄饨 30 只"]],
    ["抹茶戚风蛋糕", ["草莓奶油蛋糕", "巴斯克芝士蛋糕 6 寸"]],
    ["Basque cheesecake, 6 inch", ["巴斯克芝士蛋糕 6 寸", "草莓奶油蛋糕"]],
    ["全麦贝果", ["北海道牛奶吐司", "黄油可颂"]],
    ["台湾红烧牛肉面", ["番茄牛腩面", "葱油拌面"]],
    ["Beef noodle soup", ["番茄牛腩面", "葱油拌面"]],
    ["山药排骨湯", ["冬瓜薏米排骨汤", "老母鸡汤"]],
    ["餃子（豬肉白菜）", ["韭菜鸡蛋水饺", "手工鲜肉大馄饨 30 只"]],
    ["初生蛋 一打", ["散养土鸡蛋 30 枚"]],
    ["东北珍珠米 15lb", ["五常大米 10kg"]],
    ["Free-range eggs", ["散养土鸡蛋 30 枚"]],
    ["小油菜", ["菠菜"]],
    ["肉松小貝蛋糕", ["草莓奶油蛋糕", "巴斯克芝士蛋糕 6 寸"]],
    ["五仁月饼", ["鲜肉月饼礼盒", "手工曲奇（称重）"]],
    ["薰衣草蜡烛 200g", ["大豆蜡香薰蜡烛"]],
    ["麻辣兔头", []],
    ["猫山王榴莲", []],
    ["雪花牛肉", []],
  ])("%s", (name, others) => {
    expect(like(name, SHELF).sort()).toEqual([...others].sort());
  });

  it("the same thing before its family, whatever words they share", () => {
    expect(like("手工猪肉白菜水饺", ["猪肉白菜大馄饨", "三鲜水饺"])).toEqual(["三鲜水饺", "猪肉白菜大馄饨"]);
    expect(like("酸菜鱼", ["酸菜水饺", "水煮牛肉", "三文鱼 1 磅"])).toEqual(["水煮牛肉"]);
  });

  it("then what's in the same aisle; no further", () => {
    expect(like("手工猪肉白菜水饺", SHELF, ALIKE).sort()).toEqual(["韭菜鸡蛋水饺", "手工鲜肉大馄饨 30 只", "奶黄包", "鲜肉小笼 12 个"].sort());
    expect(like("菠菜", ["冬季胡萝卜", "本地番茄", "蓝莓 5 磅", "菠菜猪肉水饺"], ALIKE)).toEqual(["冬季胡萝卜", "本地番茄"].sort((a, b) => likeness(good("菠菜"), good(b)) - likeness(good("菠菜"), good(a))));
    expect(like("五常大米 10kg", ["玉米油 3L", "生抽 1.8L", "高筋面粉", "冬瓜", "手工皂"], ALIKE).sort()).toEqual(["高筋面粉", "玉米油 3L", "生抽 1.8L"].sort());
    expect(like("手工皂", ["日式美甲", "大豆蜡烛", "玫瑰面膜"], ALIKE)).toEqual(["玫瑰面膜"]);
    // (the family before the aisle, whatever else they share)
    expect(likeness(good("猪肉白菜水饺"), good("鲜虾云吞", "farm", "", 9000))).toBeGreaterThan(likeness(good("猪肉白菜水饺"), good("猪肉白菜包子")));
  });

  it("what isn't known is like what ends the same, or stands on a shelf of the same name at the same kind of shop", () => {
    expect(like("南宁酸嘢", ["芒果酸嘢", "南宁老友粉"])).toEqual(["芒果酸嘢"]);
    const [beads, more, other] = [good("海蓝", "handmade", "水晶"), good("月光", "handmade", "水晶"), good("月光", "farm", "水晶")];
    expect(likeness(beads, more)).toBeGreaterThan(likeness(beads, other));
    expect(likeness(beads, more)).toBeLessThan(ALIKE);
    // (招牌 and 推荐 are on everybody's list)
    expect(likeness(good("海蓝", "handmade", "招牌"), good("石榴石", "handmade", "招牌"))).toBeLessThan(100);
  });
});

/** Names as shops here give their goods, by what they are; and one of each to tell them by. */
const WANT: Record<string, string[]> = {
  dumpling: ["三鲜水饺 40个", "猪肉大葱饺子", "鲜虾云吞", "红油抄手", "糯米烧麦", "Pan-fried potstickers", "Shrimp wontons (20)", "白菜猪肉饺子（冷冻）", "韭黄虾仁蒸饺", "蛋饺 12只"],
  bun: ["鲜肉包子", "奶黄流沙包", "上海生煎 8 只", "花卷馒头", "BBQ pork buns", "Pork bao", "蟹粉小笼", "南瓜馒头"],
  pancake: ["山东煎饼", "葱油饼 5 张", "牛肉馅饼", "韭菜盒子", "scallion pancakes", "千层肉饼", "陕西肉夹馍", "西安凉皮", "广式肠粉"],
  noodle: ["兰州牛肉面", "重庆小面", "Dan dan noodles", "柳州螺蛳粉", "酸辣粉", "手擀面 2 磅", "担担面", "Pork chop ramen", "冷面"],
  rice: ["台式卤肉饭", "扬州炒饭", "蛋黄肉粽 5 个", "皮蛋瘦肉粥", "三文鱼寿司拼盘", "Fried rice with shrimp", "日式便当", "荷叶糯米鸡"],
  soup: ["花胶鸡汤", "玉米排骨汤 1.5L", "罗宋汤", "Bone broth 1L", "四神汤", "牛尾汤"],
  dish: ["红烧肉", "清蒸鲈鱼", "宫保鸡丁", "鱼香肉丝", "麻婆豆腐", "糖醋排骨", "水煮鱼", "剁椒鱼头", "梅菜扣肉", "干锅牛蛙", "Beef curry", "炒时蔬", "孜然羊肉"],
  braised: ["卤牛腱", "酱牛肉 1磅", "自制香肠", "四川腊肉", "口水鸡", "卤味拼盘", "茶叶蛋"],
  roast: ["北京烤鸭", "蜜汁叉烧", "羊肉串 10 串", "韩式炸鸡", "港式烧鹅"],
  bread: ["日式生吐司", "全麦欧包", "Butter croissants", "葱花面包", "蛋挞 6 个", "Everything bagels", "港式菠萝包", "蔓越莓司康", "Sourdough bread"],
  cake: ["生日蛋糕 8寸", "抹茶千层", "提拉米苏", "Lemon tart", "Chocolate cake", "栗子蒙布朗蛋糕", "苹果派"],
  cookie: ["蔓越莓曲奇", "抹茶雪花酥", "牛轧糖", "鲜肉月饼", "蛋黄酥礼盒 6个", "凤梨酥", "Chocolate chip cookies", "圣诞姜饼屋"],
  sweet: ["黑芝麻汤圆", "杨枝甘露", "红豆年糕", "雪媚娘 4 个", "芋圆烧仙草", "双皮奶", "Mango pudding"],
  drink: ["手打柠檬茶", "珍珠奶茶", "现磨豆浆 1L", "正山小种红茶", "自酿梅酒", "Cold brew coffee", "武夷岩茶"],
  snack: ["四川牛肉干", "琥珀核桃", "麻辣花生", "Beef jerky", "炒瓜子", "海苔肉松"],
  pickle: ["韩式泡菜", "四川泡菜 1罐", "东北酸菜", "Kimchi 500g"],
  oil: ["非转基因玉米油 3L", "花生油", "Olive oil", "芝麻香油"],
  sauce: ["金兰生抽 1.8L", "镇江陈醋", "油泼辣子", "XO酱", "Chili oil", "香菇牛肉酱", "火锅底料", "自制沙茶酱"],
  honey: ["本地蜂蜜 1kg", "Raw honey", "草莓果酱"],
  beef: ["安格斯牛排", "雪花牛肉片", "牛腩 2磅", "Ribeye steak", "A5和牛"],
  pork: ["黑猪五花肉", "猪肋排骨", "猪蹄"], lamb: ["羔羊排", "手切羊肉", "羊蝎子"],
  poultry: ["走地鸡一只", "鸡翅中 2lb", "老鸭", "Whole chicken", "三黄鸡"],
  egg: ["土鸡蛋 一打", "初生蛋", "咸鸭蛋 6 枚", "Free range eggs"],
  fish: ["野生三文鱼", "银鳕鱼片", "手打鱼丸", "Sablefish fillet", "冰鲜黄鱼 2条"],
  seafood: ["温哥华大闸蟹", "珍宝蟹 Dungeness crab", "活生蚝 一打", "斑点虾 1磅", "冷冻鲍鱼", "Spot prawns"],
  leaf: ["小油菜", "有机菠菜", "韭菜一把", "上海青 1lb", "Baby bok choy", "豆苗"],
  root: ["有机胡萝卜", "日本南瓜", "铁棍山药", "Kabocha squash", "黄心土豆 10lb"],
  gourd: ["本地番茄", "水果黄瓜", "甜玉米 6根", "Cherry tomatoes", "螺丝椒"],
  mushroom: ["新鲜松茸", "干香菇", "Chanterelle mushrooms"],
  fruit: ["本地蓝莓 5 磅", "猫山王榴莲", "海南荔枝", "Fuji persimmon", "草莓一箱", "麒麟西瓜", "车厘子"],
  grain: ["五常大米 10kg", "泰国香米", "小米 2lb", "高筋面粉", "Jasmine rice 8kg"],
  dried: ["新疆红枣", "枸杞 500g", "即食燕窝", "Dried seaweed", "桂圆干"],
  flower: ["玫瑰花束", "多肉盆栽", "Tulip bouquet", "番茄苗", "向日葵"],
  candle: ["大豆蜡烛", "扩香石", "Soy candle"], soap: ["羊奶皂", "玫瑰面膜", "Handmade soap", "护手霜"],
  jewelry: ["珍珠耳环", "水晶手串", "Silver necklace"], craft: ["钩针玩偶", "手绘贺卡", "陶瓷杯", "Crochet bunny", "手工钥匙扣"],
  wear: ["手织围巾", "帆布包", "Kids sweater", "羊毛帽子"], nail: ["日式美甲", "穿戴甲", "睫毛嫁接", "肩颈按摩", "Gel manicure"],
  table: ["中式八球", "Snooker table", "自动麻将桌"], set: ["两人家宴套餐", "农场周末篮", "Family combo", "农场大礼包"], hotpot: ["鸳鸯火锅", "麻辣烫"],
  pet: ["猫咪冻干", "手工狗粮", "Dog treats"], baby: ["宝宝辅食泥"], tofu: ["卤水豆腐", "手工腐竹"], dairy: ["鲜牛奶 2L", "希腊酸奶"], west: ["玛格丽特披萨", "牛肉汉堡", "鸡肉三明治"],
};
const SAMPLE: Record<string, string> = { dumpling: "饺子", bun: "包子", pancake: "饼", noodle: "面条", rice: "米饭", soup: "汤", dish: "红烧", braised: "卤味", roast: "烧烤", bread: "面包", cake: "蛋糕", cookie: "饼干", sweet: "甜品", drink: "奶茶", snack: "零食", pickle: "泡菜", sauce: "酱料", oil: "食用油", honey: "蜂蜜", beef: "牛肉", pork: "猪肉", lamb: "羊肉", poultry: "鸡肉", egg: "鸡蛋", fish: "鱼", seafood: "海鲜", leaf: "青菜", root: "萝卜", gourd: "番茄", mushroom: "蘑菇", fruit: "水果", grain: "大米", dried: "干货", flower: "鲜花", candle: "蜡烛", soap: "皂", jewelry: "首饰", craft: "玩偶", wear: "衣服", nail: "美甲", table: "台球", set: "套餐", hotpot: "火锅", pet: "宠物", baby: "辅食", tofu: "豆腐", dairy: "牛奶", west: "汉堡" };

describe("what a name says it is", () => {
  const isLike = (name: string) => Object.entries(SAMPLE).filter(([, sample]) => likeness({ name, section: "", trade: "a", price: 1 }, { name: sample, section: "", trade: "b", price: 9 }) >= 300).map(([family]) => family);
  it.each(Object.entries(WANT))("%s", (family, names) => {
    expect(names.map((name) => `${name}: ${isLike(name).join() || "?"}`)).toEqual(names.map((name) => `${name}: ${family}`));
  });
});

describe("the six under it", () => {
  const put = (name: string, shop: string, like: number, more: Partial<Ranked<string>> = {}): Ranked<string> => ({ good: name, shop, like, promoted: false, pictured: true, sold: 0, ...more });
  const ad = (name: string, shop: string, like: number) => put(name, shop, like, { promoted: true });
  const names = (list: Ranked<string>[]) => list.map((one) => one.good);
  let n = 0;
  const dice = () => ((n = (n * 7 + 3) % 11), n / 11);

  it("four promoted, the really alike first; then two nobody promotes, the likest first", () => {
    const { ads, rest } = nearBy([put("a", "1", 320), put("b", "2", 330), put("c", "3", 210), ad("x", "4", 20), ad("y", "5", 350), ad("z", "6", 210), ad("w", "7", 30), ad("v", "8", 10), ad("u", "9", 310)], dice);
    expect([ads.length, rest.length]).toEqual([NEAR_ADS, NEAR - NEAR_ADS]);
    expect(names(ads).slice(0, 3).sort()).toEqual(["u", "y", "z"]);
    expect(names(ads)[2]).toBe("z");
    expect(names(rest)).toEqual(["b", "a"]);
  });

  it("those as like it as each other take turns", () => {
    const list = ["1", "2", "3", "4", "5", "6"].map((shop) => ad(shop, shop, 300 + Number(shop)));
    const first = new Set(Array.from({ length: 60 }, (_, at) => names(nearBy(list, () => ((at * 37 + ++n * 17) % 101) / 101).ads)[0]));
    expect(first.size).toBeGreaterThan(3);
  });

  it("fewer promoted, more of the others; one promoted and without a place isn't shown as one nobody promotes", () => {
    const four = nearBy([ad("x", "4", 300), put("a", "1", 220), put("b", "2", 210), put("c", "3", 90), put("d", "5", 30), put("e", "6", 20), put("f", "7", 10)], dice);
    expect([names(four.ads), names(four.rest)]).toEqual([["x"], ["a", "b", "c", "d", "e"]]);
    const many = nearBy(["1", "2", "3", "4", "5"].map((shop) => ad(shop, shop, 300)), dice);
    expect([many.ads.length, many.rest.length]).toEqual([4, 0]);
  });

  it("two of a shop's at the most, while others have some", () => {
    const mine = ["m1", "m2", "m3", "m4"].map((name) => ad(name, "m", 330));
    expect(names(nearBy([...mine, ad("x", "x", 10), ad("y", "y", 10)], dice).ads).filter((name) => name.startsWith("m"))).toHaveLength(2);
    expect(nearBy(mine, dice).ads).toHaveLength(4);
  });

  it("among equals one with a picture first, then the likest, then what sells", () => {
    const { rest } = nearBy([put("bare", "1", 390, { pictured: false }), put("few", "2", 310, { sold: 1 }), put("many", "3", 310, { sold: 9 }), put("kin", "4", 250)], dice);
    expect(names(rest)).toEqual(["many", "few", "bare", "kin"]);
  });
});
