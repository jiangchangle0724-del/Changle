/**
 * 跟着手指学一遍, on the screen (lesson.ts has its steps): over an example's page, everything but the place to tap goes dim, a
 * finger taps there, and a card beside it says why. Nothing is in the way of a tap: it goes to the page under it, which is
 * the real one. 放给我看: the finger does the tapping, and the page does what it would.
 *
 * Where things are is measured as the page stands, every frame it is on, and written straight to the three elements: a page
 * that scrolls, turns or brings in a row takes the light with it. Under a sheet (谁付的 opened to see) it waits.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Lang } from "../i18n";
import { scrollPageBy } from "../lib/ownScroll";
import { reduced } from "../lib/motion";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { settlement } from "./core";
import { doneSince, endLesson, LESSON_ON, READ, readStep, showLesson, type Step, stepOf, STEPS, useLesson, type Lesson } from "./lesson";
import { count } from "./newcomers";
import { useStartLater } from "./Start";
import { useSaved } from "./store";
import { say, type Word } from "./words";

const SAYS: Record<Step, Word> = { record: "lessonRecord", amount: "lessonAmount", who: "lessonWho", save: "lessonSave", stands: "lessonStands", swipe: "lessonSwipe", settle: "lessonSettle", plan: "lessonPlan", mark: "lessonMark", done: "lessonDoneBody" };
/** What is tapped in a step that says 点「…」. */
const BUTTON: Partial<Record<Step, Word>> = { record: "addExpense", save: "done", settle: "settle" };

/** How long after the last key an amount is taken for typed: 60 is two of them. */
const TYPED_MS = 1100;
/** 放给我看: how long a line stands before the finger taps, or the next one comes: as long as it takes to read. */
const lasts = (line: string) => [...line].reduce((ms, c) => ms + (c > "\u2e80" ? 110 : 48), 900);
/** nothing came of a tap: how long until it taps again */
const AGAIN_MS = 2500;
/** The amount it types, and how far apart. */
const KEYS = ["6", "0"];
const KEY_MS = 650;

const one = (q: string) => document.querySelector<HTMLElement>(q);
const tab = (n: number) => one(`.split-tabs [role="tab"]:nth-of-type(${n})`);
const keyOf = (k: string) => [...document.querySelectorAll<HTMLElement>(".split-add .split-key")].find((b) => b.textContent?.trim() === k) ?? null;

/** What a step lights up. */
function litIn(step: Step): HTMLElement | null {
  switch (step) {
    case "record":
      return one("#split-list ~ .split-dock .ui-button-primary") ?? tab(1);
    case "amount":
      return one(".split-add .split-keys");
    case "who":
      return one(".split-add .split-sharing");
    case "save":
      return one(".split-add .split-dock > .ui-button-primary");
    case "stands":
      return one(".split-hero");
    case "swipe":
      return one("#split-list .split-rows > li");
    case "settle":
      return tab(2);
    case "plan":
      return one("#split-settle svg.split-graph");
    case "mark":
      return one("#split-settle .split-due-ring:not(.is-paid)")?.closest<HTMLElement>(".split-due") ?? null;
    case "done":
      return null;
  }
}

/** What the finger taps in it, and the page's own button that answers. */
const tappedIn = (step: Step, lit: HTMLElement | null): HTMLElement | null => (step === "mark" ? (lit?.querySelector<HTMLElement>(".split-due-ring") ?? null) : lit);

/** A hand with its finger out, its tip at (8, 2). */
const Hand = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 14V4a2 2 0 0 1 4 0v5a2 2 0 0 1 4 .2 2 2 0 0 1 4 .8v1a2 2 0 0 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82z" />
    <path d="M10 9v2.5M14 9.5v2M18 10.5v1.5" />
  </svg>
);

/** The lesson over the page it is given on; on any other page, over. */
export function LessonGuide({ id }: { id: string | undefined }) {
  const { lang } = useStore();
  const lesson = useLesson();
  const here = id === LESSON_ON;
  // (between the tap that starts it and its page there is a page turning: only then is it somewhere else)
  useEffect(() => {
    if (!lesson || here) return;
    const timer = window.setTimeout(endLesson, 1500);
    return () => window.clearTimeout(timer);
  }, [lesson, here]);
  // (the sheet that starts one's own: it outlasts the lesson it is opened from)
  const { start, sheet } = useStartLater(lang);
  return (
    <>
      {lesson && here && createPortal(<Guiding lesson={lesson} lang={lang} onStart={start} />, document.body)}
      {sheet}
    </>
  );
}

