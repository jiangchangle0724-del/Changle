/** 国王游戏 · fifteen people, fifteen colours nobody mixes up: the site's own, far apart ones first. */
export const PEOPLE = ["#ff5fa2", "#31b9ff", "#4be38f", "#ffb82e", "#b072ff", "#ff6b5e", "#2ed3d9", "#f5df3b", "#8c86ff", "#b6e83a", "#ff9cc5", "#ff8c42", "#5b9bff", "#e765f0", "#22d3a6"];

/** What someone at court can have on their head (the 3D is in stage/people.ts, the pictures of it in art/hats.webp, in this order). */
export const WEARS = ["bow", "cat", "bunny", "sprout", "beanie", "phones", "party", "flower", "bolt", "bun", "antenna", "leaf", "egg", "horns", "cherry", "chef", "steamer", "shades", "halo", "santa", "ram"] as const;
export type Wear = (typeof WEARS)[number];

/** Everyone in what they chose for the table (shared/looks.ts); whoever chose nothing gets something nobody else has on. */
export function dress(people: readonly { id: string; h?: string }[]): Record<string, Wear> {
  const chose = (h?: string) => (WEARS as readonly string[]).includes(h ?? "");
  const taken = new Set(people.filter((p) => chose(p.h)).map((p) => p.h));
  const free = WEARS.filter((w) => !taken.has(w));
  return Object.fromEntries(people.map((p, i) => [p.id, chose(p.h) ? (p.h as Wear) : (free.shift() ?? WEARS[i % WEARS.length])]));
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
