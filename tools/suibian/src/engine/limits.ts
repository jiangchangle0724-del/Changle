// Diet limits: allergies, halal, vegetarian, budget. Only the budget rules a place out. The rest
// move a place down the list and say what can still be ordered there (the owner's call, 2026-11-11:
// show everything in range and budget, ranked). The table's limits are the union of everyone's,
// and nobody's name is attached.
import { cuisinesOf } from "./cuisines";
import { builtOn } from "./foods";
import type { AllergenId, AllergyLevel, Budget, CuisineId, CustomItem, Limits, Place, Text } from "./types";

export const ALLERGENS: Record<AllergenId, Text> = {
  peanut: { zh: "花生", en: "Peanut" },
  treenut: { zh: "坚果", en: "Tree nuts" },
  shellfish: { zh: "虾蟹贝类", en: "Shellfish" },
  fish: { zh: "鱼", en: "Fish" },
  sesame: { zh: "芝麻", en: "Sesame" },
  soy: { zh: "大豆", en: "Soy" },
  chili: { zh: "辣椒", en: "Chili" },
  egg: { zh: "鸡蛋", en: "Egg" },
  dairy: { zh: "奶制品", en: "Dairy" },
  gluten: { zh: "麸质（小麦）", en: "Gluten (wheat)" },
};

/**
 * The cuisines where each allergen is in most dishes, in shared sauces, broths and fryers, or is
 * the whole menu (eggs at brunch, wheat noodles at ramen). A place of one of them moves down the
 * list for someone who doesn't eat it, to the very bottom for a severe allergy, with a note on what
 * can still be ordered (tips.ts). Nobody publishes allergens per menu, so this is a cautious guess,
 * and every result still says "tell your server".
 *
 * Reviewed with the owner on 2026-11-05 (the review page 「随便 · 严重过敏规则（请帮忙看）」):
 * its suggested additions are in, each with its reason as a comment. Still open there, for friends
 * who live with these allergies: oyster sauce (other Chinese, HK café, Taiwanese for shellfish),
 * other Chinese for peanut, and mustard as an allergen of its own.
 */
export const COMMON_IN: Partial<Record<AllergenId, CuisineId[]>> = {
  // + hot pot (crushed peanuts at the sauce bar), HK café (peanut-butter toast, satay), Taiwanese (peanut powder)
  // 2026-11-11, the finer menu: Filipino with Southeast Asian (kare-kare, peanut sauces).
  peanut: ["thai", "sea", "filipino", "vietnamese", "sichuan", "hotpot", "hk_cafe", "taiwanese"],
  // + vegetarian (cashew cream and cheese), brunch and cafés (almond flour in baking)
  // 2026-11-11: Greek and Mediterranean with Middle Eastern (pistachios, pine nuts, baklava).
  treenut: ["indian", "middle_eastern", "mediterranean", "vegetarian", "brunch", "cafe"],
  // + Korean (kimchi salted with shrimp), hot pot (seafood broths, shacha sauce with dried shrimp)
  // 2026-11-11: izakaya with Japanese, Korean BBQ with Korean, Filipino with Southeast Asian (bagoong).
  shellfish: ["seafood", "cantonese", "japanese", "izakaya", "thai", "vietnamese", "sea", "filipino", "korean", "kbbq", "hotpot"],
  // + ramen (bonito and dried-sardine broths), hot pot (fish balls, shacha sauce with dried fish)
  fish: ["seafood", "japanese", "izakaya", "thai", "vietnamese", "sea", "filipino", "korean", "kbbq", "ramen", "hotpot"],
  // + ramen (sesame seeds and oil, tantanmen), western (sesame burger buns)
  // 2026-11-11: the finer Chinese, Japanese and Korean kinds with their parents; Greek with Middle Eastern (tahini).
  sesame: [
    "korean",
    "kbbq",
    "middle_eastern",
    "mediterranean",
    "japanese",
    "izakaya",
    "sichuan",
    "cantonese",
    "chinese",
    "shanghai",
    "northern",
    "noodles",
    "chinese_bbq",
    "taiwanese",
    "hotpot",
    "hk_cafe",
    "ramen",
    "western",
  ],
  // + vegetarian (tofu, soy milk, mock meat), Southeast Asian (sweet soy sauce)
  soy: ["cantonese", "hk_cafe", "sichuan", "hotpot", "taiwanese", "chinese", "shanghai", "northern", "noodles", "chinese_bbq", "japanese", "izakaya", "ramen", "korean", "kbbq", "vegetarian", "sea", "filipino"],
  // 2026-11-11, not reviewed yet: Korean BBQ (gochujang, kimchi), Chinese BBQ skewers (chili powder).
  chili: ["sichuan", "hotpot", "chinese_bbq", "thai", "korean", "kbbq", "indian", "mexican", "sea"],
  // Brunch menus are mostly eggs; cafés' cakes and pastries too.
  egg: ["brunch", "cafe"],
  // Butter, cheese and cream throughout; ghee and paneer in Indian cooking.
  // 2026-11-11, not reviewed yet: French (butter and cream sauces), cafés (milk drinks, cakes).
  dairy: ["brunch", "cafe", "italian", "french", "indian"],
  // The whole menu is wheat noodles, pasta or pizza. 2026-11-11: noodle and dumpling shops, and
  // northern Chinese (hand-pulled noodles, flatbreads), the same.
  gluten: ["ramen", "noodles", "northern", "italian"],
};

