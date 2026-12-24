// The time is set: the table's amber fills the page, and on it lies a ticket with the date, what it
// is and who's coming. Under it the calendar and telling the group, then what's left to decide
// (After.tsx); from when it has begun, the bill (Bill.tsx), and once it's over, the next one too. While
// the page is open and the time is set, the ticket drops in with a handful of confetti, once. Someone it
// doesn't count yet (a friend who opens the link late, or who had said no) has one main thing to do: 我也来.
// It can be every week (每周都这个时间, engine/weekly.ts): then the ticket is the top one of a pad, and once
// that one is over it turns over to the next, with those to come under it (Weeks.tsx) and the bill of the
// one that has been.
import { Armchair, ArrowRightLeft, BookOpen, Plus, ReceiptText, Repeat, Repeat2, Send } from "lucide-preact";
import { cloneElement, type ComponentChildren, type Ref, type VNode } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { awaySaid, dateLabel, dayLabel, partLabel, reason, slotEnds, startWindow, turnAt, turnout, weekdayLabel } from "../../engine";
import { INKS } from "../art/dishes";
import type { Gathering } from "../gathering";
import { t } from "../i18n";
import { After } from "./After";
import { PlaceTimes } from "./Answers";
import { Slip, type OnSlip } from "./Bill";
import { AddToCalendar } from "./Calendar";
import { Foot, glued, still, useLang } from "./common";
import { Faces } from "./Faces";
import { Plate } from "./Plate";
import { SpotLine } from "./Spot";
import { StartPoll } from "./Start";
import type { View } from "./view";
import { WeatherCredit, WeatherLine } from "./Weather";
import { Weeks } from "./Weeks";

