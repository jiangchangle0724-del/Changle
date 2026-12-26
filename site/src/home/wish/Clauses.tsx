import { Fragment } from "react";

const MARKS = "，。：；！？、…";
const SHUT = "」』）”’》";
const clause = new RegExp(`[^${MARKS}]+[${MARKS}${SHUT}]*|[${MARKS}]+`, "g");
/** "海龟汤：只能问「是」，把真相问出来" as its clauses, each with the mark it ends on */
export const clauses = (words: string) => words.match(clause) ?? [words];

/** a short quotation and the marks after it, or a clause's last character and its marks */
const PIECE = new RegExp(`([「『“][^」』”]{1,9}[${SHUT}][${MARKS}${SHUT}]*|.[${MARKS}${SHUT}]+$)`);
/**
 * A clause, and what stays together in it: a short quotation (喊「/ 起！」, an iPhone broke it), and the last character
 * with its marks, for one too long for a line, which has to be cut somewhere. All of it when it's short and quotes.
 */
const whole = (words: string) =>
  (words.length <= 10 && /[「『“]/.test(words) ? ["", words] : words.split(PIECE)).map((w, i) =>
    i % 2 ? (
      <span key={i} style={{ whiteSpace: "nowrap" }}>
        {w}
      </span>
    ) : (
      w
    ),
  );

/**
 * Words whose lines break between their clauses, in Chinese (`.clauses`, styles/global.css; `text-wrap: balance` is for
 * whatever holds them). With `word-break: keep-all` Chrome finds those places by itself; Safari doesn't, breaks wherever
 * the line is full, and starts the next one with a comma. The pieces are one text to the owner who changes it with a
 * long press (lib/copyPatch.ts), and one thing in a grid or a flex box.
 */
export function Clauses({ children }: { children: string }) {
  const all = clauses(children);
  return (
    <span className="clauses">
      {all.length > 1
        ? all.map((words, i) => (
            <Fragment key={i}>
              {i > 0 && <wbr />}
              {whole(words)}
            </Fragment>
          ))
        : children}
    </span>
  );
}
