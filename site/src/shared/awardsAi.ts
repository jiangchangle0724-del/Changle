/**
 * 最佳称号 · AI 写你们的奖: a table says a line about a few of its people, and the titles of the night are about
 * exactly that (worker/aiAwards.ts writes them, party/superlatives/oursAi.ts asks for them, the engine deals them).
 */
export const AWARDS_AI = {
  /** fewer than `least` that will do is none; no more than `most` at a time (as many as there are letters for people) */
  least: 5,
  most: 15,
  /** letters on the sign, and in what is said about one person */
  zh: 16,
  en: 48,
  line: 40,
  /** this many people have to be spoken of, or there is nobody to mix them up with */
  people: 2,
  /** titles they have had already, sent along so that the next ones are others */
  had: 30,
  /** how long it may take over them: a table of fifteen is a page of writing (and the phone waits a little longer) */
  ms: 12_000,
};
/** Where a Chinese title may break over two lines, when whoever wrote it has said so: nothing to see, and no width (party/superlatives/words.ts). */
export const BREAK = "\u200b";
/** How many to ask for: everybody something was said about gets one, and there are some over. */
export const awardsFor = (people: number) => Math.min(AWARDS_AI.most, Math.max(10, people + 2));
