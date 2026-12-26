// What stands for a good with no photo: the phone's own little picture of what it's called (🥟 for 水饺). On the goods a
// pasted list was read as (TryList.tsx), and on a good's picture to send on (goodposter.ts).

/** By what's in its name, the first that fits. */
const PICTURES: [string, RegExp][] = [
  ["🥟", /[饺餃]|云吞|雲吞|馄饨|锅贴|鍋貼|dumpling|wonton|gyoza|potsticker/i],
  ["🥮", /月饼|月餅|mooncake/i],
  ["🍮", /蛋挞|蛋撻|布丁|双皮奶|egg tart|pudding/i],
  ["🍰", /蛋糕|芝士|提拉米苏|巴斯克|慕斯|cake|tiramisu/i],
  ["🍪", /曲奇|饼干|餅乾|雪花酥|cookie|biscuit/i],
  ["🥐", /可颂|酥|croissant|pastry/i],
  ["🍞", /吐司|面包|麵包|toast|bread|sourdough|loaf/i],
  ["🥯", /贝果|bagel|包子|馒头|\bbuns?\b|小贝|麻薯/i],
  ["🥞", /饼|餅|pancake/i],
  ["🥚", /蛋|\beggs?\b/i],
  ["🧋", /奶茶|boba|milk tea/i],
  ["🥛", /豆浆|牛奶|酸奶|milk|yogurt/i],
  ["🍵", /茶|\btea\b/i],
  ["☕", /咖啡|coffee|latte/i],
  ["🧆", /丸|狮子头|meatball/i],
  ["🍲", /汤|湯|煲|炖|燉|火锅|soup|stew|hot ?pot/i],
  ["🍜", /[面麵]|粉|noodle|ramen|\bpho\b/i],
  ["🍚", /饭|飯|粥|米|\brice\b|congee/i],
  ["🦞", /龙虾|龍蝦|lobster/i],
  ["🦀", /蟹|crab/i],
  ["🦐", /虾|蝦|shrimp|prawn/i],
  ["🦪", /蚝|蠔|贝|鲍|oyster|clam|scallop|abalone/i],
  ["🐟", /鱼|魚|三文|fish|salmon|\bcod\b/i],
  ["🦆", /鸭|鴨|duck/i],
  ["🍗", /鸡|雞|chicken|wing/i],
  ["🥩", /牛|羊|beef|lamb|steak|brisket/i],
  ["🍖", /肉|排骨|猪|豬|叉烧|pork|\bribs?\b/i],
  ["🍓", /草莓|strawberr/i],
  ["🍒", /车厘子|樱桃|cherr/i],
  ["🥭", /芒果|mango/i],
  ["🍎", /苹果|果|apple|fruit/i],
  ["🌽", /玉米|corn/i],
  ["🎃", /南瓜|pumpkin|squash/i],
  ["🥬", /菜|瓜|豆|veg|cabbage|bok choy|salad/i],
  ["🌶️", /辣|酱|醬|spicy|chil[il]|sauce/i],
  ["🍯", /蜂蜜|honey/i],
  ["💐", /花|flower|bouquet/i],
  ["🕯️", /蜡烛|蠟燭|香薰|candle/i],
  ["🧶", /钩针|针织|毛线|毛毡|crochet|knit|wool/i],
  ["💍", /首饰|耳环|戒指|项链|jewel|earring|necklace/i],
  ["🧼", /皂|soap/i],
];
/** Its first letter or character. */
export const firstOf = (name: string): string => (name.match(/[\p{L}\d]/u)?.[0] ?? "·").toUpperCase();
/** Its little picture, or its first character where none fits. */
export const signOf = (name: string): string => PICTURES.find(([, is]) => is.test(name))?.[0] ?? firstOf(name);
