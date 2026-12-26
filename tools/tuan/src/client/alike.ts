// What's typed in a search, looked for however it's written (T127; the rules are src/engine/alike.ts): 餃子 finds 饺子, 陈
// finds 陳小姐. The table of characters is a script of its own, fetched the first time somebody types Chinese in a search on
// this phone; until it's here, and if it doesn't come, a text is compared as it's written.
import { useEffect, useState } from "preact/hooks";
import { asCompared } from "../engine/text";
import { fetched } from "./again";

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
