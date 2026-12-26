// The sheets about answers: who can make one time, how a sentence reads as times, what another
// gathering can lend, and the card that follows the mouse on a computer.
import { useEffect, useRef, useState } from "preact/hooks";
import { applyReading, atTime, counted, dateLabel, heardLine, parseSlot, readSentence, reason, turnout, weekdayLabel } from "../../engine";
import type { Answer, Answers, Person, Reader, SentenceContext, SlotKey, Span, Tally, Times, Weather } from "../../engine";
import { api, ApiFail, forget, type Recent } from "../api";
import { t } from "../i18n";
import { initialOf } from "../people";
import { IconCheck, IconClose, IconStar, IconWave, Keep, Sheet, useLang } from "./common";
import { Face } from "./Faces";
import { RoundTable } from "./Table";
import { TimeSheet } from "./Times";
import type { View } from "./view";
import { WeatherLine } from "./Weather";

/** People as chips, each with the part of the time they gave when it isn't all of it. `onPerson`: a tap on one is about them. */
function Names({ ids, view, slot, onPerson }: { ids: readonly string[]; view: View; slot: SlotKey; onPerson?: (id: string) => void }) {
  useLang();
  return (
    <ul class="names">
      {ids.map((id) => {
        const p = view.people.find((x) => x.id === id);
        const given = p?.times?.[slot];
        const one = p && (
          <>
            <Face name={p.name || t("youShort")} tone={view.tones.get(id) ?? 0} size={28} />
            {p.name || t("youShort")}
            {p.must && <IconStar />}
            {given && <small class="nowrap">{view.say.span(parseSlot(slot)!.day, [given[0], given[1]])}</small>}
          </>
        );
        return (
          p &&
          (onPerson ? (
            <li key={id} class="name-btn">
              <button type="button" onClick={() => onPerson(id)}>
                {one}
              </button>
            </li>
          ) : (
            <li key={id}>{one}</li>
          ))
        );
      })}
    </ul>
  );
}

/** One answer out of the three there are; `weekly`: to every week from now on. */
export function AnswerSeg({ answer, label, weekly = false, onAnswer }: { answer: Answer | undefined; label: string; weekly?: boolean; onAnswer: (answer: Answer | undefined) => void }) {
  useLang();
  return (
    <div class="seg" role="group" aria-label={label}>
      {([2, 1, undefined] as const).map((one) => (
        <button key={String(one)} type="button" aria-pressed={answer === one} onClick={() => onAnswer(one)}>
          {t(one === 2 ? (weekly ? "comeWeekly" : "legendFree") : one === 1 ? "legendMaybe" : weekly ? "weekNo" : "legendNo")}
        </button>
      ))}
    </div>
  );
}

/**
 * One time: the table as it would be then, and everyone by name. The host can set it from here.
 * `mine`: my own answer to it, which can be changed here too, once I have a row and while the time is ahead.
 * The time that was set, where it is every week, is the one the ticket is for: who comes to that one. What I
 * change is every week, and the host (`onPerson`) can say of somebody that they can't make this one.
 */