function Guiding({ lesson, lang, onStart }: { lesson: Lesson; lang: Lang; onStart: () => void }) {
  const ledger = useSaved(LESSON_ON).ledgers[0];
  const plan = useMemo(() => (ledger ? settlement(ledger) : null), [ledger]);
  const [step, setStep] = useState<Step>("record");
  /** 记一笔 is on the other view: that one first */
  const [back, setBack] = useState(false);
  const button = back ? "expenses" : BUTTON[step];
  const line = say(lang, back ? "lessonBack" : SAYS[step], button ? { button: say(lang, button) } : undefined);
  const now = useRef({ lesson, ledger, plan, step, line });
  now.current = { lesson, ledger, plan, step, line };
  const all = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLElement>(null);
  const hand = useRef<HTMLSpanElement>(null);
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    let frame = 0;
    /** the amount as it was last seen, and since when */
    let typed = { text: "", at: 0 };
    /** since when the step is on show with its place in sight; and, shown, when the finger last tapped for it */
    let since = 0;
    let tapped = 0;
    let keys = 0;
    let last = "";
    let drawn = "";
    const each = (t: number) => {
      frame = requestAnimationFrame(each);
      const { lesson, ledger, plan } = now.current;
      const box = all.current;
      if (!box || !ledger || !plan) return;
      // (a sheet is over the page: it is being looked at)
      const busy = !!one("dialog[open]");
      const add = one(".split-add");
      const text = add?.dataset.typed ?? "";
      if (text !== typed.text) typed = { text, at: t };
      const next = stepOf(
        {
          adding: !!add,
          typed: !!text && (t - typed.at > TYPED_MS || now.current.step !== "amount"),
          settling: !!one("#split-settle"),
          ...doneSince(ledger.entries, lesson.since),
          left: plan.steps.some((s) => !s.paid),
        },
        lesson.read,
      );
      if (next !== last) {
        last = next;
        since = tapped = keys = 0;
        setStep(next);
      }
      setBack(next === "record" && !!one("#split-settle"));
      const at = litIn(next);
      const r = at?.getBoundingClientRect();
      const out = busy || (next !== "done" && (!r || !r.width));
      box.classList.toggle("is-away", out);
      if (out) {
        since = 0;
        return;
      }
      if (!since) {
        since = t;
        // (not where it can be seen: the page goes there. What is pinned to the screen's foot always can)
        if (at && r && !at.closest(".split-dock") && (r.top < 88 || r.bottom > innerHeight - 88)) scrollPageBy(r.height > innerHeight * 0.5 ? r.top - 96 : r.top + r.height / 2 - innerHeight / 2);
      }
      // (two keys in turn; anything else in its middle)
      const spot = next === "amount" ? keyOf(KEYS[Math.floor((t - since) / (KEY_MS * 1.4)) % KEYS.length]) : tappedIn(next, at);
      const k = spot?.getBoundingClientRect() ?? r;
      const c = card.current!;
      const pad = 8;
      const up = r ? r.top - pad - 16 - c.offsetHeight : 0;
      const top = !r ? innerHeight - c.offsetHeight - 24 : up > 56 ? up : r.bottom + pad + 16 + c.offsetHeight < innerHeight - 12 ? r.bottom + pad + 16 : innerHeight - c.offsetHeight - 24;
      // (nothing to light: the light is off the screen, and all of it dim)
      const marks = [r?.left, r?.top, r?.width, r?.height, k && k.left + k.width * 0.56, k && k.top + k.height * 0.62, top].map((n) => Math.round((n ?? -200) * 2) / 2);
      if (marks.join() !== drawn) {
        drawn = marks.join();
        const [x, y, w, h, kx, ky, cy] = marks;
        const l = light.current!;
        l.style.transform = `translate(${x - pad}px, ${y - pad}px)`;
        l.style.width = `${Math.max(w, 0) + pad * 2}px`;
        l.style.height = `${Math.max(h, 0) + pad * 2}px`;
        hand.current!.style.transform = `translate(${kx}px, ${ky}px)`;
        c.style.transform = `translateY(${cy}px)`;
      }
      // 放给我看: a while to see where, then the tap itself, on the page's own button
      if (!lesson.shown || next === "done") return;
      const stood = t - since, read = lasts(now.current.line);
      if (READ.includes(next)) {
        if (stood > read) readStep(next);
      } else if (next === "amount") {
        // (the line is read while it types, too)
        if (keys < KEYS.length && stood > read * 0.7 + keys * KEY_MS) keyOf(KEYS[keys++])?.click();
      } else if (stood > read && t - tapped > AGAIN_MS) {
        tapped = t;
        tappedIn(next, at)?.click();
      }
    };
    frame = requestAnimationFrame(each);
    return () => cancelAnimationFrame(frame);
  }, []);

  // (a new line comes in where it belongs, and doesn't slide there from the last one's place)
  useLayoutEffect(() => {
    if (!reduced()) card.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
  }, [step]);

  const done = step === "done";
  useEffect(() => {
    if (done) count("fill", "split-lesson");
  }, [done]);
  return (
    <div className={`split split-coach ui-category-tool${done ? " is-done" : ""}`} ref={all}>
      <i className="split-coach-light" ref={light} aria-hidden="true" />
      <span className={`split-coach-hand${step === "swipe" ? " is-sliding" : READ.includes(step) ? " is-off" : ""}`} ref={hand} aria-hidden="true">
        <i />
        <Hand />
      </span>
      <section className="split-coach-card" ref={card} aria-label={say(lang, "lesson")}>
        {done ? (
          <h2>{say(lang, "lessonDone")}</h2>
        ) : (
          <span className="split-coach-count">
            <span className="ui-visually-hidden">{say(lang, "lessonStep", { n: STEPS.indexOf(step) + 1, all: STEPS.length - 1 })}</span>
            {STEPS.slice(0, -1).map((s) => (
              <i key={s} className={s === step ? "is-now" : STEPS.indexOf(s) < STEPS.indexOf(step) ? "is-past" : undefined} aria-hidden="true" />
            ))}
          </span>
        )}
        <p role="status">{line}</p>
        {done ? (
          <div className="split-coach-ends">
            <Button
              block
              onClick={() => {
                count("set", "split-lesson");
                endLesson();
                onStart();
              }}
            >
              {say(lang, "sampleStart")}
            </Button>
            <Button tone="quiet" block onClick={() => endLesson()}>
              {say(lang, "lessonStay")}
            </Button>
          </div>
        ) : (
          <div className="split-coach-ways">
            <Button tone="quiet" size="sm" onClick={() => endLesson()}>
              {say(lang, "lessonSkip")}
            </Button>
            <Button tone="quiet" size="sm" onClick={() => showLesson(!lesson.shown)}>
              {say(lang, lesson.shown ? "lessonMine" : "lessonShow")}
            </Button>
            {READ.includes(step) && !lesson.shown && (
              <Button size="sm" onClick={() => readStep(step)}>
                {say(lang, "lessonNext")}
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
