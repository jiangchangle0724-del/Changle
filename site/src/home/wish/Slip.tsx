import { Star, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { Lang } from "../../i18n";
import { reduced } from "../../lib/motion";
import { Tick } from "../../lib/tick";
import { long, type Wish } from "../../shared/wish";
import { labels } from "../../ui/labels";
import { Clauses } from "./Clauses";
import { PAPERS } from "./jar/papers";
import { paper, said, W, whose } from "./words";

/** how many times the paper was folded */
const FOLDS = 6;
/** how far a fold is shut, in degrees */
const SHUT = 84;

/** The bigger the wish, the smaller the writing: a short one fills the paper. */
export function writing(text: string, lang: Lang): "xl" | "lg" | "md" | "sm" {
  const n = long(text) * (lang === "zh" || /[\u3400-\u9fff]/.test(text) ? 2 : 1);
  return n <= 14 ? "xl" : n <= 34 ? "lg" : n <= 76 ? "md" : "sm";
}

/** Folded paper opening, or closing: each piece turns about the crease it shares with the last one, and they walk apart as they flatten. */
export function unfold(pieces: HTMLElement[], width: number, ms: number, shut: boolean) {
  const w = width / pieces.length;
  const steps = 12;
  const ease = (k: number) => 1 - (1 - k) ** 2.3;
  return pieces.map((el, i) => {
    const way = i % 2 ? -1 : 1;
    const frames = Array.from({ length: steps + 1 }, (_, s) => {
      const k = shut ? 1 - ease(s / steps) : ease(s / steps);
      const a = (SHUT * (1 - k) * Math.PI) / 180;
      const x = (i - pieces.length / 2) * w * Math.cos(a) + width / 2;
      const z = i % 2 ? -w * Math.sin(a) : 0;
      return { transform: `translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${(way * SHUT * (1 - k)).toFixed(2)}deg)` };
    });
    const shade = el.lastElementChild;
    const dark = i % 2 ? 0.62 : 0.2;
    shade?.animate(shut ? [{ opacity: 0 }, { opacity: dark }] : [{ opacity: dark }, { opacity: 0 }], { duration: ms, easing: "ease-out", fill: "both" });
    return el.animate(frames, { duration: ms, easing: "linear", fill: "both" });
  });
}

/**
 * The strip of paper a star was folded from, opened under it: the wish, whose it is, and 我也想要 on its
 * edge. It unfolds crease by crease, and folds away again when its star leaves.
 */
export function Slip({ wish, open, lang, onMore, onWant, onClose }: { wish: Wish | null; open: boolean; lang: Lang; onMore: () => void; onWant: (w: Wish) => void; onClose: () => void }) {
  // what is on the paper stays on it while it folds away
  const [shown, setShown] = useState<Wish | null>(null);
  const [way, setWay] = useState<"opening" | "flat" | "closing">("opening");
  const last = useRef<number | null>(null);
  const flat = useRef<HTMLDivElement>(null);
  const folds = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);

  // (a vote changes the wish on the paper, not the paper)
  const live = open && wish ? wish : shown;
  useEffect(() => {
    if (open && wish) {
      setShown(wish);
      if (last.current !== wish.id) {
        last.current = wish.id;
        setWay(reduced() ? "flat" : "opening");
      }
    } else if (last.current !== null) {
      last.current = null;
      if (reduced()) setShown(null);
      else setWay("closing");
    }
  }, [open, wish]);

  useLayoutEffect(() => {
    if (way === "flat" || !folds.current || !flat.current || !root.current) return;
    const shut = way === "closing";
    const ms = shut ? 200 : 520;
    const pieces = Array.from(folds.current.children) as HTMLElement[];
    const runs = unfold(pieces, flat.current.offsetWidth, ms, shut);
    // out of the star, and back into it
    const star = { transform: "translateY(-34%) scale(0.88)", opacity: 0.4 };
    runs.push(root.current.animate(shut ? [{ transform: "none", opacity: 1 }, star] : [star, { transform: "none", opacity: 1, offset: 0.7 }, { transform: "none", opacity: 1 }], { duration: ms, easing: shut ? "ease-in" : "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" }));
    // (another star may have come out, or this one left, in the moment between the end and here. The last
    // frame stays until the page is drawn anew: let go of here, the pieces would lie in a heap for a frame)
    runs[runs.length - 1].onfinish = () => {
      if (!shut) setWay((w) => (w === "opening" ? "flat" : w));
      else if (last.current === null) setShown(null);
    };
    // (the sheet itself is back under its pieces just before they go: Safari may take a frame to draw what was hidden)
    const sheet = flat.current;
    sheet.style.visibility = "hidden";
    const back = shut ? 0 : window.setTimeout(() => (sheet.style.visibility = "visible"), ms * 0.8);
    return () => {
      window.clearTimeout(back);
      runs.forEach((r) => r.cancel());
    };
  }, [way, shown?.id]);

  if (!live || !shown) return null;
  const w = live;
  const text = said(w, lang);
  const face = (
    <>
      <span className="slip-text" data-size={writing(text, lang)} data-copy-off>
        <Clauses>{text}</Clauses>
      </span>
      <span className="slip-by">
        {w.status === "new" ? <i>{whose(w, lang)}</i> : <b>{W[w.status === "done" ? "done" : "planned"][lang]}</b>}
      </span>
    </>
  );
  const moving = way !== "flat";
  return (
    <div className="slip" ref={root} data-way={way} style={{ ["--paper" as string]: PAPERS[paper(w)] } as CSSProperties}>
      <div className="slip-flat" ref={flat} style={moving ? { visibility: "hidden" } : undefined}>
        <button type="button" className="slip-face" onClick={onMore} aria-describedby="slip-more">
          {face}
        </button>
        <span id="slip-more" hidden>
          {W.more[lang]}
        </span>
      </div>
      {moving && (
        <div className="slip-folds" ref={folds} aria-hidden="true">
          {Array.from({ length: FOLDS }, (_, i) => (
            <span className="slip-fold" key={i} style={{ width: `${100 / FOLDS}%` }}>
              <span className="slip-face" style={{ width: `${FOLDS * 100}%`, left: `${-i * 100}%` }}>
                {face}
              </span>
              <i />
            </span>
          ))}
        </div>
      )}
      {!moving && (
        <>
          <button type="button" className="slip-close" onClick={onClose} aria-label={labels.close[lang]}>
            <X aria-hidden="true" />
          </button>
          <WantButton wish={w} lang={lang} onWant={onWant} />
        </>
      )}
    </div>
  );
}

/** 我也想要, with how many already do: lights up on a tap, goes out on another. */
export function WantButton({ wish: w, lang, onWant, small }: { wish: Wish; lang: Lang; onWant: (w: Wish) => void; small?: boolean }) {
  return (
    <button
      type="button"
      className={small ? "want is-small" : "want"}
      aria-pressed={w.voted}
      onClick={() => onWant(w)}
      style={small ? ({ ["--paper" as string]: PAPERS[paper(w)] } as CSSProperties) : undefined}
    >
      <Star aria-hidden="true" key={String(w.voted)} />
      {small ? (
        <span className="ui-visually-hidden">
          {W.want[lang]}: {said(w, lang)}
        </span>
      ) : (
        <span>{(w.voted ? W.wanted : W.want)[lang]}</span>
      )}
      {(w.votes > 0 || small) && <b key={w.votes}>{w.votes || W.first[lang]}</b>}
      <Tick />
    </button>
  );
}
