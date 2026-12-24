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
 * Lines still in the old voice (Kokoro's): Steve's MiniMax balance ran out on 2026-12-22 before the English of these
 * famous scenes was recorded. As far as drama_voices.ts goes they have no recording: once the balance is topped up,
 * record them, and empty the English. The Chinese one stays: 「今晚头条，新鲜出炉！」 is a woman's voice of Kokoro's on purpose
 * (kokoro-onnx, voices-v1.1-zh, zf_042 at 1.2, made as scripts/freeze_voice.py makes its lines), since the MiniMax
 * newsboy's 「号外！」 was garbled and nobody could make out the one before it (Steve, Dec 24).
 */
export const OLD_VOICE: Record<Tongue, readonly string[]> = {
  zh: ["show--extra"],
  en: [
    "classic-en-back-to-the-future-gigawatts",
    "classic-en-bridget-jones-fight",
    "classic-en-crazy-stupid-love-photoshopped",
    "classic-en-empire-your-father",
    "classic-en-et-phone-home",
    "classic-en-fatal-attraction-ignored",
    "classic-en-few-good-men-truth",
    "classic-en-forrest-gump-run",
    "classic-en-friends-on-a-break",
    "classic-en-friends-pivot",
    "classic-en-graduate-mrs-robinson",
    "classic-en-harry-potter-wizard",
    "classic-en-home-alone-disappear",
    "classic-en-jerry-maguire-money",
    "classic-en-lion-king-pride-rock",
    "classic-en-love-actually-cards",
    "classic-en-mamma-mia-three-dads",
    "classic-en-mean-girls-pink",
    "classic-en-notebook-rain",
    "classic-en-pretty-woman-big-mistake",
    "classic-en-princess-bride-inigo",
    "classic-en-schitts-creek-cheese",
    "classic-en-sex-and-the-city-jilted",
    "classic-en-the-proposal-ask-nicely",
    "classic-en-titanic-flying",
    "classic-zh-drawing-sword-cannon",
    "classic-zh-empresses-plum-garden",
    "classic-zh-first-half-divorce",
    "classic-zh-flirting-scholar-couplets",
    "classic-zh-gala-white-cloud-black-earth",
    "classic-zh-goodbye-mr-loser-wedding",
    "classic-zh-home-temptation-wardrobe",
    "classic-zh-journey-west-queen",
    "classic-zh-let-the-bullets-fly",
    "classic-zh-love-not-blind-mall",
    "classic-zh-lurk-fake-couple",
    "classic-zh-mood-for-love-rehearsal",
    "classic-zh-nothing-but-thirty-showdown",
    "classic-zh-romance-in-the-rain-quarrel",
    "classic-zh-romance-rain-open-the-door",
    "classic-zh-wandering-earth-safety-first",
    "classic-zh-white-snake-umbrella",
    "classic-zh-zhenhuan-blood-test",
  ],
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
