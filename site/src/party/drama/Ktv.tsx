import { useMemo } from "react";
import { bitsMs, bitsOf, type Bit } from "./cues";
import { byWord } from "./Words";

/**
 * A line of karaoke: the words light up at the pace they're read. `fill`: all of it is there to read
 * ahead (the phone of whoever says it), and the colour runs through it; `reveal`: each word appears as
 * it's said (the others' phones, the big screen's subtitle), so nobody gets the joke early.
 * `since`: ms since it began on the table's clock, so a screen that comes late is in step; `wait`: ms
 * to hold first (a second line after the first). Keyed by its cue: a new line starts it over.
 */
export function Ktv({ text, zh, mode, since, wait = 0 }: { text: string; zh: boolean; mode: "fill" | "reveal"; since: number; wait?: number }) {
  const words = useMemo(() => {
    const bits = bitsOf(text, zh);
    return zh ? byWord(bits) : [{ bits, whole: false }];
  }, [text, zh]);
  let t = wait - since;
  let n = 0;
  const lit = (b: Bit) => {
    const at = t;
    t += b.ms;
    return (
      <i key={n++} className={b.dir ? "is-dir" : undefined} style={{ animationDelay: `${Math.round(at)}ms` }}>
        {b.s}
      </i>
    );
  };
  return (
    <span className={`dm-ktv is-${mode}`} lang={zh ? "zh-CN" : "en"}>
      {/* one plain copy for a screen reader; the pieces are for the eye */}
      <span className="dm-sr">{text}</span>
      <span aria-hidden="true">
        {words.map((w, i) =>
          w.whole ? (
            <span key={`w${i}`} className="dm-word">
              {w.bits.map(lit)}
            </span>
          ) : (
            w.bits.map(lit)
          ),
        )}
      </span>
    </span>
  );
}

/** How long a line takes at that pace. */
export const ktvMs = (text: string, zh: boolean) => bitsMs(bitsOf(text, zh));