/** Typed items: at most this many per person, each this long. */
export const MAX_CUSTOM = 6;
export const MAX_CUSTOM_LENGTH = 16;

/**
 * Cuisines that often have halal options: near the top for a halal table, with "please check".
 * Northern Chinese: Lanzhou noodle and Xinjiang places are often Hui- or Uyghur-run and halal.
 */
export const HALAL_LIKELY: CuisineId[] = ["middle_eastern", "indian", "sea", "northern"];
/** Cuisines where vegetarians usually find plenty even when Google doesn't say. */
export const VEG_FRIENDLY: CuisineId[] = ["vegetarian", "indian", "middle_eastern", "mediterranean", "italian"];

/** What the diet card offers. */
export const BUDGETS: Budget[] = [0, 20, 35, 60];
/** Any whole number of dollars a person in here is a budget ("人均30以内"). */
export const isBudget = (x: unknown): x is Budget => typeof x === "number" && Number.isInteger(x) && (x === 0 || (x >= 5 && x <= 500));

/** Eats anything, spends anything. */
export const noLimits = (l: Limits): boolean => !Object.keys(l.allergies).length && !l.custom.length && !l.halal && !l.vegetarian && !l.budget;

/** Everyone's limits merged: the strictest of each. */
export function mergeLimits(all: Limits[]): Limits {
  const out: Limits = { allergies: {}, custom: [], halal: false, vegetarian: false, budget: 0 };
  for (const l of all) {
    for (const [a, level] of Object.entries(l.allergies) as [AllergenId, AllergyLevel][]) {
      if (level === "severe" || !out.allergies[a]) out.allergies[a] = level;
    }
    for (const c of l.custom) {
      // "香菜" and "香菜 " or "Pork" and "pork" are the same thing.
      const same = out.custom.find((x) => x.name.toLowerCase() === c.name.toLowerCase());
      if (!same) out.custom.push({ ...c });
      else if (c.level === "severe") same.level = "severe";
    }
    out.halal ||= l.halal;
    out.vegetarian ||= l.vegetarian;
    if (l.budget && (!out.budget || l.budget < out.budget)) out.budget = l.budget;
  }
  return out;
}

export type Warning =
  | { k: "allergy"; allergen: AllergenId; level: AllergyLevel }
  | { k: "custom"; name: string; level: AllergyLevel }
  | { k: "unknownCuisine" }
  | { k: "priceUnknown" };

