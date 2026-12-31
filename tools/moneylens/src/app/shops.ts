/**
 * The merchants the app knows (`dictionary.ts`), what they are called in Chinese (`dictionary-zh.ts`) and the words that
 * say what kind of place one is (`placewords.ts`), for all that files a line or names one. The app downloads them beside
 * the opening of a vault, as a file of their own: its first screen has no use for them and does not wait for them. Its build puts `src/web/shopsload.ts` in this one's
 * place for that (scripts/pack.mjs).
 */
export { DICTIONARY } from "./dictionary";
export { ZH_NAMES } from "./dictionary-zh";
export { WORDS } from "./placewords";

/** Has them here. False: they did not come (no connection), and can be asked for again. No vault is shown before (App.tsx). */
export const shopsHere = (): Promise<boolean> => Promise.resolve(true);
