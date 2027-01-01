// The words over the demo's screens (ui/Demo.tsx). They come with it, and not with the first download (first-words.ts) nor
// with all the later screens' (i18n.ts), so that the demo shows its home as soon as the app does.
import { format, t as first, type Key as First } from "./first-words";

const DEMO = {
  demoTag: { zh: "演示", en: "Demo" },
  demoNotice: { zh: "账都是编的，关掉这一页就没了。", en: "Invented money. Close the page and it is gone." },
  demoAbout: { zh: "了解心里有数", en: "About MoneyLens" },
} as const;

export type Key = First | keyof typeof DEMO;

export const t = (key: Key, values?: Record<string, string | number>): string => (key in DEMO ? format(DEMO[key as keyof typeof DEMO], values) : first(key as First, values));
