// Foods people say they don't eat in their own words (牛肉, pork), and how to tell that a place is built on
// one: its name says so (台北牛肉面, "Baco Burger"), all it's known for is made of it, or its kind is (a
// steakhouse). Google has no menus, so for any other place the card only reminds to ask.
import type { CuisineId, Place, Text } from "./types";

interface Food extends Text {
  /** The other ways people say it, whole. */
  said: RegExp;
  /** Words in a place's name that say it's about this. (No lookbehind: older iPhones can't read it.) */
  named?: RegExp;
  /** What it's known for (dishes.ts) that is made of it. */
  dishes?: string[];
  kinds?: CuisineId[];
}

const BEEF = {
  named: /牛(?:肉|排|扒|腩|[杂雜]|丸|骨|筋|角|大碗)|[肥和]牛|潮汕?牛|\bbeef\b|steak|wagyu|\bgyu|brisket|bulgogi|prime rib|rib ?eye|burger|[汉漢]堡/i,
  dishes: ["beef_noodle", "lanzhou", "pho", "yakiniku", "burgers", "steak"],
};
const PORK = {
  named: /[猪豬豚]|叉[烧燒]|肉[夹夾][馍饃]|[卤滷魯]肉|五花|\bpork\b|bacon|\bham\b|char ?siu|samgyup|ton[kc]atsu|tonkotsu/i,
  dishes: ["tonkatsu", "braised_pork_rice", "roujiamo", "xlb", "shengjian", "siu_mei", "ramen"],
};
const LAMB = { named: /羊(?!城)|\blamb\b|mutton|\bgoat\b/i, dishes: ["lamb"] };

const FOODS: Food[] = [
  { zh: "牛肉", en: "Beef", said: /^牛$/, ...BEEF, kinds: ["steak"] },
  { zh: "猪肉", en: "Pork", said: /^[猪豬]肉?$/, ...PORK },
  { zh: "羊肉", en: "Lamb", said: /^(羊|mutton)$/i, ...LAMB },
  {
    zh: "红肉", en: "Red meat", said: /^[红紅]肉$/,
    named: new RegExp([BEEF, PORK, LAMB].map((x) => x.named.source).join("|"), "i"),
    dishes: [...BEEF.dishes, ...PORK.dishes, ...LAMB.dishes, "kbbq", "skewers", "bbq", "kebab"],
    kinds: ["steak", "kbbq", "chinese_bbq"],
  },
  { zh: "鸡肉", en: "Chicken", said: /^[鸡雞]肉?$/, named: /[鸡雞](?!尾|蛋|西)|chicken|\bwings?\b|yakitori/i, dishes: ["fried_chicken", "popcorn_chicken", "chicken_rice", "yakitori"] },
  { zh: "鸭肉", en: "Duck", said: /^[鸭鴨]肉?$/, named: /[鸭鴨]|\bduck\b/i, dishes: ["roast_duck"] },
  { zh: "内脏", en: "Offal", said: /^(內臟|下水|杂碎|organ meat|innards)$/i, named: /[内內][脏臟]|肥[肠腸]|[牛羊猪豬][杂雜]|[卤滷鹵]煮|offal|tripe|motsu|gopchang/i },
  { zh: "生的", en: "Raw food", said: /^(生食|生冷的?|生[鱼魚]片?|刺身|raw|raw fish|sashimi)$/i, named: /sushi|sashimi|\bpoke\b|poké|omakase|[寿壽]司|鮨|刺身|生[鱼魚]/i, dishes: ["sushi", "omakase", "poke", "oysters"] },
  { zh: "蘑菇", en: "Mushrooms", said: /^(菌菇|菌子|香菇|mushroom)$/i, named: /蘑|菌|mushroom/i },
  { zh: "榴莲", en: "Durian", said: /^榴[槤梿]$/, named: /榴[莲蓮槤梿]|durian/i },
  { zh: "香菜", en: "Cilantro", said: /^(芫[荽茜]|coriander)$/i },
  { zh: "葱蒜", en: "Onion & garlic", said: /^蔥蒜$/ },
  { zh: "葱", en: "Green onion", said: /^(蔥|scallions?|green onions)$/i },
  { zh: "洋葱", en: "Onion", said: /^(洋蔥|onions)$/i },
  { zh: "大蒜", en: "Garlic", said: /^蒜$/ },
  { zh: "姜", en: "Ginger", said: /^薑$/ },
  { zh: "茄子", en: "Eggplant", said: /^(aubergine)$/i },
  { zh: "苦瓜", en: "Bitter melon", said: /^(涼瓜|凉瓜)$/ },
  { zh: "肥肉", en: "Fatty meat", said: /^(肥的|fat)$/i },
];

/** The food someone typed or said, if it's one of these, whichever language they said it in. */
const foodOf = (said: string): Food | undefined => {
  const word = said.trim();
  return FOODS.find((f) => f.zh === word || f.en.toLowerCase() === word.toLowerCase() || f.said.test(word));
};

/** Its name in both languages, when it has one here. */
export function foodName(said: string): Text | undefined {
  const f = foodOf(said);
  return f && { zh: f.zh, en: f.en };
}

/** Is this place built on that food? Someone who doesn't eat beef isn't sent to a beef noodle shop first. */
export function builtOn(p: Pick<Place, "name" | "cuisine" | "dishes">, said: string): boolean {
  const f = foodOf(said);
  if (!f) {
    // Anything else they typed (牛蛙, "tofu"): only the place's name can say so.
    const word = said.trim().toLowerCase();
    return word.length >= (/[\u3400-\u9fff]/.test(word) ? 2 : 4) && p.name.toLowerCase().includes(word);
  }
  const known = p.dishes ?? [];
  return !!f.named?.test(p.name) || (known.length > 0 && known.every((d) => f.dishes?.includes(d))) || !!f.kinds?.includes(p.cuisine);
}
