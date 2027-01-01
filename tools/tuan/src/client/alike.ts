// What's typed in a search, looked for however it's written (T127; the rules are src/engine/alike.ts): 餃子 finds 饺子, 陈
// finds 陳小姐. The table of characters is a script of its own, fetched the first time somebody types Chinese in a search on
// this phone; until it's here, and if it doesn't come, a text is compared as it's written.
import { useEffect, useState } from "preact/hooks";
import { asCompared } from "../engine/text";
import { fetched } from "./again";
import { said } from "./i18n";

let table: typeof import("../engine/alike") | null = null;
let coming: Promise<void> | null = null;

/** A text as searches compare it: width and case set aside, and in simplified characters once the table is here. */
export const plainOf = (text: string): string => (table ? table.plainOf(text) : asCompared(text));

/** The same, each character where it was: to mark what was found. */
export const inPlace = (text: string): string => (table ? table.simplified(text.toLowerCase()) : text.toLowerCase());

/** What else the thing is called (`word` as plainOf gives it). */
export const otherNames = (word: string): string[] => table?.otherNames(word) ?? [];

/** For a page with a search: fetches the table once what's typed has Chinese in it. True when it's here, for what's found to be worked out again. */
export function useAlike(typed: string): boolean {
  const [here, setHere] = useState(table !== null);
  const wanted = !here && /\p{Script=Han}/u.test(typed);
  useEffect(() => {
    if (!wanted) return;
    let current = true;
    coming ??= fetched(() => import("../engine/alike"), true).then((it) => void (table = it), () => void (coming = null));
    void coming.then(() => current && table && setHere(true));
    return () => {
      current = false;
    };
  }, [wanted]);
  return here;
}

/** What's typed finds a name as its merchant wrote it, and as it's read here. */
export const both = (text: string): string[] => [text, said(text)];
/** As the server does, show full matches first, then Chinese names that omit 子 or 儿, and the same thing by another name, however either is written (T127); then the names that have it in pieces (猪肉水饺: 猪肉白菜水饺, T230). */
export function matchingQuery<T>(rows: T[], query: string, fields: (row: T) => string[]): T[] {
  if (!query) return rows;
  const wanted = plainOf(query);
  const near = otherNames(wanted);
  if (/^\p{Script=Han}+[子儿]$/u.test(wanted)) near.push(wanted.slice(0, -1));
  const apart = table?.apart(wanted) ?? [];
  const exact: T[] = [], others: T[] = [], pieces: T[] = [];
  for (const row of rows) {
    const words = fields(row).map(plainOf);
    if (words.some(word => word.includes(wanted))) exact.push(row);
    else if (near.some(one => words.some(word => word.includes(one)))) others.push(row);
    else if (apart.some((has) => words.some(has))) pieces.push(row);
  }
  return [...exact, ...others, ...pieces];
}

/**
 * While the answer to what's typed is on its way (T223): of what was found a letter ago and what's here already, what's
 * called so. So a list isn't emptied at each letter and filled again.
 */
export function calledSo<G extends { id: string }>(query: string, fields: (good: G) => string[], ...pools: (readonly G[] | null | undefined)[]): G[] {
  const once = new Map<string, G>();
  for (const good of pools.flatMap((pool) => pool ?? [])) if (!once.has(good.id)) once.set(good.id, good);
  return matchingQuery([...once.values()], query, fields);
}
