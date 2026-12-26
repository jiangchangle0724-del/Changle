import { Fragment, type ReactNode } from "react";

const MARKS = "，。：；！？、…";
const SHUT = "」』）”’》";
const clause = new RegExp(`[^${MARKS}]+[${MARKS}${SHUT}]*|[${MARKS}]+`, "g");
/** "海龟汤：只能问「是」，把真相问出来" as its clauses, each with the mark it ends on */
export const clauses = (words: string) => words.match(clause) ?? [words];

const QUOTE = /[「」『』“”]/;
/** a clause's last character and the marks after it */
const END = new RegExp(`^(.+?)(.[${MARKS}${SHUT}]+)$`, "s");
const together = (words: string) => <span style={{ whiteSpace: "nowrap" }}>{words}</span>;
/**
 * A clause with something quoted in it stays in one piece while it's short (喊「/ 起！」, an iPhone broke it), and one too
 * long for a line, which has to be cut somewhere, never before its last mark.
 */
function whole(words: string): ReactNode {
  if (QUOTE.test(words) && words.length <= 10) return together(words);
  const [, body, end] = words.match(END) ?? [];
  return end ? (
    <>
      {body}
      {together(end)}
    </>
  ) : (
    words
  );
}

/**
 * Words whose lines break between their clauses. (With `word-break: keep-all` and `overflow-wrap: anywhere` in the
 * styles: Chrome finds those places by itself; Safari doesn't, breaks wherever the line is full, and starts the next
 * one with a comma.) Inside a grid or a flex box they go in a span of their own, or every piece is a cell.
 */
export function Clauses({ children }: { children: string }) {
  const all = clauses(children);
  return all.map((words, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {all.length > 1 ? whole(words) : words}
    </Fragment>
  ));
}
