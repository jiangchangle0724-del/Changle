// The time is set: the table's amber fills the page, and on it lies a ticket with the date, what it
// is and who's coming. Under it the calendar and telling the group, then what's left to decide
// (After.tsx). While the page is open and the time is set, the ticket drops in with a handful of
// confetti, once. Someone it doesn't count yet (a friend who opens the link late, or who had said no)
// has one main thing to do: 我也来.
import { Armchair, Repeat2, Send } from "lucide-preact";
import type { ComponentChildren, Ref } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { counted, dayLabel, partLabel, reason, startWindow, weekdayLabel } from "../../engine";
import { INKS } from "../art/dishes";
import type { Gathering } from "../gathering";
import { t } from "../i18n";
import { After } from "./After";
import { PlaceTimes } from "./Answers";
import { AddToCalendar } from "./Calendar";
import { Foot, glued, still, useLang } from "./common";
import { Faces } from "./Faces";
import { Plate } from "./Plate";
import { StartPoll } from "./Start";
import type { View } from "./view";
import { WeatherCredit, WeatherLine } from "./Weather";

const PAPERS = [INKS.coral, INKS.paper, INKS.pink, INKS.mint, INKS.cyan, INKS.violet, INKS.lemon];

/** A handful of paper thrown up from behind the plate, which comes down past the ticket. */
function confetti(box: HTMLElement) {
  for (let i = 0; i < 44; i++) {
    const bit = document.createElement("i");
    const size = 7 + Math.random() * 8;
    bit.style.width = `${size}px`;
    bit.style.height = `${i % 3 === 0 ? size : size * 0.55}px`;
    bit.style.borderRadius = i % 3 === 0 ? "50%" : "2px";
    bit.style.backgroundColor = PAPERS[i % PAPERS.length];
    box.appendChild(bit);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 3;
    const far = 70 + Math.random() * 190;
    const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far * 0.6];
    const turn = (Math.random() - 0.5) * 1100;
    const drift = (Math.random() - 0.5) * 60;
    const run = bit.animate(
      [
        { transform: "translate(0, 0) rotate(0deg) scale(0.4)", opacity: 1, easing: "cubic-bezier(0.12, 0.75, 0.4, 1)" },
        { transform: `translate(${x}px, ${y}px) rotate(${turn * 0.4}deg) scale(1)`, opacity: 1, offset: 0.24, easing: "cubic-bezier(0.45, 0.05, 0.75, 0.75)" },
        { opacity: 1, offset: 0.8 },
        { transform: `translate(${x * 1.15 + drift}px, ${y + 560}px) rotate(${turn}deg) scale(1)`, opacity: 0 },
      ],
      { duration: 1900 + Math.random() * 1300, delay: Math.random() * 110, fill: "both" },
    );
    run.onfinish = () => bit.remove();
  }
}

