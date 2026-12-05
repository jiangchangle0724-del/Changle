// 商品问答 (Steve's "继续", 2026-12-04), as Taobao's 问大家: anyone may ask about a shop's good (by
// its name, as its group buys come and go); the shop answers from its home, and buyers who got the
// good answer from their order's page (one answer an order). A question shows on the good's page
// once it has an answer (its asker's phone sees it before, waiting), so a question nobody answers
// says nothing to anyone else; the shop may hide a question or an answer.

import { cleanLine, cleanLines } from "./text";

/** A question's most characters, an answer's, and how many a network may ask in a day. */
export const QUESTION_MAX = 100;
export const ANSWER_MAX = 200;
export const ASKS_PER_NETWORK = 10;
/** Questions a good's page has (answered, the latest first), answers shown under each, questions an order's page asks its buyer. */
export const QUESTIONS_KEPT = 20;
export const ANSWERS_SHOWN = 3;
export const ORDER_QUESTIONS = 3;
/** A phone's own word for itself (as 有用's voter): its questions are its own. */
export const ASKER_RE = /^[a-z0-9]{16,32}$/;
export const QUESTION_ID_RE = /^[0-9a-f]{16}$/;

/** A question as a phone sends it, or "bad": one line of words, and the phone's word for itself. */
export function readQuestion(input: unknown): { words: string; asker: string } | "bad" {
  if (!input || typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  const words = cleanLine(raw.words, QUESTION_MAX);
  if (!words || typeof raw.asker !== "string" || !ASKER_RE.test(raw.asker)) return "bad";
  return { words, asker: raw.asker };
}

/** An answer's words as sent, or "bad": a few lines, something said. */
export function readAnswer(input: unknown): string | "bad" {
  const words = cleanLines(input, ANSWER_MAX);
  return words ? words : "bad";
}
