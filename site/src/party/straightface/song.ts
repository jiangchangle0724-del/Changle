/**
 * The type the dictionaries are printed in: 思源宋体 (Noto Serif SC), cut down by scripts/serious_font.py. An
 * iPhone has no 宋体 and set every Chinese headword in its interface's own face; Latin letters keep the phone's
 * serif (dictionary.css: --sf-serif has the order). One file has every character of the cards' words; names and
 * words people set themselves come from the others, a file for every 150 characters.
 */
import "./type/song.css";

/** (the headwords', and the lighter one of the 〔动〕 beside them) */
const fetched = async (text: string) => {
  if (typeof document === "undefined" || !document.fonts?.load) return;
  await Promise.all(['900 40px "Changle Song"', '500 40px "Changle Song Note"'].map((f) => document.fonts.load(f, text))).catch(() => undefined);
};

/** As the game opens: the cards' words. (An English table asks for it when a Chinese dish comes up.) */
export const warmSong = () => {
  if (document.documentElement.lang.startsWith("zh")) void fetched("正");
};

let more: Promise<unknown> | null = null;
/** Once a round is on: what the names at the table need, and the list the browser finds the rest by. */
export async function moreSong(text: string) {
  more ??= import("./type/song-more.css").catch(() => (more = null));
  await more;
  await fetched(text);
}

/** Before something is drawn with it: here, or after a second and a half without it. */
export const songReady = (text: string) => Promise.race([moreSong(text), new Promise((r) => setTimeout(r, 1500))]);
