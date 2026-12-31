/**
 * The words of 一个人当裁判, a file for each language: src/data/straightfaceSolo/zh.json and en.json. They are the
 * game's own (src/data/straightface.ts) with their short meanings (straightfaceBrief.ts), and nothing somebody alone
 * doesn't need: whoever follows a link is on a phone's data, and all the words in both languages are 175 KB.
 * After a card or a short meaning has changed: npx tsx scripts/serious_words.ts (the tests say so too).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CARDS } from "../src/data/straightface";
import { BRIEF_EN, BRIEF_ZH, NOT_HERE } from "../src/data/straightfaceBrief";
import type { Lang } from "../src/i18n";
import type { SoloCard } from "../src/party/straightface/soloRules";

export const soloWords = (lang: Lang): SoloCard[] => {
  const brief = lang === "zh" ? BRIEF_ZH : BRIEF_EN;
  return CARDS.filter((c) => c.id in brief).map(({ id, pack, level, term, definition, funFact, bluffSeeds, when }) => ({
    id,
    pack,
    level,
    term,
    means: definition[lang],
    fact: funFact[lang],
    honest: brief[id],
    lies: bluffSeeds[lang].filter((_, i) => !NOT_HERE[id]?.includes(i)),
    ...(when ? { when } : {}),
  }));
};

/** (a line a word, so that a change shows as one) */
export const soloFile = (lang: Lang) => `[\n${soloWords(lang)
  .map((c) => JSON.stringify(c))
  .join(",\n")}\n]\n`;

const here = fileURLToPath(import.meta.url);
export const soloPath = (lang: Lang) => join(dirname(here), `../src/data/straightfaceSolo/${lang}.json`);

if (process.argv[1] === here) {
  for (const lang of ["zh", "en"] as const) {
    mkdirSync(dirname(soloPath(lang)), { recursive: true });
    writeFileSync(soloPath(lang), soloFile(lang));
    console.log(`${lang}: ${soloWords(lang).length} words, ${Math.round(soloFile(lang).length / 1024)} KB`);
  }
}