export function Ticket({
  g,
  view,
  fresh,
  counts,
  wide,
  busy,
  titleRef,
  onCome,
  onTell,
  onPeople,
  onStarts,
  onTime,
  children,
}: {
  g: Gathering;
  view: View;
  /** just set, with the page open */
  fresh: boolean;
  /** I'm among those who are coming */
  counts: boolean;
  wide: boolean;
  busy: boolean;
  titleRef: Ref<HTMLHeadingElement>;
  /** I'm coming too, and this start time suits me, if I tapped one */
  onCome: (start?: number) => void;
  onTell: () => void;
  onPeople: () => void;
  onStarts: () => void;
  onTime: () => void;
  children: ComponentChildren;
}) {
  const lang = useLang();
  const card = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const { state, say } = view;
  const settled = state.settled!;
  const tally = view.settledTally!;
  const { yes, maybe } = counted(tally);
  const coming = view.people.filter((p) => yes.includes(p.id) || maybe.includes(p.id));
  const past = view.over(settled.day, settled.part);
  // the heads pop up as the ticket lands, and whoever comes later when they come; the ones there are when it's opened just are
  const [here] = useState(() => new Set(coming.map((p) => p.id)));
  const freshOf = (id: string) => (!here.has(id) ? "" : fresh ? "landing" : undefined);
  const weather = view.weatherOf(settled.day, settled.part, settled.from, settled.to);
  const window = startWindow(state.grain, settled, state.hours);

  useLayoutEffect(() => {
    if (!fresh || typeof card.current?.animate !== "function") return;
    if (still()) return void card.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    const spring = "cubic-bezier(0.3, 1.35, 0.45, 1)";
    card.current.animate(
      [
        { transform: "translateY(70vh) rotate(-7deg)", opacity: 0 },
        { opacity: 1, offset: 0.25 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 620, easing: spring, fill: "backwards" },
    );
    plate.current!.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 420, delay: 380, easing: "cubic-bezier(0.34, 1.7, 0.5, 1)", fill: "backwards" });
    const timer = setTimeout(() => {
      // it has landed: felt too, on the phones that can
      navigator.vibrate?.([12, 50, 20]);
      confetti(paper.current!);
    }, 420);
    return () => clearTimeout(timer);
  }, [fresh]);
  // I've just said I'm coming: some paper for that too
  const counted0 = useRef(counts);
  useEffect(() => {
    if (counts && !counted0.current && !still() && typeof paper.current?.animate === "function") confetti(paper.current);
    counted0.current = counts;
  }, [counts]);

  const comeToo = (
    <button type="button" class="btn btn-ink btn-block btn-lg" disabled={busy} aria-busy={busy} onClick={() => onCome()}>
      <Armchair size={22} strokeWidth={2.2} aria-hidden="true" focusable="false" />
      {t(g.me ? "comeAfterAll" : "comeToo")}
    </button>
  );
  const day = say.dayOf(settled.day, settled.part, settled.from);
  const [year, month, date] = day.split("-");
  // (a call that starts at a time shows just that, as large as the weekday)
  const starts = settled.to === undefined && say.call ? settled.from : undefined;
  const hours = settled.part === "day" ? "" : starts !== undefined ? say.clock(settled.day, starts) : say.hoursOf(settled.day, settled.part, settled.from, settled.to);
  // "18–24 点" stands under the weekday; anything longer has a line of its own under the date
  const long = hours.length > 8;
  const Hours = say.call ? "b" : "small";
  // what changes on the ticket while it lies here pops; what was on it already is simply there
  const [asked] = useState(state.starts.length > 0);
  const span = `${settled.from}-${settled.to}`;
  const had = useRef(span);
  const moved = useRef<"" | undefined>();
  if (had.current !== span) [had.current, moved.current] = [span, ""];
  return (
    <div class="set-page" data-fresh={fresh ? "" : undefined} data-asks={!past && !counts && !wide ? "" : undefined}>
      <div class="ticket" ref={card}>
        <div class="ticket-paper" ref={paper} aria-hidden="true" />
        <div class="ticket-plate" ref={plate}>
          <Plate activity={view.activity} />
        </div>
        <div class="ticket-card" aria-live="polite">
          <p class="ticket-tag">{t(past ? "settledPast" : "settledTitle")}</p>
          <h1 ref={titleRef}>{state.title}</h1>
          <p class="ticket-date">
            <span class="sr-only">{dayLabel(day, lang)}</span>
            <b class="ticket-num" aria-hidden="true">
              {Number(date)}
            </b>
            <span class="ticket-side">
              <small aria-hidden="true">{lang === "zh" ? `${Number(month)}月` : new Date(Date.UTC(Number(year), Number(month) - 1, 1)).toLocaleDateString("en-CA", { month: "long", timeZone: "UTC" })}</small>
              <b aria-hidden="true">{weekdayLabel(day, lang)}</b>
              {settled.part !== "day" && !say.call && <b>{partLabel(settled.part, lang)}</b>}
              {hours && !long && (
                // (in a call the hours stand where the part of the day does otherwise, as large)
                <Hours class="ticket-hours" key={span} data-changed={moved.current}>
                  {hours}
                </Hours>
              )}
              {/* (where it takes two lines, the second is 时间) */}
              {say.marked && <small>{say.whose.replace(/(?=时间$)/, "\u200b")}</small>}
            </span>
          </p>
          {long && (
            <p class="ticket-hours ticket-hours-line" key={span} data-changed={moved.current}>
              {hours}
            </p>
          )}
          <WeatherLine as="p" weather={weather} soon={!past && view.weatherSoon(settled.day)} />
          {say.call && <PlaceTimes at={say.elsewhere(settled.day, settled.part, settled.from, settled.to)} />}
          {state.starts.length > 0 && !past && (
            <StartPoll time={(minutes) => say.clock(settled.day, minutes)} arriving={!asked} times={state.starts} people={view.people} me={g.me} host={g.host} onVote={(starts) => (g.me ? void g.vote(starts) : onCome(starts[0]))} onSet={(at) => void g.act({ do: "start", at })} onChange={onStarts} />
          )}
          <button type="button" class="ticket-who" onClick={onPeople}>
            <Faces people={coming} tones={view.tones} most={6} mine={g.me?.id} freshOf={freshOf} />
            <span>
              {glued(reason(tally, view.people, lang))}
              {/* who was asked and hasn't said: "everyone" above is everyone who has */}
              {!past && view.left > 0 && <small>{view.waiting.length > 3 || view.waiting.length === 0 ? t("notSaidMany", { n: view.left }) : t("notSaid", { names: view.waiting.join(lang === "zh" ? "、" : ", ") })}</small>}
            </span>
          </button>
        </div>
      </div>

      <div class="set-acts">
        {past ? (
          <a class="btn btn-ink btn-block btn-lg" href={`${BASE}/?again=${state.code}`}>
            <Repeat2 size={20} strokeWidth={2.4} aria-hidden="true" focusable="false" />
            {t("again")}
          </a>
        ) : (
          <>
            {!counts && wide && comeToo}
            <AddToCalendar state={state} second={!counts} />
            {(counts || g.host) && (
              <button type="button" class="btn btn-white btn-block btn-lg" onClick={onTell}>
                <Send size={20} strokeWidth={2.4} aria-hidden="true" focusable="false" />
                {t("afterTell")}
              </button>
            )}
          </>
        )}
      </div>

      {!past && <After view={view} host={g.host} onStarts={window ? onStarts : undefined} onTime={window ? onTime : undefined} onReopen={() => void g.act({ do: "reopen" })} />}
      {children}
      {weather && <WeatherCredit />}
      {/* on a phone it's under the thumb, where every screen has its main button, however long the ticket */}
      {!past && !counts && !wide && <Foot class="foot-plain set-foot">{comeToo}</Foot>}
    </div>
  );
}
