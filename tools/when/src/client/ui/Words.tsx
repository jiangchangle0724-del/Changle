// The words to paste into the group chat (src/engine/copy.ts writes them): an invitation, a nudge
// for whoever is still to answer, the result. They stand in a speech bubble as they will read in
// the chat; another line, another tone or the other language is one tap. The tone stays as picked
// on this phone, for every gathering.
import { RefreshCw } from "lucide-preact";
import { useState } from "preact/hooks";
import type { Lang, Tone } from "../../engine";
import { t } from "../i18n";
import { useLang } from "./common";

const TONES: readonly Tone[] = ["plain", "easy", "funny"];
const TONE_KEY = "when.tone";
const TONE_WORD = { plain: "tonePlain", easy: "toneEasy", funny: "toneFunny" } as const;

function savedTone(): Tone {
  try {
    const tone = localStorage.getItem(TONE_KEY);
    return TONES.includes(tone as Tone) ? (tone as Tone) : "easy";
  } catch {
    return "easy";
  }
}

/** The words as they are now, and what changes them. `write` gives them for a tone, a language and a variant (0, 1, 2, …; copy.ts wraps around). */
export function useWords(write: (tone: Tone, lang: Lang, pick: number) => string) {
  const page = useLang();
  const [tone, setTone] = useState<Tone>(savedTone);
  const [pick, setPick] = useState(0);
  const [other, setOther] = useState(false);
  const lang: Lang = other ? (page === "zh" ? "en" : "zh") : page;
  return {
    text: write(tone, lang, pick),
    lang,
    tone,
    setTone: (next: Tone) => {
      setTone(next);
      setPick(0);
      try {
        localStorage.setItem(TONE_KEY, next);
      } catch {
        // a phone that keeps nothing still gets the tone for now
      }
    },
    another: () => setPick(pick + 1),
    swap: () => setOther(!other),
  };
}

export function WordsBubble({ words }: { words: ReturnType<typeof useWords> }) {
  useLang();
  return (
    <div class="words">
      <p class="words-text" lang={words.lang === "zh" ? "zh-CN" : "en"} aria-live="polite">
        {words.text}
      </p>
      <div class="words-tools">
        <div class="chips" role="group" aria-label={t("toneLabel")}>
          {TONES.map((x) => (
            <button key={x} type="button" class="chip" aria-pressed={words.tone === x} onClick={() => words.setTone(x)}>
              {t(TONE_WORD[x])}
            </button>
          ))}
        </div>
        <button type="button" class="chip chip-plain" onClick={words.another}>
          <RefreshCw size={16} strokeWidth={2.4} aria-hidden="true" focusable="false" />
          {t("wordsAnother")}
        </button>
        <button type="button" class="chip chip-plain" onClick={words.swap}>
          {t(words.lang === "zh" ? "wordsInEn" : "wordsInZh")}
        </button>
      </div>
    </div>
  );
}
