// What's on the home page's table: eight dishes for the time of day (pancakes and dim sum in the
// morning, skewers and hot pot at night), in a different order every day, and the others waiting
// their turn: a table thrown hard brings new ones round.
import { MENU, mealOf, type CuisineId } from "../engine";

const FOR: Record<ReturnType<typeof mealOf>, CuisineId[]> = {
  breakfast: ["brunch", "cantonese", "hk_cafe", "cafe", "vietnamese", "shanghai", "noodles", "western"],
  lunch: ["ramen", "japanese", "vietnamese", "korean", "italian", "cantonese", "western", "thai", "noodles", "mexican"],
  afternoon: ["hk_cafe", "cafe", "italian", "japanese", "western", "cantonese", "ramen", "mexican"],
  dinner: ["hotpot", "japanese", "kbbq", "italian", "sichuan", "ramen", "steak", "cantonese", "thai", "seafood", "indian", "western"],
  late: ["chinese_bbq", "hotpot", "ramen", "izakaya", "kbbq", "western", "noodles", "hk_cafe"],
};

/** Everything, shuffled the same way all day long: the eight for this meal first, then the rest. */
export function laid(now: number): CuisineId[] {
  const d = new Date(now);
  let seed = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate();
  const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  next();
  const shuffle = (list: CuisineId[]) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const first = shuffle(FOR[mealOf(now)]);
  return [...first, ...shuffle(MENU.filter((c) => !first.includes(c)))];
}
