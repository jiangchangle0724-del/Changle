import type { Lang, T } from "../i18n";

/** Penalties ready to pick, for a table that isn't drinking (the settings; anything else can be typed there). */
export const PENALTIES: T[] = [
  { zh: "深蹲 10 个", en: "10 squats" },
  { zh: "唱一句", en: "Sing a line" },
  { zh: "学一声动物叫", en: "Make an animal noise" },
  { zh: "做个鬼脸让大家拍", en: "Pull a face for a photo" },
];

/** One of them says itself in the language on now; a penalty of the table's own words stays as it was typed. */
export const penaltyIn = (lang: Lang, text: string) => PENALTIES.find((p) => p.zh === text || p.en === text)?.[lang] ?? text;
