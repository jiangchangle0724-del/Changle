import { Fragment } from "react";

const MARKS = "，。：；！？、…";
const SHUT = "」』）”’》";
const clause = new RegExp(`[^${MARKS}]+[${MARKS}${SHUT}]*|[${MARKS}]+`, "g");
/** "海龟汤：只能问「是」，把真相问出来" as its clauses, each with the mark it ends on */
export const clauses = (words: string) => words.match(clause) ?? [words];

/**
 * A wish whose lines break between its clauses. (With `word-break: keep-all` Chrome finds those places by
 * itself; Safari doesn't, breaks wherever the line is full, and starts the next one with a comma.)
 */
export function Clauses({ children }: { children: string }) {
  return clauses(children).map((words, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {words}
    </Fragment>
  ));
}
