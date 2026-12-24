import type { T } from "../../i18n";
import { useStore } from "../../store";
import { Word } from "./Word";

export type Choice = T & { d: 1 | 2 | 3 };

/** 简单 · 中等 · 困难, for the three difficulties. */
export const DIFF_NAMES: Record<1 | 2 | 3, T> = {
  1: { zh: "简单", en: "Easy" },
  2: { zh: "中等", en: "Medium" },
  3: { zh: "困难", en: "Hard" },
};

/**
 * The drawer's three words to choose from (你画我猜, one phone and online): one easy, one medium and
 * one hard, each with what it's worth (where there are points). Only ever on the drawer's own screen.
 */
export function WordCards({ choices, chosen = null, onChoose, worth }: { choices: Choice[]; chosen?: number | null; onChoose: (k: number) => void; worth?: (d: 1 | 2 | 3) => string }) {
  const { tr, lang } = useStore();
  return (
    <div className="draw-choices">
      {choices.map((c, k) => (
        <button key={`${k}-${c.zh}`} type="button" className={`draw-choice is-d${c.d} ${chosen === k ? "is-on" : ""}`} aria-pressed={chosen === null ? undefined : chosen === k} onClick={() => onChoose(k)}>
          <Word text={tr(c)} most={11} className={`draw-choice-word ${lang === "zh" ? "zh-display" : "en-display"}`} />
          <span className="draw-choice-other">{lang === "zh" ? c.en : c.zh}</span>
          <span className="draw-choice-tag">
            {tr(DIFF_NAMES[c.d])}
            {worth && ` · ${worth(c.d)}`}
          </span>
        </button>
      ))}
    </div>
  );
}
