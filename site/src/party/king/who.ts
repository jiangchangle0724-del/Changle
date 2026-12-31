import { UI, type Lang, type T } from "../../i18n";

/** 国王游戏 · twenty people, twenty colours nobody mixes up: the site's own, far apart ones first. */
export const PEOPLE = ["#ff5fa2", "#31b9ff", "#4be38f", "#ffb82e", "#b072ff", "#ff6b5e", "#2ed3d9", "#f5df3b", "#8c86ff", "#b6e83a", "#ff9cc5", "#ff8c42", "#5b9bff", "#e765f0", "#22d3a6", "#f6f2ff", "#c07a3a", "#2fb53c", "#b9c6f6", "#2a9797"];

/** What someone at court can have on their head (the 3D is in stage/people.ts, the pictures of it in art/hats.webp, in this order). */
export const WEARS = ["bow", "cat", "bunny", "sprout", "beanie", "phones", "party", "flower", "bolt", "bun", "antenna", "leaf", "egg", "horns", "cherry", "chef", "steamer", "shades", "halo", "santa", "ram"] as const;
export type Wear = (typeof WEARS)[number];

/** What someone goes by who was seated by a number (马上开始: 1号, 2号…): numbers are for slips here, so it's what's on their head. */
const CALLED: Record<Wear, T> = {
  bow: { zh: "蝴蝶结", en: "Bow" },
  cat: { zh: "小猫", en: "Kitty" },
  bunny: { zh: "兔兔", en: "Bunny" },
  sprout: { zh: "豆苗", en: "Sprout" },
  beanie: { zh: "毛线帽", en: "Beanie" },
  phones: { zh: "耳机", en: "DJ" },
  party: { zh: "寿星", en: "Birthday" },
  flower: { zh: "花花", en: "Daisy" },
  bolt: { zh: "闪电", en: "Bolt" },
  bun: { zh: "丸子头", en: "Topknot" },
  antenna: { zh: "外星人", en: "Alien" },
  leaf: { zh: "叶子", en: "Leaf" },
  egg: { zh: "煎蛋", en: "Eggy" },
  horns: { zh: "小恶魔", en: "Imp" },
  cherry: { zh: "樱桃", en: "Cherry" },
  chef: { zh: "大厨", en: "Chef" },
  steamer: { zh: "小笼包", en: "Bao" },
  shades: { zh: "墨镜", en: "Shades" },
  halo: { zh: "天使", en: "Angel" },
  santa: { zh: "圣诞老人", en: "Santa" },
  ram: { zh: "小羊", en: "Ram" },
};
const BY_NUMBER = new RegExp(`^(${Object.values(UI.seatN).map((x) => x.replace("{n}", "\\d{1,2}")).join("|")})$`);
/** Seated by a number, with no name of their own. */
export const unnamed = (p: { name: string }) => BY_NUMBER.test(p.name.trim());
export function byHat<P extends { id: string; name: string; h?: string }>(people: readonly P[], lang: Lang): P[] {
  const wears = dress(people);
  return people.map((p) => (unnamed(p) ? { ...p, name: CALLED[wears[p.id]][lang] } : p));
}

/** Everyone in what they chose for the table (shared/looks.ts); whoever chose nothing gets something nobody else has on. */
export function dress(people: readonly { id: string; h?: string }[]): Record<string, Wear> {
  const chose = (h?: string) => (WEARS as readonly string[]).includes(h ?? "");
  const taken = new Set(people.filter((p) => chose(p.h)).map((p) => p.h));
  const free = WEARS.filter((w) => !taken.has(w));
  return Object.fromEntries(people.map((p, i) => [p.id, chose(p.h) ? (p.h as Wear) : (free.shift() ?? WEARS[i % WEARS.length])]));
}

/** The letter on everyone's forehead: their name's first, or, where two at the table share that one (小明, 小雨), the character that tells them apart. */
export function letters(people: readonly { id: string; name: string }[]): Record<string, string> {
  const chars = people.map((p) => [...(p.name.trim() || "?")]);
  return Object.fromEntries(
    people.map((p, i) => {
      const [first] = chars[i];
      const same = chars.filter((c, j) => j !== i && c[0].toUpperCase() === first.toUpperCase());
      const own = same.length ? chars[i].slice(1).find((x, k) => /[\u4e00-\u9fff]/.test(x) && same.every((c) => c[k + 1] !== x)) : undefined;
      return [p.id, (own ?? first).toUpperCase()];
    }),
  );
}

/** Each gets the colour they want, unless someone who sat down before them has it: then one that's free. */
export function spread<P extends { id: string }>(people: readonly P[], want: (p: P, i: number) => string): Record<string, string> {
  const out: Record<string, string> = {};
  const taken = new Set<string>();
  people.forEach((p, i) => {
    const c = want(p, i);
    if (taken.has(c)) return;
    taken.add(c);
    out[p.id] = c;
  });
  const free = PEOPLE.filter((c) => !taken.has(c));
  people.forEach((p, i) => {
    out[p.id] ??= free.shift() ?? PEOPLE[i % PEOPLE.length];
  });
  return out;
}
