import { WithToys } from "../../party/dj/toys";
import type { Style } from "../../shared/loud";
import "./words.css";

/** these take a line letter by letter; the others as a whole */
const LETTERS: Style[] = ["wave", "spin"];
const letters = (text: string) => (typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((s) => s.segment) : [...text]);

/** A line in its style (shared/loud.ts, STYLES), its emoji as the site's own toys. The same on a screen and on the button that picks it. */
export function Words({ text, style }: { text: string; style: Style }) {
  return (
    <span className={`words is-${style}`}>
      {LETTERS.includes(style) ? (
        <>
          <span className="ui-visually-hidden">{text}</span>
          {letters(text).map((c, i) => (
            <b key={i} aria-hidden="true" style={{ ["--i" as string]: i }}>
              {c === " " ? "\u00a0" : <WithToys text={c} />}
            </b>
          ))}
        </>
      ) : (
        <WithToys text={text} />
      )}
    </span>
  );
}
