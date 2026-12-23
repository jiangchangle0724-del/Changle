/** What the time of year puts first: a Christmas dinner on the first page in December, and its name in one tap. The days are in words.ts (SEASONS). */
import type { Lang } from "../i18n";
import { localDay } from "./format";
import { FIRST_WORLDS, NAME_IDEAS, SEASONS } from "./words";

const seasonOf = (day: string) => SEASONS.find((s) => s.from <= day.slice(5) && day.slice(5) <= s.to);

/** The ledgers the first page shows one after another, the season's own before the rest. */
export function firstWorlds(day = localDay(Date.now())): typeof FIRST_WORLDS {
  const s = seasonOf(day);
  return s ? [[s.world, s.ledger], ...FIRST_WORLDS] : FIRST_WORLDS;
}

/** The names a ledger can have in one tap, the season's own before the rest. */
export function nameIdeas(lang: Lang, day = localDay(Date.now())): readonly string[] {
  const s = seasonOf(day);
  return s ? [s.idea[lang], ...NAME_IDEAS[lang]] : NAME_IDEAS[lang];
}
