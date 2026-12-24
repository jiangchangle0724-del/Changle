// Which of a merchant's pages have their scripts here, as came.ts has a buyer's: the one that's opened comes with its
// script, so it's drawn at once, with the first frame (T107). Each says so by itself as it runs: the build adds the line
// that does (scripts/build.mjs), so no page can be forgotten. Under `npm run dev` none does, and each is asked for.
const here = new Map<string, unknown>();
/** A page's script has run; `name`: its file's (ui/<name>.tsx). */
export const cameMy = (name: string, page: unknown): void => void here.set(name, page);
export const scriptMy = <T>(name: string): T | undefined => here.get(name) as T | undefined;
