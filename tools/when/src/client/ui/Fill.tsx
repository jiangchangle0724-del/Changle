// My times: one question, the grid, and "done" under the thumb. Two brushes say what a tap means
// (有空, 尽量来) and are the legend at once; a few chips fill many cells; everything else (a sentence,
// another gathering's answers, a time to the minute) is one tap further away. Nobody is asked who
// they are until they have filled in.
import { ChevronDown, ChevronRight, Globe, MapPin, MessageCircle, Moon, Send } from "lucide-preact";
import type { Ref } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { layOf, parseSlot } from "../../engine";
import type { Answer, Answers, SlotKey, Times } from "../../engine";
import type { Gathering, Row } from "../gathering";
import { t } from "../i18n";
import { Foot, IconCheck, IconCopy, useLang } from "./common";
import { Faces } from "./Faces";
import { FillGrid, strokeLabel, type Stroke } from "./Grid";
import { YouAre } from "./Me";
import { Plate } from "./Plate";
import type { View } from "./view";

/** How long "undo" stays after many cells changed at once. */
const UNDO_MS = 7000;
/** How long "set the hours" stays after one cell. */
const TAPPED_MS = 6000;
/** A fill of many cells lights them one after another: this much later each step from the top left, up to the last. */
const WAVE_STEP_MS = 22;
const WAVE_LAST_MS = 420;

/** What just happened, for the line at the bottom: many cells (which can be taken back), or one (whose hours can be set). */
type Just = { kind: "many"; row: Row; n: number; answer: Answer | undefined } | { kind: "one"; slot: SlotKey; answer: Answer } | null;

