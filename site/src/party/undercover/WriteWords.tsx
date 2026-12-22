import { useRef, useState, type CSSProperties } from "react";
import { fitWord } from "../../data/undercover";
import { isPair } from "../../shared/engine/games/undercover";
import { wordEms } from "./SecretCard";
import "../../games/Undercover.css";

export type OwnPair = { civ: string; uc: string };
export const NO_PAIR: OwnPair = { civ: "", uc: "" };

/** What a pair looks like, for whoever is staring at two empty cards. */
const LIKE = {
  zh: [
    ["前任", "现任"],
    ["老板", "班主任"],
    ["我妈", "丈母娘"],
    ["周一", "周日"],
    ["减肥", "养生"],
  ],
  en: [
    ["My ex", "My crush"],
    ["My boss", "My teacher"],
    ["Monday", "Sunday"],
    ["A diet", "A detox"],
  ],
} as const;

/** 自己出题: the two word cards with nothing on them yet. What is typed is what goes on the card, as big as it will be. */
export function WriteWords({ value, onChange, onDone, lang }: { value: OwnPair; onChange: (p: OwnPair) => void; /** enter on the second card */ onDone: () => void; lang: "zh" | "en" }) {
  const zh = lang === "zh";
  const second = useRef<HTMLTextAreaElement>(null);
  // letters on their way to being a character (拼音) aren't cut: only what they become
  const composing = useRef(false);
  const [like] = useState(() => LIKE[lang][Math.floor(Math.random() * LIKE[lang].length)]);
  const card = (side: "civ" | "uc") => {
    const text = value[side];
    const hint = like[side === "civ" ? 0 : 1];
    const put = (x: string) => onChange({ ...value, [side]: composing.current ? x : fitWord(x.replace(/\s+/g, " ").trimStart()) });
    return (
      <label className={`uc-paper uc-write is-${side}`} style={{ "--ems": Math.max(3, wordEms(text || hint)).toFixed(2) } as CSSProperties}>
        <small>{side === "civ" ? (zh ? "平民的词" : "Civilians") : zh ? "卧底的词" : "Undercover"}</small>
        {/* the box is as tall as what's in it: a long word goes on two lines, as it will on the card */}
        <span className="uc-write-in" data-text={text || hint}>
          <textarea
            ref={side === "uc" ? second : undefined}
            rows={1}
            value={text}
            aria-label={side === "civ" ? (zh ? "平民的词" : "The civilians' word") : zh ? "卧底的词" : "The undercover's word"}
            onChange={(e) => put(e.target.value)}
            onCompositionStart={() => (composing.current = true)}
            onCompositionEnd={(e) => {
              composing.current = false;
              put(e.currentTarget.value);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              if (side === "civ") second.current?.focus();
              else onDone();
            }}
            placeholder={hint}
            enterKeyHint={side === "civ" ? "next" : "done"}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </span>
      </label>
    );
  };
  const same = !!value.civ.trim() && !!value.uc.trim() && !isPair(value);
  return (
    <>
      <div className="uc-pair">
        {card("civ")}
        {card("uc")}
      </div>
      {same && (
        <p className="uc-warn" role="alert">
          {zh ? "两个词不能一样" : "They can't be the same word"}
        </p>
      )}
    </>
  );
}
