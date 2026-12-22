import { useMemo } from "react";
import { bitsMs, bitsOf } from "./cues";

/**
 * A line of karaoke: the words light up at the pace they're read. `fill`: all of it is there to read
 * ahead (the phone of whoever says it), and the colour runs through it; `reveal`: each word appears as
 * it's said (the others' phones, the big screen's subtitle), so nobody gets the joke early.
 * `since`: ms since it began on the table's clock, so a screen that comes late is in step; `wait`: ms
 * to hold first (a second line after the first). Keyed by its cue: a new line starts it over.
 */
export function Ktv({ text, zh, mode, since, wait = 0 }: { text: string; zh: boolean; mode: "fill" | "reveal"; since: number; wait?: number }) {
  const bits = useMemo(() => bitsOf(text, zh), [text, zh]);
  let t = wait - since;
  return (
    <span className={`dm-ktv is-${mode}`} lang={zh ? "zh-CN" : "en"}>
      {/* one plain copy for a screen reader; the pieces are for the eye */}
      <span className="dm-sr">{text}</span>
      <span aria-hidden="true">
        {bits.map((b, i) => {
          const at = t;
          t += b.ms;
          return (
            <i key={i} className={b.dir ? "is-dir" : undefined} style={{ animationDelay: `${Math.round(at)}ms` }}>
              {b.s}
            </i>
          );
        })}
      </span>
    </span>
  );
}

/** How long a line takes at that pace. */
export const ktvMs = (text: string, zh: boolean) => bitsMs(bitsOf(text, zh));
