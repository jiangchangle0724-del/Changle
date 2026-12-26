import { motion } from "motion/react";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { AV_COLORS } from "../../account/Avatar";
import { wordEms } from "./fit";
import { WordText } from "./WordText";
import "../../games/Undercover.css";

/** A phone on its side: the words go in a column on the right, as in every other game (styles/landscape.css). */
export const SIDEWAYS = "(orientation: landscape) and (max-height: 520px) and (pointer: coarse)";

export type Free = { top: number; bottom: number; left: number; right: number };

/**
 * How much of the screen the top bar and the words leave the stage, which lies under all of them:
 * read off the page whenever any of it changes size, so the picture moves over for the words.
 */
export function useFree(words: RefObject<HTMLElement | null>): Free {
  const [free, setFree] = useState<Free>({ top: 72, bottom: 250, left: 0, right: 0 });
  useLayoutEffect(() => {
    const el = words.current;
    if (!el) return;
    const screen = el.closest(".screen") ?? document.body;
    const bar = screen.querySelector("header");
    // the stage itself, not the window: a phone's window isn't always the size it says it is
    const stage = screen.querySelector(".uc-fill");
    const read = () => {
      const r = el.getBoundingClientRect();
      const all = stage?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
      const top = Math.round((bar?.getBoundingClientRect().bottom ?? 60) - all.top);
      const side = window.matchMedia(SIDEWAYS).matches;
      const next: Free = side ? { top, bottom: 6, left: 0, right: Math.max(0, Math.round(all.right - r.left)) } : { top, bottom: Math.max(0, Math.round(all.bottom - r.top)), left: 0, right: 0 };
      setFree((f) => (f.top === next.top && f.bottom === next.bottom && f.right === next.right ? f : next));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    for (const x of [el.parentElement, bar, stage]) if (x) ro.observe(x);
    window.addEventListener("resize", read);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", read);
    };
  }, [words]);
  return free;
}

/** The words over the stage: a small line, a big one, one more, and whatever the moment needs under them. A new `k` comes in as one. */
export function Say({ k, over, head, sub, children, className = "" }: { k: string; over?: ReactNode; head?: ReactNode; sub?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <motion.div key={k} className={`uc-say ${className}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
      {over && <p className="uc-over">{over}</p>}
      {head && <h2 className="uc-head">{head}</h2>}
      {sub && <p className="uc-sub">{sub}</p>}
      {children}
    </motion.div>
  );
}

/** Two of the hints on the speaker's card, for whoever has gone quiet: they say nothing about the word (data/ucTips.ts). */
export function Hints({ tips, lang }: { tips: string[]; lang: "zh" | "en" }) {
  if (!tips.length) return null;
  return (
    <p className="uc-hints">
      <span>{lang === "zh" ? "想不出来？答一个：" : "Stuck? Answer one:"}</span>
      {tips.slice(0, 2).map((x) => (
        <b key={x}>{x}</b>
      ))}
    </p>
  );
}

/** A name on a button: the start of a long one is enough to know whose it is. */
export function brief(name: string | undefined): string {
  if (!name) return "";
  let wide = 0;
  let out = "";
  for (const c of name) {
    wide += /[ᄀ-￿]/.test(c) ? 1 : 0.56;
    if (wide > 6.4) return `${out.trimEnd()}…`;
    out += c;
  }
  return out;
}

/** A name in its owner's colour. */
export const Name = ({ who }: { who: { name: string; color: number } }) => (
  <b className="uc-who" style={{ color: AV_COLORS[who.color] }}>
    {who.name}
  </b>
);

/** 三、二、一，指！ over everything; a tap skips it. */
export function CountIn({ n, lang, onSkip }: { n: number; lang: "zh" | "en"; onSkip?: () => void }) {
  // (a Chinese ！ has half its square empty on the right: so big, the word would hang well to the left)
  const word = n > 0 ? String(n) : lang === "zh" ? "指!" : "Point!";
  return (
    <button type="button" className="uc-count" onClick={onSkip} aria-label={lang === "zh" ? "数到一，一起指" : "Point on zero"}>
      <motion.span key={n} className={lang === "zh" ? "zh-display" : "en-display"} style={{ "--ems": wordEms(word).toFixed(2) } as CSSProperties} initial={{ scale: 1.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 520, damping: 24 }}>
        {word}
      </motion.span>
    </button>
  );
}

/** The two words, face up: what the whole game was about. */
export function WordPairCards({ civ, uc, lang, delay = 0 }: { civ: { zh: string; en: string }; uc: { zh: string; en: string }; lang: "zh" | "en"; delay?: number }) {
  const zh = lang === "zh";
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="uc-pair" ref={ref}>
      {(
        [
          ["civ", zh ? "平民的词" : "Civilians", civ],
          ["uc", zh ? "卧底的词" : "Undercover", uc],
        ] as const
      ).map(([side, title, w], i) => (
        <motion.div key={side} className={`uc-paper is-${side}`} initial={{ rotateX: -92, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22, delay: delay + i * 0.22 }}>
          <small>{title}</small>
          <strong style={{ "--ems": wordEms(zh ? w.zh : w.en).toFixed(2) } as CSSProperties}>
            <WordText>{zh ? w.zh : w.en}</WordText>
          </strong>
          {w.zh !== w.en && <em>{zh ? w.en : w.zh}</em>}
        </motion.div>
      ))}
    </div>
  );
}