export function SlotSheet({ slot, view, host, weather, mine, onPick, onPerson, onClose }: { slot: SlotKey; view: View; host: boolean; weather: Weather | null; mine?: { answer: Answer | undefined; onAnswer: (answer: Answer | undefined) => void }; onPick: () => void; onPerson?: (id: string) => void; onClose: () => void }) {
  const lang = useLang();
  const { say } = view;
  const settled = slot === view.settledSlot;
  const weekly = settled && !!view.state.weekly;
  const x = weekly ? view.settledTally! : view.tallyOf(slot);
  const { day, part, from, to } = weekly ? view.set! : { day: x.day, part: x.part, from: undefined, to: undefined };
  const guests = view.guestsAt(x);
  const who = (weekly ? turnout : reason)(x, view.people, lang);
  const label = `${say.full(day, part)}: ${who}`;
  const elsewhere = say.call ? say.elsewhere(day, part, from, to) : [];
  const about = weekly && !view.begun ? onPerson : undefined;
  return (
    <Sheet
      title={say.short(day, part, from, to)}
      sub={say.under(day, part, from, to)}
      onClose={onClose}
      footer={
        host && !settled && !view.over(x.day, x.part) && x.yes.length + x.maybe.length > 0 ? (
          <button type="button" class="btn btn-ink btn-block btn-lg" onClick={onPick}>
            {t("pick")}
          </button>
        ) : undefined
      }
    >
      <WeatherLine as="p" weather={weather} />
      {elsewhere.length > 0 && <PlaceTimes at={elsewhere} />}
      {x.out && !weekly && <p class="note">{x.out === "must" ? t("outMust") : t("outFew", { n: view.state.minPeople })}</p>}
      <RoundTable class="table-small" guests={guests} mine={view.mine} exact={view.known} activity={view.activity} label={label} />
      {mine && (
        <div class="slot-mine">
          <b aria-hidden="true">{t(weekly ? "weekMine" : "slotMine")}</b>
          <AnswerSeg answer={mine.answer} label={t(weekly ? "weekMine" : "slotMine")} weekly={weekly} onAnswer={mine.onAnswer} />
        </div>
      )}
      {x.meet && !weekly && (
        <p class="slot-meet">
          <Keep text={t("timeMeet", { span: say.span(x.day, [x.meet.from, x.meet.to]) })} />
          <small>{reason(x, view.people, lang)}</small>
        </p>
      )}
      {(
        [
          [weekly ? "weekComing" : "slotFree", (weekly ? counted(x) : x).yes],
          ["slotMaybe", (weekly ? counted(x) : x).maybe],
          ["slotNo", weekly ? view.people.map((p) => p.id).filter((id) => !counted(x).yes.includes(id) && !counted(x).maybe.includes(id)) : x.no],
        ] as const
      ).map(
        ([title, ids]) =>
          ids.length > 0 && (
            <section class="slot-group" key={title}>
              <h3 class="list-title">
                {t(title)} <small>{ids.length}</small>
              </h3>
              <Names ids={ids} view={view} slot={slot} onPerson={about} />
            </section>
          ),
      )}
      {about && <p class="hint">{t("whoTap")}</p>}
      {view.left > 0 && !view.over(x.day, x.part) && view.turn === 0 && (
        <section class="slot-group">
          <h3 class="list-title">
            {t("slotWaiting")} <small>{view.left}</small>
          </h3>
          <ul class="names" hidden={view.waiting.length === 0}>
            {view.waiting.map((name) => (
              <li key={name} data-waiting="">
                <i class="face" aria-hidden="true" style={{ width: "28px", height: "28px" }}>
                  {initialOf(name)}
                </i>
                {name}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Sheet>
  );
}

/** When it is in a call's other places, one to a line. */
export function PlaceTimes({ at }: { at: readonly { name: string; when: string }[] }) {
  return (
    <ul class="places">
      {at.map(({ name, when }) => (
        <li key={name}>
          <b>{name}</b>
          <span>{when}</span>
        </li>
      ))}
    </ul>
  );
}

/** A host adjusts the time that was set, to the minute, seeing who is free for all of it. */
export function SetTimeSheet({ tl, view, range, onSet, onClose }: { tl: Tally; view: View; range: Span; onSet: (span: Span) => void; onClose: () => void }) {
  const lang = useLang();
  const { state, people, say } = view;
  const settled = state.settled!;
  const [span, setSpan] = useState<Span>([settled.from ?? range[0], settled.to ?? range[1]]);
  return (
    <TimeSheet
      title={t("setTime")}
      hint={t("setTimeHint", { range: say.span(settled.day, range) })}
      say={say}
      day={settled.day}
      range={range}
      span={span}
      onSpan={setSpan}
      top={
        <>
          <p class="set-time-day">{state.weekly ? say.everyFull(settled.day, settled.part) : say.full(settled.day, settled.part)}</p>
          {tl.meet && (
            <p class="hint">
              <Keep text={t("timeMeet", { span: say.span(settled.day, [tl.meet.from, tl.meet.to]) })} />
            </p>
          )}
        </>
      }
      bottom={
        <p class="hint" aria-live="polite">
          {t("setTimeCount", { why: reason(atTime(tl, people, state.grain, span[0], span[1], state.hours), people, lang) })}
        </p>
      }
      footer={
        <button type="button" class="btn btn-ink btn-block btn-lg" onClick={() => onSet(span)}>
          {t("setTimeGo")}
        </button>
      }
      onClose={onClose}
    />
  );
}

/**
 * On a computer, beside the cell of "everyone" the mouse rests on: when it is, how many can, and
 * everyone's names, the free ones lit, those who will try outlined and the rest dimmed (Crab Fit's
 * tooltip). It takes no pointer and no screen reader: the cell's own label says the same, and a tap
 * opens the full list. Below the cell, or above it near the bottom of the window.
 */
export function HoverCard({ at, tally, people, say }: { at: { x: number; top: number; bottom: number }; tally: Tally | undefined; people: readonly Person[]; say: Reader }) {
  if (!tally) return null;
  const { lang } = say;
  const day = say.dayOf(tally.day, tally.part);
  const above = at.bottom > innerHeight * 0.66;
  const x = Math.min(Math.max(at.x, 140), innerWidth - 140);
  return (
    <div class="hover-card" aria-hidden="true" data-above={above ? "" : undefined} style={above ? { left: `${x}px`, bottom: `${innerHeight - at.top + 8}px` } : { left: `${x}px`, top: `${at.bottom + 8}px` }}>
      <b>
        {weekdayLabel(day, lang)} {tally.part === "day" ? "" : say.call ? say.hoursOf(tally.day, tally.part) : say.period(tally.day, tally.part)} <small>{dateLabel(day, lang)}</small>
      </b>
      <span>{reason(tally, people, lang)}</span>
      {people.length > 0 && (
        <ul>
          {people.map((p) => (
            <li key={p.id} data-answer={tally.yes.includes(p.id) ? "yes" : tally.maybe.includes(p.id) ? "maybe" : "no"}>
              {p.name || t("youShort")}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * 说一句: say when you're free as you would in the group chat ("周末都行，工作日晚上可以，周三不行").
 * As it's written, the sheet says back what it understood, a line each, and how many times that
 * makes; nothing changes until "fill it in". The chips under the field add a phrase, for a phone.
 */
export function SentenceSheet({ ctx, mine, myTimes, onFill, onClose }: { ctx: SentenceContext; mine: Answers; myTimes: Times; onFill: (next: { answers: Answers; times: Times }) => void; onClose: () => void }) {
  const lang = useLang();
  const [text, setText] = useState("");
  const reading = readSentence(text, ctx);
  const next = applyReading(reading, ctx, mine, myTimes);
  const count = (as: number) => Object.values(next.answers).filter((x) => x === as).length;
  const changes = Object.keys({ ...mine, ...next.answers }).some((slot) => mine[slot] !== next.answers[slot] || myTimes[slot]?.join() !== next.times[slot]?.join());
  const field = useRef<HTMLTextAreaElement>(null);
  const add = (phrase: string) => {
    const was = text.trim().replace(/[，,。.\s]+$/, "");
    setText(was ? `${was}${lang === "zh" ? "，" : ", "}${phrase}` : phrase);
    field.current?.focus();
  };
  return (
    <Sheet
      title={t("sayTitle")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-ink btn-block btn-lg" disabled={!changes} onClick={() => onFill(next)}>
          {t("sayFill")}
        </button>
      }
    >
      <label class="field">
        <span class="sr-only">{t("sayLabel")}</span>
        <textarea ref={field} data-autofocus rows={2} maxLength={200} placeholder={t("sayExample")} value={text} onInput={(e) => setText(e.currentTarget.value)} />
      </label>
      <div class="chips" role="group" aria-label={t("sayChipsLabel")}>
        {(["sayChip1", "sayChip2", "sayChip3", "sayChip4"] as const).map((key) => (
          <button type="button" class="chip" key={key} onClick={() => add(t(key))}>
            + {t(key)}
          </button>
        ))}
      </div>
      <div class="say-heard" role="status">
        {text.trim() === "" ? (
          <p class="hint">{t("sayHint")}</p>
        ) : reading.heard.length === 0 ? (
          <p class="hint">{t("sayNothing")}</p>
        ) : (
          <>
            <ul>
              {reading.heard.map((h, i) => (
                <li key={i} data-said={h.said}>
                  <i aria-hidden="true">{h.said === "yes" ? <IconCheck size={16} /> : h.said === "maybe" ? <IconWave size={16} /> : <IconClose size={16} />}</i>
                  <span>
                    <b>{heardLine(h, ctx, lang)}</b>
                    <small>{t(h.said === "yes" ? "legendFree" : h.said === "maybe" ? "legendMaybe" : "legendNo")}</small>
                  </span>
                </li>
              ))}
            </ul>
            <p class="hint">{!changes ? t("saySame") : count(1) > 0 ? t("saySumMaybe", { free: count(2), maybe: count(1) }) : t("saySum", { free: count(2) })}</p>
          </>
        )}
      </div>
    </Sheet>
  );
}

/** What this phone filled in for another gathering that can come over: the times both have, marked free or will-try there. */
export type Lendable = { code: string; title: string; answers: Answers; times: Times; n: number };

/** 照别的聚会填: this phone's answers in its other gatherings with days in common, looked up when asked. */
export function CopySheet({ others, slots, onCopy, onClose }: { others: Recent[]; slots: readonly SlotKey[]; onCopy: (from: Lendable) => void; onClose: () => void }) {
  useLang();
  const [found, setFound] = useState<Lendable[] | null>(null);
  useEffect(() => {
    let alive = true;
    const lend = (r: Recent) =>
      api.get(r.code).then(
        (snap): Lendable => {
          const me = snap.me ? snap.state.people.find((p) => p.id === snap.me) : undefined;
          const answers: Answers = {};
          const times: Times = {};
          for (const slot of slots) {
            const answer = me?.answers[slot];
            if (!answer) continue;
            answers[slot] = answer;
            const time = me?.times?.[slot];
            if (time) times[slot] = time;
          }
          return { code: r.code, title: snap.state.title, answers, times, n: Object.keys(answers).length };
        },
        (error) => {
          if (error instanceof ApiFail && error.status === 404) forget(r.code);
          return null;
        },
      );
    void Promise.all(others.map(lend)).then((all) => alive && setFound(all.filter((x): x is Lendable => x !== null)));
    return () => void (alive = false);
  }, []);
  return (
    <Sheet title={t("copyTitle")} onClose={onClose}>
      <p class="hint">{t("copyHint")}</p>
      {found === null ? (
        <p class="hint" role="status">
          {t("copyLoading")}
        </p>
      ) : found.some((x) => x.n > 0) ? (
        <ul class="rows">
          {found.map((x) => (
            <li key={x.code}>
              <button type="button" class="row-btn" disabled={x.n === 0} onClick={() => onCopy(x)}>
                <b>{x.title}</b>
                <small>{x.n === 0 ? t("copyNone") : x.n === 1 ? t("copyCountOne") : t("copyCount", { n: x.n })}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p class="hint">{t("copyEmpty")}</p>
      )}
    </Sheet>
  );
}
