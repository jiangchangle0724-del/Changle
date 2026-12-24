import { IDIOMS, SOUNDS } from "../../data/saynext/idioms";

/** What the list of idioms is for (data/saynext/idioms.ts, 95 KB, so only a game that needs it loads this file). */
const all: string[] = IDIOMS.match(/.{4}/gu) ?? [];
const known = new Set(all);
const sounds = new Map<string, string>();
for (const [, syllable, chars] of SOUNDS.matchAll(/([a-z]+)([^a-z]+)/g)) for (const c of chars) sounds.set(c, syllable);

export const isIdiom = (w: string) => known.has(w);
/** Does `b` go on from `a`: its last character, or (同音) one that sounds like it, whatever the tone? */
export function follows(a: string, b: string, sound: boolean) {
  const [x, y] = [a[a.length - 1], b[0]];
  return x === y || (sound && !!sounds.get(x) && sounds.get(x) === sounds.get(y));
}
/** One way it could have gone: common ones first, nothing twice, and not into a corner while there's another way. */
export function chainFrom(start: string, sound: boolean, most = 8): string[] {
  const out: string[] = [];
  const used = new Set([start]);
  let at = start;
  while (out.length < most) {
    const ways = (by: boolean) => all.filter((w) => !used.has(w) && follows(at, w, by)).slice(0, 12);
    const same = ways(false);
    const near = same.length || !sound ? same : ways(true);
    if (!near.length) break;
    const on = near.find((w) => all.some((x) => !used.has(x) && x !== w && follows(w, x, sound))) ?? near[0];
    out.push(on);
    used.add(on);
    at = on;
  }
  return out;
}
