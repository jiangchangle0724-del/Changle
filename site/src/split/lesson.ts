/**
 * 跟着手指学一遍 (Steve, 2027-01-02: 也做一个 tutorial 的视频或者手势引导教玩家怎么用): on a real page, an example's, a finger
 * shows where to tap next, and a line says why: from 记一笔 to a transfer ticked off in nine steps. Whoever learns does the
 * tapping, or lets the finger do it (放给我看).
 *
 * Here: whether it is on, and which step is next. The step is read from where things stand, never counted: somebody who
 * goes back, or does something else first, is shown what comes next from there. What it looks like is Lesson.tsx.
 */
import { useSyncExternalStore } from "react";
import { go } from "../router";
import type { Entry } from "./core";
import { SAMPLES } from "./sample";
import { turn } from "./turns";

export const STEPS = ["record", "amount", "who", "save", "stands", "swipe", "settle", "plan", "mark", "done"] as const;
export type Step = (typeof STEPS)[number];
/** The ones that only say something: read, then on with 下一步. */
export const READ: readonly Step[] = ["who", "stands", "swipe", "plan"];

/** Where things stand on the page. */
export type Where = {
  /** 记一笔 is open, and there is an amount in it */
  adding: boolean;
  typed: boolean;
  /** 结清 is on show (else 账目) */
  settling: boolean;
  /** since the lesson began: an expense recorded, and a transfer ticked */
  recorded: boolean;
  ticked: boolean;
  /** there is a transfer left to tick */
  left: boolean;
};

/** What comes next from there. `read`: what has been said and read. */
export function stepOf(w: Where, read: readonly Step[]): Step {
  if (w.adding) return !w.typed ? "amount" : read.includes("who") ? "save" : "who";
  if (!w.recorded) return "record";
  if (w.ticked || (w.settling && !w.left)) return "done";
  const next = (w.settling ? (["plan", "mark"] as const) : (["stands", "swipe", "settle"] as const)).find((s) => !read.includes(s));
  return next ?? "done";
}

/** What was done in an example since `since`. */
export const doneSince = (entries: readonly Entry[], since: number): Pick<Where, "recorded" | "ticked"> => ({
  recorded: entries.some((e) => e.kind === "expense" && e.gone === undefined && e.at >= since),
  ticked: entries.some((e) => e.kind === "transfer" && e.gone === undefined && e.at >= since),
});

/** The one going on: since when, what has been read, and whether the finger does the tapping itself. */
export type Lesson = { since: number; read: readonly Step[]; shown: boolean };
let lesson: Lesson | null = null;
const listeners = new Set<() => void>();
const say = (next: Lesson | null) => {
  lesson = next;
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useLesson = (): Lesson | null => useSyncExternalStore(subscribe, () => lesson);

/** The example it is given on. */
export const LESSON_ON = SAMPLES[0];
export const inLesson = () => lesson !== null;
/** `sent`: by its own address (/split/learn), whose place in the history its page takes. */
export function startLesson(sent = false) {
  say({ since: Date.now(), read: [], shown: false });
  if (sent) go({ kind: "split", id: LESSON_ON }, true);
  else turn("next", () => go({ kind: "split", id: LESSON_ON }), true);
}
export const endLesson = () => lesson && say(null);
export const readStep = (step: Step) => lesson && !lesson.read.includes(step) && say({ ...lesson, read: [...lesson.read, step] });
/** 放给我看, or 我来点. */
export const showLesson = (shown: boolean) => lesson && say({ ...lesson, shown });
