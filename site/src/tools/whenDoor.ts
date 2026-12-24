/**
 * The way into 约时间 · When Works, which lives at changle.ca/when with its own code (tools/when). Same
 * site, so it shares this phone's storage: the language, and the name if 约时间 has none yet, go along.
 */
import { savedName } from "../online/config";

export const WHEN = "/when";

export function handOff(lang: "zh" | "en") {
  try {
    localStorage.setItem("when.lang", lang);
    const name = savedName();
    if (name && !localStorage.getItem("when.name")) localStorage.setItem("when.name", name.slice(0, 16));
  } catch {
    // private mode: 约时间 asks again
  }
}
