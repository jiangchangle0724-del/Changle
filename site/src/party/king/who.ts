/** 国王游戏 · fifteen people, fifteen colours nobody mixes up: the site's own, far apart ones first. */
export const PEOPLE = ["#ff5fa2", "#31b9ff", "#4be38f", "#ffb82e", "#b072ff", "#ff6b5e", "#2ed3d9", "#f5df3b", "#8c86ff", "#b6e83a", "#ff9cc5", "#ff8c42", "#5b9bff", "#e765f0", "#22d3a6"];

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
