import { hush, speak, unlockSpeech } from "../../drama/narrator";

/*
 * The host reads the prompt and the answers out loud, so nobody has to and everybody hears them at the
 * same moment: the browser's own voice, on one device in the room (the TV, or the host's phone).
 */
export { canSpeak } from "../../drama/narrator";
export { hush, unlockSpeech };

/** What the pictures are for: a voice reads a smiley as "smiling face with open mouth". */
const spoken = (text: string) => text.replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, " ").trim();

/** Say it after whatever is being said. Chinese in an answer is read by a Chinese voice whatever the screen's language. */
export function say(text: string, lang: "zh" | "en") {
  const line = spoken(text);
  if (line) speak(line, /[\u4e00-\u9fff]/.test(line) ? "zh" : /[a-z]{3}/i.test(line) ? "en" : lang, true);
}
