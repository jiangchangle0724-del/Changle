/**
 * Everything 戏精大赏's narrator says, for whoever records it (scripts/drama_voices.ts) and whoever makes the
 * game's files of it (scripts/drama_voice.py): the narrator's own lines, every scene from the book (its
 * opening and its twist), and every famous scene (its opening and its steps).
 */
import { fileURLToPath } from "node:url";
import { SCENES } from "../src/data/drama";
import { CLASSICS } from "../src/data/dramaClassics";
import { GALA, NG, openingOf, SHOW, stamp } from "../src/data/dramaVoiceWords";
import type { T } from "../src/i18n";

export type Tongue = "zh" | "en";
/** One of the game's sound files: its name, and what is said in it, in order. */
export type VoiceFile = { file: string; part: "show" | "gala" | "ng" | "scenes"; lines: VoiceLine[] };
/** `title`: the words start with it, and it's announced (a breath after it). */
export type VoiceLine = { key: string; words: T; title?: T };

export const BOOK: VoiceFile[] = [
  { file: "show", part: "show", lines: Object.entries(SHOW).map(([key, words]) => ({ key, words })) },
  { file: "gala", part: "gala", lines: Object.entries(GALA).map(([key, words]) => ({ key, words })) },
  // 不 NG 挑战's director is somebody else, and free: Kokoro's (kokoro-onnx) zm_065 of voices-v1.1-zh at about 1.15, and
  // am_eric of voices-v1.0 in English, made as scripts/freeze_voice.py makes its lines. (三，二，一，开拍 is one breath cut in
  // four: on its own, a word that short comes with a tail.)
  { file: "ng", part: "ng", lines: Object.entries(NG).map(([key, words]) => ({ key, words })) },
  ...SCENES.map((s): VoiceFile => ({ file: s.id, part: "scenes", lines: [{ key: "open", words: openingOf(s), title: s.title }, { key: "twist", words: s.twist }] })),
  ...CLASSICS.map((c): VoiceFile => ({ file: `classic-${c.id}`, part: "scenes", lines: [{ key: "open", words: openingOf(c), title: c.title }, ...c.beats.map((words, i) => ({ key: `step${i + 1}`, words }))] })),
];

/**
 * Lines that aren't MiniMax's (Kokoro's: an open model, free). As far as drama_voices.ts goes they have no recording, so
 * leave them out of what it's asked for. 「今晚头条，新鲜出炉！」 is a woman's voice of Kokoro's on purpose (kokoro-onnx,
 * voices-v1.1-zh, zf_042 at 1.2, made as scripts/freeze_voice.py makes its lines), since the MiniMax newsboy's 「号外！」 was
 * garbled and nobody could make out the one before it (Steve, Dec 24). (The English of 43 famous scenes was here too, from
 * the day his balance ran out until he topped it up, 2026-12-22 to 24.)
 */
export const OLD_VOICE: Record<Tongue, readonly string[]> = {
  zh: ["show--extra"],
  en: [],
};

/** A recording's own name, before it's put in a file: its file, its line. */
export const clipOf = (file: string, key: string) => `${file}--${key}`;

const tidy = (x: string) => x.replace(/\s*，+(?=[，。！？；：])/g, "").replace(/，{2,}/g, "，").trim();
/** What the voice is given to read: no marks a person wouldn't say, a breath after a title. */
export function spoken(l: VoiceLine, lang: Tongue): string {
  const say = (x: string) =>
    lang === "zh"
      ? tidy(x.replace(/《([^》]*)》/g, "$1").replace(/[「」“”]/g, "").replace(/（([^）]*)）/g, "，$1，").replace(/——/g, "，").replace(/E\.T\./g, "E T"))
      : x
          .replace(/E\.T\./g, "E T")
          .replace(/[“”‘]/g, "")
          .replace(/’(?=[\s.,!?]|$)(?<!s’)/g, "")
          .replace(/\s*[—–]\s*/g, ", ")
          .replace(/ \(([^)]*)\)/g, ", $1,")
          .replace(/,\s*([,.!?])/g, "$1")
          .trim();
  if (!l.title) return say(l.words[lang]);
  const title = say(l.title[lang]);
  const stop = /[.!?。！？]$/.test(title) ? "" : lang === "zh" ? "。" : ".";
  const rest = l.words[lang].slice(l.words[lang].indexOf(l.title[lang]) + l.title[lang].length).replace(/^》?[。.]\s*/, "");
  return `${title}${stop}<#0.5#>${say(rest)}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const both = (x: T) => ({ zh: stamp(x.zh), en: stamp(x.en) });
  process.stdout.write(JSON.stringify(BOOK.map((f) => ({ ...f, lines: f.lines.map((l) => ({ ...l, clip: clipOf(f.file, l.key), stamp: both(l.words), said: { zh: spoken(l, "zh"), en: spoken(l, "en") } })) }))));
}
