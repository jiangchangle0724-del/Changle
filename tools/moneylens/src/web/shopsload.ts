/**
 * `src/app/shops.ts` as the app has it: the merchants come in a file of their own (`assets/shops-<hash>.txt`, packed by
 * scripts/pack.mjs), fetched once the page knows that a vault is to be opened. Until they are here there is no list at
 * all, not an empty one: a line filed without it would be filed wrong, and nothing would show it.
 */
import type { DictionaryEntry, Hint } from "../core/classify";
import { unpacked } from "../core/packed";

/** Put here by the build: the path of the packed list, under /assets/. */
declare const SHOPS: string;

export let DICTIONARY: readonly DictionaryEntry[];
export let ZH_NAMES: Readonly<Record<string, string>>;
export let WORDS: readonly Hint[];

let coming: Promise<boolean> | undefined;

export const shopsHere = (): Promise<boolean> => (coming ??= bring().catch(() => {
  coming = undefined;
  return false;
}));

async function bring(): Promise<boolean> {
  // (what the demo's page asked for ahead of time is taken only for a request made the same way, and in Safari for this
  // way alone: with any other the list was downloaded twice. The file is this page's own, so the answer reads like any.)
  const answer = await fetch(SHOPS, { mode: "no-cors", credentials: "include" });
  if (!answer.ok) return Promise.reject(new Error(`shops: ${answer.status}`));
  ({ list: DICTIONARY, names: ZH_NAMES, words: WORDS } = unpacked(await answer.text()));
  return true;
}