export function Fill({
  g,
  view,
  others,
  titleRef,
  wide,
  tight,
  just: said,
  onDone,
  onSee,
  onShare,
  onMe,
  onSay,
  onCopy,
  onTime,
  onClock,
}: {
  g: Gathering;
  view: View;
  /** another gathering of this phone's has days in common */
  others: boolean;
  titleRef: Ref<HTMLDivElement>;
  /** everyone's times stand beside it: a computer, a tablet */
  wide: boolean;
  /** little height: the title is up in the bar, and what there is to say about it stands under the question */
  tight: boolean;
  /** what a sheet has just filled in (a sentence, another gathering's answers), to light up and offer back */
  just: { row: Row; slots: SlotKey[] } | null;
  onDone: () => void;
  onSee: () => void;
  onShare: () => void;
  onMe: () => void;
  onSay: () => void;
  onCopy: () => void;
  onTime: (slot: SlotKey) => void;
  /** choose whose clock a call is read by */
  onClock: () => void;
}) {
  const lang = useLang();
  const { state, today, over, say } = view;
  const { mine, myTimes } = g;
  const [brush, setBrush] = useState<Answer>(2);
  const [stroke, setStroke] = useState<Stroke | null>(null);
  const [just, setJust] = useState<Just>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [wave, setWave] = useState<ReadonlyMap<SlotKey, number> | null>(null);
  const waveTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => (clearTimeout(timer.current), clearTimeout(waveTimer.current)), []);
  const [taught, setTaught] = useState(() => {
    try {
      return localStorage.getItem("when.taught") !== null;
    } catch {
      return true;
    }
  });

  // 凌晨 is out of the way until someone wants it, or has filled some of it in
  const [night, setNight] = useState(false);
  const nightUsed = view.people.some((p) => Object.keys(p.answers).some((slot) => slot.endsWith(":dawn")));
  // (a call asks about the hours it asks about, whatever part of the day they are here)
  const parts = view.parts.filter((part) => part !== "dawn" || night || nightUsed || say.call);
  const lay = useMemo(() => layOf(state, parts, say.tz), [state.days.join(), state.grain, parts.join(), say.tz]);

  const remember = (next: Just, ms: number) => {
    clearTimeout(timer.current);
    setJust(next);
    if (next) timer.current = setTimeout(() => setJust(null), ms);
  };
  /** Light these up one after another, from the top left of the grid. */
  const lightUp = (slots: readonly SlotKey[]) => {
    const when = new Map<SlotKey, number>();
    for (const slot of slots) {
      const at = parseSlot(slot)!;
      when.set(slot, Math.min(WAVE_LAST_MS, ((lay.days.indexOf(say.dayOf(at.day, at.part)) % 7) + parts.indexOf(at.part)) * WAVE_STEP_MS));
    }
    clearTimeout(waveTimer.current);
    setWave(when);
    waveTimer.current = setTimeout(() => setWave(null), WAVE_LAST_MS * 2);
  };

  /** `spread`: filled by one tap somewhere else (a chip, a day's name), so it runs over the grid; a stroke is already there under the finger. */
  const paint = (slots: readonly SlotKey[], answer: Answer | undefined, spread = false) => {
    const next: Answers = { ...mine };
    for (const slot of slots) answer ? (next[slot] = answer) : delete next[slot];
    if (slots.length === 1) remember(answer ? { kind: "one", slot: slots[0], answer } : null, TAPPED_MS);
    else {
      remember({ kind: "many", row: { answers: mine, times: myTimes }, n: slots.length, answer }, UNDO_MS);
      if (spread && answer) lightUp(slots.filter((slot) => mine[slot] !== answer));
    }
    g.put(next);
  };
  const takeBack = (row: Row) => (g.put(row.answers, row.times), remember(null, 0));

  // a sheet filled something in: it lights up, and can be taken back from here
  const seen = useRef(said);
  useEffect(() => {
    if (!said || said === seen.current) return;
    seen.current = said;
    lightUp(said.slots);
    remember({ kind: "many", row: said.row, n: said.slots.length, answer: 2 }, UNDO_MS);
  }, [said]);

  const count = Object.keys(mine).length;
  const free = (slots: readonly SlotKey[]) => slots.filter((slot) => (({ day, part }) => !over(day, part))(parseSlot(slot)!));
  const everySlot = free(lay.quick({ kind: "all" }));
  const evenings = free(lay.quick({ kind: "evenings" }));
  const weekends = free(lay.quick({ kind: "weekends" }));
  const chip = (key: "quickEvenings" | "quickWeekends" | "quickAll", slots: SlotKey[]) => {
    const on = slots.length > 0 && slots.every((slot) => mine[slot] === 2);
    return (
      <button type="button" class="chip" aria-pressed={on} onClick={() => paint(slots, on ? undefined : 2, true)}>
        {t(key)}
      </button>
    );
  };
  const late = state.deadline !== null && Date.now() >= state.deadline;
  const range = just?.kind === "one" ? view.rangeOf(just.slot) : null;
  const given = just?.kind === "one" ? myTimes[just.slot] : undefined;
  const status = g.saveState === "failed" ? t("saveFailed") : !g.reach ? t("offline") : g.saveState === "saving" ? t("saving") : g.saveState === "saved" ? t("saved") : "";

  const none = count === 0 && !g.proxy && !stroke;

  const line = stroke ? (
    <>
      <b>{strokeLabel(stroke.slots, say)}</b>
      <small>{t(stroke.answer === 2 ? "legendFree" : stroke.answer === 1 ? "legendMaybe" : "strokeClear")}</small>
    </>
  ) : just?.kind === "many" ? (
    <>
      <b>{t(just.answer ? "paintedN" : "clearedN", { n: just.n })}</b>
      <button type="button" class="foot-link" onClick={() => takeBack(just.row)}>
        {t("undo")}
      </button>
    </>
  ) : just?.kind === "one" ? (
    <>
      <b>{say.short(parseSlot(just.slot)!.day, parseSlot(just.slot)!.part)}</b>
      {range ? (
        <button type="button" class="foot-link" onClick={() => onTime(just.slot)}>
          {given ? say.span(parseSlot(just.slot)!.day, [given[0], given[1]]) : t("timeAdjust")}
        </button>
      ) : (
        <small>{t(just.answer === 2 ? "legendFree" : "legendMaybe")}</small>
      )}
    </>
  ) : count === 0 ? (
    <b>{t("footNone")}</b>
  ) : (
    <>
      <b>{count === 1 ? t("footCountOne") : t("footCount", { n: count })}</b>
      {status && <small data-state={g.saveState === "failed" || !g.reach ? "bad" : undefined}>{status}</small>}
    </>
  );

  /** where it is, which someone deciding whether they can come wants to know */
  const place = view.where?.kind === "known" ? view.where : null;
  const pin = <MapPin size={16} strokeWidth={2.4} aria-hidden="true" focusable="false" />;
  const meta = (
    <p class="meta" data-place={tight && place ? "" : undefined}>
      {tight && place ? (
        // (little height: it takes the place of how many have answered, whose faces are beside it)
        <span class="ask-place">
          {pin}
          <span>{place.name}</span>
        </span>
      ) : (
        <span>{view.answered === 0 ? t("answeredNone") : t("answered", { n: view.answered })}</span>
      )}
      {state.deadline !== null && <span data-late={late ? "" : undefined}>{late ? t("deadlineOver") : state.auto && !state.settled ? t("deadlineSets", { when: say.soon(state.deadline, Date.now()) }) : t("deadlineMeta", { when: tight && place ? say.soon(state.deadline, Date.now()) : say.moment(state.deadline) })}</span>}
    </p>
  );
  /** whose days and hours these are: in a call, where a tap reads them by another place's clock, and to someone elsewhere asked to something here */
  const whose = say.call ? (
    <button type="button" class="whose" onClick={onClock}>
      <Globe size={16} strokeWidth={2.4} aria-hidden="true" focusable="false" />
      {t("whoseTime", { time: say.whose })}
      <ChevronDown size={16} strokeWidth={2.6} aria-hidden="true" focusable="false" />
    </button>
  ) : say.marked ? (
    <span class="whose">
      <Globe size={16} strokeWidth={2.4} aria-hidden="true" focusable="false" />
      {t("whoseTime", { time: say.whose })}
    </span>
  ) : null;
  const see =
    wide || g.proxy ? null : view.answered > 0 ? (
      <button type="button" class="see" onClick={onSee} aria-label={t("seeAll")}>
        <Faces people={state.people} tones={view.tones} most={3} size={30} />
        <ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" focusable="false" />
      </button>
    ) : g.host ? (
      // nobody there to see yet: the host can still send it on without filling in first
      <button type="button" class="chip" onClick={onShare}>
        <Send size={16} strokeWidth={2.4} aria-hidden="true" focusable="false" />
        {t("share")}
      </button>
    ) : null;

  return (
    <section class="fill" data-proxy={g.proxy ? "" : undefined}>
      {!tight && (
        <div class="head" ref={titleRef}>
          <Plate activity={view.activity} class="head-plate" />
          <div>
            <h1>{state.title}</h1>
            {meta}
          </div>
          {see}
        </div>
      )}

      <div class="ask">
        <h2>
          {g.proxy
            ? t("askProxy", { name: "\u0000" })
                .split("\u0000")
                .map((words, i) => (i ? [<b key="name">{g.proxy!.name}</b>, words] : words))
            : t("askWhen")}
        </h2>
        {tight ? (
          <div class="ask-says">
            {whose}
            {meta}
          </div>
        ) : (
          // (what a finger does, the grid shows to whoever is new)
          (whose ??
          (place ? (
            place.map ? (
              <a class="ask-place" href={place.map} target="_blank" rel="noopener" aria-label={t("spotOnMap", { place: place.name })}>
                {pin}
                <span>{place.name}</span>
                <ChevronRight size={16} strokeWidth={2.6} aria-hidden="true" focusable="false" />
              </a>
            ) : (
              <p class="ask-place">
                {pin}
                <span>{place.name}</span>
              </p>
            )
          ) : (
            <p>{t("askHow")}</p>
          )))
        )}
        {g.me && !g.proxy ? <YouAre me={g.me} tone={view.tones.get(g.me.id) ?? 0} onOpen={onMe} /> : tight && see}
      </div>

      <div class="brushes" role="radiogroup" aria-label={t("brushLabel")}>
        {([2, 1] as const).map((answer) => (
          <button key={answer} type="button" role="radio" aria-checked={brush === answer} class="brush" onClick={() => setBrush(answer)}>
            <i class="brush-tip" data-mine={answer === 2 ? "yes" : "maybe"} aria-hidden="true">
              {answer === 2 && <IconCheck size={16} />}
            </i>
            {t(answer === 2 ? "legendFree" : "legendMaybe")}
          </button>
        ))}
      </div>
      <div class="chips chips-row" role="group" aria-label={t("quickLabel")}>
        {evenings.length > 1 && evenings.length < everySlot.length && chip("quickEvenings", evenings)}
        {weekends.length > 0 && weekends.length < everySlot.length && chip("quickWeekends", weekends)}
        {chip("quickAll", everySlot)}
        {/* (what someone says in words, or filled in elsewhere, is about Vancouver's parts of the day) */}
        {!say.call && (
          <button type="button" class="chip" onClick={onSay}>
            <MessageCircle size={17} strokeWidth={2.4} aria-hidden="true" focusable="false" />
            {t("sayOpen")}
          </button>
        )}
        {others && !g.proxy && !say.call && (
          <button type="button" class="chip" onClick={onCopy}>
            <IconCopy size={17} />
            {t("copyOpen")}
          </button>
        )}
        {state.grain === "periods" && !nightUsed && !say.call && (
          <button type="button" class="chip" aria-pressed={night} onClick={() => setNight(!night)}>
            <Moon size={16} strokeWidth={2.4} aria-hidden="true" focusable="false" />
            {t("nightOpen")}
          </button>
        )}
        {count > 0 && (
          <button type="button" class="chip chip-plain" onClick={() => paint(Object.keys(mine), undefined, true)}>
            {t("clearAll")}
          </button>
        )}
      </div>

      <FillGrid
        lay={lay}
        say={say}
        rangeOf={view.rangeOf}
        today={today}
        mine={mine}
        times={myTimes}
        brush={brush}
        wave={wave}
        over={over}
        teach={!taught && count === 0 && !g.proxy}
        onPaint={(slots, answer) => paint(slots, answer, !stroke && slots.length > 1)}
        onStroke={setStroke}
        onTaught={() => {
          setTaught(true);
          try {
            localStorage.setItem("when.taught", "1");
          } catch {
            // private mode: taught until the page is closed
          }
        }}
      />

      <Foot>
        <div class="foot-say" aria-live="polite">
          {line}
        </div>
        <button type="button" class={`btn ${none ? "btn-ghost" : "btn-amber"}`} onClick={onDone}>
          {none ? t("footNoTime") : t("footDone")}
        </button>
      </Foot>
    </section>
  );
}
export type { Times };