/** Why a place sits further down the list for this table; each comes with a note (tips.ts). */
export type Concern =
  /** Someone doesn't eat, or is severely allergic to, something common in this cuisine. */
  | { k: "allergy"; allergen: AllergenId; level: AllergyLevel }
  /** Something they typed or said (牛肉), and this place is built on it (foods.ts). */
  | { k: "food"; name: string; level: AllergyLevel }
  /** Someone eats halal and the place doesn't say it is. `likely`: a cuisine that often has halal options. */
  | { k: "halal"; likely: boolean }
  /** Someone is vegetarian. `known`: Google says it has no vegetarian food; otherwise nobody says. */
  | { k: "veg"; known: boolean };

export interface Verdict {
  /** False only over budget: the one limit that rules a place out. */
  ok: boolean;
  why?: "budget";
  warnings: Warning[];
  concerns: Concern[];
}

/**
 * May this table go to this place, and what should the card warn about? A place that is more than
 * one cuisine (a Cantonese seafood restaurant) is checked as each of them, and a grill with sushi on
 * its long menu for that too.
 */
export function check(place: Place, l: Limits): Verdict {
  const warnings: Warning[] = [];
  const concerns: Concern[] = [];
  const kinds = cuisinesOf(place);
  const served = [...kinds, ...(place.menu ?? [])];
  for (const [a, level] of Object.entries(l.allergies) as [AllergenId, AllergyLevel][]) {
    warnings.push({ k: "allergy", allergen: a, level });
    if (served.some((c) => COMMON_IN[a]?.includes(c))) concerns.push({ k: "allergy", allergen: a, level });
  }
  for (const c of l.custom) {
    warnings.push({ k: "custom", name: c.name, level: c.level });
    if (builtOn(place, c.name)) concerns.push({ k: "food", name: c.name, level: c.level });
  }
  if (place.cuisine === "other" && Object.values(l.allergies).includes("severe")) warnings.push({ k: "unknownCuisine" });
  // "maybe": the search for halal places found it, but its name and description don't say.
  if (l.halal && place.halal !== "yes") concerns.push({ k: "halal", likely: place.halal === "maybe" || kinds.some((c) => HALAL_LIKELY.includes(c)) });
  if (l.vegetarian) {
    if (place.veg === false) concerns.push({ k: "veg", known: true });
    else if (place.veg === undefined && !served.some((c) => VEG_FRIENDLY.includes(c))) concerns.push({ k: "veg", known: false });
  }
  if (l.budget) {
    if (place.price === undefined) warnings.push({ k: "priceUnknown" });
    else if (place.price > l.budget) return { ok: false, why: "budget", warnings, concerns };
  }
  return { ok: true, warnings, concerns };
}

/** Someone at the table is severely allergic to what this place is about. */
export const severeIn = (concerns: readonly Concern[]): boolean => concerns.some((c) => (c.k === "allergy" || c.k === "food") && c.level === "severe");

/** Anything that would make a person's limits nonsense (from a phone we don't trust). */
export function cleanLimits(x: unknown): Limits {
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const allergies: Limits["allergies"] = {};
  const a = (o.allergies && typeof o.allergies === "object" ? o.allergies : {}) as Record<string, unknown>;
  for (const id of Object.keys(ALLERGENS) as AllergenId[]) if (a[id] === "avoid" || a[id] === "severe") allergies[id] = a[id] as AllergyLevel;
  const custom: CustomItem[] = [];
  for (const c of Array.isArray(o.custom) ? o.custom : []) {
    const x = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
    const name = typeof x.name === "string" ? x.name.replace(/\s+/g, " ").trim().slice(0, MAX_CUSTOM_LENGTH) : "";
    if (!name || custom.some((y) => y.name.toLowerCase() === name.toLowerCase())) continue;
    custom.push({ name, level: x.level === "severe" ? "severe" : "avoid" });
    if (custom.length >= MAX_CUSTOM) break;
  }
  const budget = isBudget(o.budget) ? o.budget : 0;
  return { allergies, custom, halal: o.halal === true, vegetarian: o.vegetarian === true, budget };
}