/** For this long after it, the bill comes before the next time; from then on, the other way round. */
const BILL_FIRST_MS = 14 * 86_400_000;
/** What one ledger takes (site/src/split/core/ledger.ts, MAX_MEMBERS). */
const LEDGER_MOST = 30;
const icon = { size: 20, strokeWidth: 2.4, "aria-hidden": true, focusable: "false" } as const;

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
  bill,
  titleRef,
  onCome,
  onBill,
  onBook,
  onTell,
  onPeople,
  onStarts,
  onTime,
  onSpot,
  onWeekly,
  onOff,
  onWeek,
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
  /** what was spent (算账), once somebody has said */
  bill: OnSlip | null;
  titleRef: Ref<HTMLHeadingElement>;
  /** I'm coming too, and this start time suits me, if I tapped one; `only`: to this one, and not every week */
  onCome: (how?: { start?: number; only?: boolean }) => void;
  /** 算账: off to 两清 with everyone who was there (`last`: at the one before this); and into the ledger, once there is one: to look, to pay, or to add what somebody else paid for */
  onBill: (last?: boolean) => void;
  onBook: (view?: "settle" | "add") => void;
  onTell: () => void;
  onPeople: () => void;
  onStarts: () => void;
  onTime: () => void;
  /** write where it is, or change it */
  onSpot: () => void;
  /** every week from now on, or just this once */
  onWeekly: (on: boolean) => void;
  /** one of them isn't on, or is after all */
  onOff: (n: number, off: boolean) => void;
  /** I come to one of them, or don't */
  onWeek: (n: number, comes: boolean) => void;
  children: ComponentChildren;
}) {
  const lang = useLang();
  const card = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const { state, say } = view;
  const settled = view.set!;
  const tally = view.settledTally!;
  const { coming, begun, past, last } = view;
  const weekly = !!state.weekly;
  /** I haven't said whether I come. (Who can't make this one of them has.) */
  const asks = !counts && !past && !(weekly && view.said === false);
  // the bill that is in: this one's, or one's before it
  const own = bill && (bill.on.n ?? 0) === view.turn ? bill : null;
  const before = bill && !own && bill.mine ? bill : null;
  // the heads pop up as the ticket lands, and whoever comes later when they come; the ones there are when it's opened just are
  const [here] = useState(() => new Set(coming.map((p) => p.id)));
  const freshOf = (id: string) => (!here.has(id) ? "" : fresh ? "landing" : undefined);
  // (once it has begun, whoever is there can see the weather for themselves)
  const weather = begun ? null : view.weatherOf(settled.day, settled.part, settled.from, settled.to);
  const window = startWindow(state.grain, state.settled, state.hours);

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

  // that one is over, or a call that was over is every week now: the next ticket of the pad
  const week = `${settled.day} ${weekly}`;
  const shown = useRef(week);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = week;
    if (before === week || !weekly || before === `${settled.day} false` || still() || typeof card.current?.animate !== "function") return;
    const transformOrigin = "50% 0";
    card.current.animate([{ transform: "perspective(900px) rotateX(-84deg)", transformOrigin, opacity: 0.3 }, { opacity: 1, offset: 0.4 }, { transform: "perspective(900px) rotateX(0deg)", transformOrigin, opacity: 1 }], { duration: 560, easing: "cubic-bezier(0.3, 1.25, 0.45, 1)" });
  }, [week]);

  const comeToo =
    weekly && !say.call ? (
      // (a friend's friend, once; or somebody more, from now on)
      <div class="pair">
        <button type="button" class="btn btn-ink btn-lg" disabled={busy} aria-busy={busy} onClick={() => onCome()}>
          {t("comeWeekly")}
        </button>
        <button type="button" class="btn btn-white btn-lg" disabled={busy} onClick={() => onCome({ only: true })}>
          {t("comeOnce")}
        </button>
      </div>
    ) : (
      <button type="button" class="btn btn-ink btn-block btn-lg" disabled={busy} aria-busy={busy} onClick={() => onCome()}>
        <Armchair size={22} strokeWidth={2.2} aria-hidden="true" focusable="false" />
        {t(g.me ? "comeAfterAll" : "comeToo")}
      </button>
    );
  // ---------- from when it has begun ----------
  /** Nobody has said what it cost yet, or what was said can't be opened any more. */
  const unsplit = !own || (own.mine && own.lost);
  const again = past && (
    <a class="btn btn-white btn-lg" href={`${BASE}/?again=${state.code}`}>
      <Repeat2 {...icon} />
      {t("again")}
    </a>
  );
  const tell = (
    <button type="button" class="btn btn-white btn-lg" onClick={onTell}>
      <Send {...icon} />
      {t("afterTell")}
    </button>
  );
  const split = (
    <button type="button" class="btn btn-white btn-lg" onClick={() => onBill()} disabled={busy}>
      <ReceiptText {...icon} />
      {t(own ? "billAgain" : "billStart")}
    </button>
  );
  const book = (
    <button type="button" class="btn btn-white btn-lg" onClick={() => onBook()}>
      <BookOpen {...icon} />
      {t("billOpen")}
    </button>
  );
  // (dinner, then karaoke, then the taxi: somebody else pays each time)
  const more = (
    <button type="button" class="btn btn-white btn-lg" onClick={() => onBook("add")}>
      <Plus {...icon} />
      {t("billMore")}
    </button>
  );
  const owes = own?.sum?.owes ?? [];
  const pay = (
    <button type="button" class="btn btn-white btn-lg" onClick={() => onBook("settle")}>
      <ArrowRightLeft {...icon} />
      {owes.length === 1 ? t("billGo", { name: own!.nameOf(owes[0].to) }) : t("billGoMany")}
    </button>
  );
  /** Someone who was there may have paid; someone the ticket doesn't count most likely hasn't. */
  const billFirst = counts && !(past && Date.now() - slotEnds(settled.day, settled.part, state.grain, state.hours) > BILL_FIRST_MS);
  /** What there is to do now, the first of them the main one. (A call between places cost nobody anything.) */
  const acts: (VNode | false)[] = say.call
    ? [again, tell]
    : unsplit
      ? billFirst
        ? [split, again, !past && tell]
        : [again, split]
      : !own!.mine
        ? [again]
        : owes.length
          ? [pay, more, again]
          : own!.sum?.owed
            ? [tell, more, again]
            : own!.sum && own!.sum.people > 1
              ? [again, past && own!.sum.clear ? book : more]
              : [book, again];
  /** Whose bill it is, on one of those before this: "上次 12月26日", or its date alone. */
  const whenWas = ({ on: { n = 0 } }: OnSlip) => {
    const day = dateLabel(turnAt(state, n)!.set.day, lang);
    return last?.n === n ? t("lastTime", { day }) : day;
  };
  const names = Math.min(coming.length, LEDGER_MOST);
  const hint = !say.call && unsplit && billFirst && t(coming.length > LEDGER_MOST ? "billStartMany" : names > 1 ? "billStartHint" : "billStartOne", { n: names });

  /** 每周都这个时间: the host's switch, beside what it changes (the calendar, the words for the group, and the ticket over them). (Nobody's birthday is.) */
  const everyWeek = g.host && (weekly || view.activity !== "birthday") && (
    <button type="button" class="auto weekly" role="switch" aria-checked={weekly} onClick={() => onWeekly(!weekly)}>
      <Repeat {...icon} />
      <span>
        <b>{t("weekly")}</b>
        <small>{t(weekly ? "calWeekly" : "weeklyWhy")}</small>
      </span>
      <i aria-hidden="true" />
    </button>
  );

  /** 上次, while it has no bill: for whoever was there. */
  const unpaid = !say.call && !!g.me && !!last?.coming.some((p) => p.id === g.me!.id) && !(bill && (bill.on.n ?? 0) === last.n);
  const mine = view.regular || (!!g.me && view.ahead.some(({ n }) => state.once?.[n]?.who?.[g.me!.id] !== undefined));
  const weeks = weekly && (mine || g.host || unpaid) && <Weeks view={view} mine={mine} onCome={onWeek} onOn={g.host ? (n) => onOff(n, false) : undefined} onBill={unpaid ? () => onBill(true) : undefined} />;

  const day = say.dayOf(settled.day, settled.part, settled.from);
  const [year, month, date] = day.split("-");
  // (a call that starts at a time shows just that, as large as the weekday)
  const starts = settled.to === undefined && say.call ? settled.from : undefined;
  const hours = settled.part === "day" ? "" : starts !== undefined ? say.clock(settled.day, starts) : say.hoursOf(settled.day, settled.part, settled.from, settled.to);
  // "18–24 点" stands under the weekday; anything longer has a line of its own under the date
  const long = hours.length > 8;
  const Hours = say.call ? "b" : "small";
  /** Whether it's today, on now or over; after "每周六 ·" in a call that is every week. */
  const tag = past ? "settledPast" : weekly ? (begun && settled.part !== "day" ? (say.call ? "weeklyNow" : "weeklyMeet") : begun || day === view.today ? "weeklyToday" : "weeklyNext") : begun && settled.part !== "day" ? "settledNow" : begun || day === view.today ? "settledToday" : "settledTitle";
  // what changes on the ticket while it lies here pops; what was on it already is simply there
  const tagged = useRef(tag);
  const retagged = useRef<"" | undefined>();
  if (tagged.current !== tag) [tagged.current, retagged.current] = [tag, ""];
  const [asked] = useState(state.starts.length > 0);
  const span = `${settled.from}-${settled.to}`;
  const had = useRef(span);
  const moved = useRef<"" | undefined>();
  if (had.current !== span) [had.current, moved.current] = [span, ""];
  return (
    <div class="set-page" data-fresh={fresh ? "" : undefined} data-begun={begun ? "" : undefined} data-asks={asks && !wide ? "" : undefined}>
      <div class="ticket" ref={card} data-weekly={String(weekly)}>
        <div class="ticket-paper" ref={paper} aria-hidden="true" />
        <div class="ticket-plate" ref={plate}>
          <Plate activity={view.activity} />
        </div>
        <div class="ticket-card" aria-live="polite">
          <p class="ticket-tag" key={tag} data-changed={retagged.current}>
            {weekly && (
              <>
                <Repeat size={14} strokeWidth={3} aria-hidden="true" focusable="false" />
                {say.every(settled.day, settled.part, settled.from)}
                <i aria-hidden="true">·</i>
              </>
            )}
            {t(tag)}
          </p>
          <h1 ref={titleRef}>{state.title}</h1>
          <p class="ticket-date" data-long={long ? "" : undefined}>
            <span class="sr-only">{dayLabel(day, lang)}</span>
            <b class="ticket-num" aria-hidden="true">
              {Number(date)}
            </b>
            <span class="ticket-side">
              <span aria-hidden="true">
                <small>{lang === "zh" ? `${Number(month)}月` : new Date(Date.UTC(Number(year), Number(month) - 1, 1)).toLocaleDateString("en-CA", { month: begun ? "short" : "long", timeZone: "UTC" })}</small>
                <b>{weekdayLabel(day, lang)}</b>
              </span>
              {settled.part !== "day" && (
                <span>
                  {!say.call && <b>{partLabel(settled.part, lang)}</b>}
                  {hours && !long && (
                    // (in a call the hours stand where the part of the day does otherwise, as large)
                    <Hours class="ticket-hours" key={span} data-changed={moved.current}>
                      {hours}
                    </Hours>
                  )}
                </span>
              )}
              {/* (where it takes two lines, the second is 时间) */}
              {say.marked && <small>{say.whose.replace(/(?=时间$)/, "\u200b")}</small>}
            </span>
          </p>
          {long && !(past && own) && (
            <p class="ticket-hours ticket-hours-line" key={span} data-changed={moved.current}>
              {hours}
            </p>
          )}
          <WeatherLine as="p" weather={weather} soon={!begun && view.weatherSoon(settled.day)} />
          {say.call && <PlaceTimes at={say.elsewhere(settled.day, settled.part, settled.from, settled.to)} />}
          {/* (once it's over and there's a bill, that's what there is to know) */}
          {!say.call && !(past && own) && <SpotLine code={state.code} where={view.where} only={view.whereOnce} onAdd={g.host && !begun ? onSpot : undefined} />}
          {state.starts.length > 0 && !begun && (
            // (its times are kept as they were for the first one)
            <StartPoll time={(minutes) => say.clock(state.settled!.day, minutes)} arriving={!asked} times={state.starts} people={view.people} me={g.me} host={g.host} onVote={(starts) => (g.me ? void g.vote(starts) : onCome({ start: starts[0] }))} onSet={(at) => void g.act({ do: "start", at })} onChange={onStarts} />
          )}
          <button type="button" class="ticket-who" onClick={onPeople}>
            <Faces people={coming} tones={view.tones} most={6} mine={g.me?.id} freshOf={freshOf} />
            <span>
              {/* (from when it has begun, who had been free is over: a tap on them still says) */}
              {begun ? t("billPeople", { n: coming.length }) : glued((weekly ? turnout : reason)(tally, view.people, lang))}
              {!begun && weekly && view.away.length > 0 && <small>{awaySaid(view.away, lang)}</small>}
              {/* who was asked and hasn't said: "everyone" above is everyone who has. (Weeks on, they won't) */}
              {!begun && view.left > 0 && view.turn === 0 && <small>{view.waiting.length > 3 || view.waiting.length === 0 ? t("notSaidMany", { n: view.left }) : t("notSaid", { names: view.waiting.join(lang === "zh" ? "、" : ", ") })}</small>}
            </span>
          </button>
        </div>
      </div>

      {own && !own.lost && <Slip key={own.on.id} code={state.code} slip={own} onOpen={() => onBook(owes.length ? "settle" : undefined)} />}
      {before && !before.lost && <Slip key={before.on.id} code={state.code} slip={before} of={whenWas(before)} onOpen={() => onBook(before.sum?.owes.length ? "settle" : undefined)} />}

      <div class="set-acts">
        {asks && wide && comeToo}
        {begun ? (
          <>
            {own?.mine && own.lost && <p class="set-hint">{t("billLost")}</p>}
            <Acts all={acts} hint={hint} second={asks} />
            {everyWeek}
            {weeks}
          </>
        ) : (
          <AddToCalendar
            view={view}
            second={asks}
            beside={(!asks || g.host) && tell}
            under={
              <>
                {everyWeek}
                {weeks}
              </>
            }
            once={weekly && !g.host}
          />
        )}
      </div>

      {!past && <After view={view} host={g.host} onStarts={window && !begun ? onStarts : undefined} onTime={window ? onTime : undefined} onSpot={view.where && !say.call ? onSpot : undefined} onOff={weekly && !begun ? () => onOff(view.turn, true) : undefined} onReopen={view.behind ? undefined : () => void g.act({ do: "reopen" })} />}
      {children}
      {weather && <WeatherCredit />}
      {/* on a phone it's under the thumb, where every screen has its main button, however long the ticket */}
      {asks && !wide && <Foot class="foot-plain set-foot">{comeToo}</Foot>}
    </div>
  );
}

/** The first of them in ink across the whole width, `hint` under it; the others beside each other. `second`: something else on the page is the main thing to do. */
function Acts({ all, hint, second }: { all: (VNode | false)[]; hint: string | false; second: boolean }) {
  const [main, ...rest] = all.filter((it): it is VNode => !!it);
  if (!main) return null;
  return (
    <>
      <div class="set-main">
        {cloneElement(main, { class: `btn ${second ? "btn-white" : "btn-ink"} btn-block btn-lg` })}
        {hint && <p class="set-hint">{hint}</p>}
      </div>
      {rest.length > 0 && <div class="set-rest">{rest}</div>}
    </>
  );
}
