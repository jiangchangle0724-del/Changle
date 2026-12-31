/**
 * The merchants the app knows (`dictionary.ts`) and what they are called in Chinese (`dictionary-zh.ts`), for all that
 * files a line or names one. The app downloads them beside the opening of a vault, as a file of their own: its first
 * screen has no use for them and does not wait for their 17 KB. Its build puts `src/web/shopsload.ts` in this one's
 * place for that (scripts/pack.mjs).
 */
export { DICTIONARY } from "./dictionary";
export { ZH_NAMES } from "./dictionary-zh";

/** Has them here. False: they did not come (no connection), and can be asked for again. No vault is shown before (App.tsx). */
export const shopsHere = (): Promise<boolean> => Promise.resolve(true);
