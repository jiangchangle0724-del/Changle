// The home page: make a gathering without typing a word. Turn the table to what it's for, put
// plates on the days (this weekend has them already), and send it to friends. The title can be
// written over, and a title that names days ("下周六火锅") puts the plates there by itself. Whoever
// comes from the world clock with its cities makes a call between places (engine/call.ts) here.
import { ChevronDown, Globe, Pencil, Settings2 } from "lucide-preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { ACTIVITIES, activityOf, activityTitle, addDays, calendarWeeks, CALL_ACTIVITIES, callDays, CITY_BY_ID, cleanPlaces, dateLabel, dayLabel, dayPicks, daysBetween, daysSaid, everyoneIn, MAX_AHEAD, MAX_DAYS, pickOf, setDay, vancouverDay } from "../../engine";
import type { Activity, Day, DayPick, EventState, Grain, Lang } from "../../engine";
import { adoptKey, api, ApiFail, crews, forget, keepAdminCode, newKey, recents, remember, type Crew, type Recent } from "../api";
import { tap } from "../carry";
import { t, type Key } from "../i18n";
import { track } from "../track";
import { Sheet, TopBar, useLang } from "./common";
import { Plate } from "./Plate";
import { Wheel } from "./Wheel";

const WEEK = { zh: ["一", "二", "三", "四", "五", "六", "日"], en: ["M", "T", "W", "T", "F", "S", "S"] } as const;
const PICK_WORD = { days: "pickDays", weekend: "pickWeekend", nextWeekend: "pickNext", weekendAfter: "pickAfter", twoWeeks: "pickTwo" } as const;
/** How far ahead the calendar shows at first, and how much more each time. */
const AHEAD = 11;
const MORE = 14;
/** As far as it has to go for these days to be on it, in whole weeks. */
const aheadFor = (today: Day, days: readonly Day[]): number => {
  const beyond = daysBetween(today, days[days.length - 1] ?? today) - AHEAD;
  return beyond > 0 ? Math.min(MAX_AHEAD, AHEAD + Math.ceil(beyond / 7) * 7) : AHEAD;
};
/** How many of the gatherings on this phone are looked up again as the page opens. */
const LOOK = 5;
/** For this many days after it, somebody may still say what it came to (算账). */
const BILL_DAYS = 7;

/** The gathering this one is made again from: a link from an old one's page ("?again=<code>"), as this phone remembers it. */
function again(): { title: string; crew: Crew | null; places?: string[] } | null {
  const code = new URLSearchParams(location.search).get("again");
  if (!code) return null;
  history.replaceState(history.state, "", location.pathname);
  const old = recents().find((r) => r.code === code);
  return old ? { title: old.title, crew: crews().find((c) => c.code === code) ?? null, places: old.places } : null;
}

/** What the world clock hands over: its cities, and the time it found when all of them are awake ("?c=vancouver,china&t=20261227T0200Z"). The days start from that one. */
function fromClock(today: Day): { places: string[]; first: Day } | null {
  const query = new URLSearchParams(location.search);
  const places = cleanPlaces(query.get("c")?.split(","));
  if (places.length === 0) return null;
  const [, date = "", time = ""] = /^(\d{8})T(\d{4})Z$/.exec(query.get("t") ?? "") ?? [];
  const at = Date.parse(`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}T${time.slice(0, 2)}:${time.slice(2)}Z`);
  const first = Number.isNaN(at) ? today : vancouverDay(at);
  // (an address kept from last week, or one that somebody wrote: from today)
  return { places, first: first >= today && daysBetween(today, first) < MAX_AHEAD - 7 ? first : today };
}

/**
 * The gatherings on this phone, and how the ones without a time yet stand now: whoever made one
 * sees from here that more have filled in, or that it can be set. And the ones just over: whoever was
 * there sees that the bill is in.
 */
function useRecents(today: Day, onBack: () => void): { recent: Recent[]; now: Readonly<Record<string, EventState>> } {
  const [recent, setRecent] = useState(recents);
  const [now, setNow] = useState<Readonly<Record<string, EventState>>>({});
  useEffect(() => {
    const look = () => {
      const list = recents();
      setRecent(list);
      const open = list.filter((r) => (r.settled ? !r.bill && !r.places && r.settled <= today && r.settled >= addDays(today, -BILL_DAYS) : !r.days?.length || r.days[r.days.length - 1] >= today));
      for (const { code } of open.slice(0, LOOK))
        api.get(code).then(
          ({ state }) => setNow((before) => ({ ...before, [code]: state })),
          // gone after its 60 days; anything else, and the line under it stays as it was
          (error) => error instanceof ApiFail && error.status === 404 && (forget(code), setRecent(recents())),
        );
    };
    look();
    // back from one of them with the page as it was left: it has been looked at since
    const back = (e: PageTransitionEvent) => e.persisted && (onBack(), look());
    addEventListener("pageshow", back);
    return () => removeEventListener("pageshow", back);
  }, []);
  return { recent, now };
}
/** The line under one of them; `news`: something this phone hasn't seen yet, or the host's to do. */
function standing(r: Recent, state: EventState | undefined, today: Day, lang: Lang): { text: string; news: boolean } {
  const settled = state ? setDay(state) : r.settled;
  if (settled && state?.ledger && state.ledger.at !== r.bill) return { text: t("recentBill"), news: true };
  if (settled && settled < today) return { text: t("settledPast"), news: false };
  if (settled) return { text: t("recentSet", { day: dateLabel(settled, lang) }), news: !r.settled };
  const n = state?.people.length ?? 0;
  if (!state || n < 2) return { text: t(r.mine ? "recentMine" : "recentAsked"), news: false };
  if (everyoneIn(state, state.people)) return { text: t(r.mine ? "recentReady" : "allIn"), news: r.mine };
  const more = n - (r.n ?? n);
  return more > 0 ? { text: t("recentMore", { n: more }), news: true } : { text: t("answered", { n }), news: false };
}

export function Home() {
  const lang = useLang();
  const today = useMemo(() => vancouverDay(Date.now()), []);
  const [before] = useState(again);
  // a call between places: the cities the world clock brought, or the old gathering's
  const [clock] = useState(() => fromClock(today));
  const places = clock?.places ?? before?.places ?? null;
  const picks = useMemo<DayPick[]>(() => (places ? [{ kind: "days", days: callDays(places, clock?.first ?? today) }, ...dayPicks(today).slice(0, 2)] : dayPicks(today)), [today]);
  const dishes = places ? CALL_ACTIVITIES : ACTIVITIES;
  const [activity, setActivity] = useState<Activity>(() => (before ? activityOf(before.title) : dishes[0]));
  // the words over the dish's own; null while the dish says it
  const [typed, setTyped] = useState<string | null>(before?.title ?? null);
  const title = typed ?? activityTitle(activity, lang);
  const [picked, setPicked] = useState<ReadonlySet<Day>>(() => new Set(picks[0].days));
  // the days are as the host put them: a title that names others only offers them then
  const touched = useRef(false);
  const [ahead, setAhead] = useState(() => aheadFor(today, picks[0].days));
  const [grain, setGrain] = useState<Grain>("periods");
  const [crew, setCrew] = useState<Crew | null>(before?.crew ?? null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  // (it was left as the gathering's page was opening: another can be made)
  const { recent, now } = useRecents(today, () => (setBusy(false), tap(null)));
  const crewList = useMemo(() => crews(), []);
  const field = useRef<HTMLInputElement>(null);
  const weeks = useMemo(() => calendarWeeks(today, ahead), [today, ahead]);
  const last = addDays(today, MAX_AHEAD);
  const pick = pickOf(picks, picked);

  const choose = (days: readonly Day[], byHand = true) => {
    if (byHand) touched.current = true;
    setProblem(null);
    setPicked(new Set(days));
    setAhead(Math.max(ahead, aheadFor(today, days)));
  };

  // 一句话选日子: a title that names days puts the plates there, until the host has moved them;
  // after that it offers to
  const ctx = useMemo(() => ({ days: Array.from({ length: MAX_AHEAD + 1 }, (_, i) => addDays(today, i)), grain: "day" as const, today }), [today]);
  const named = useMemo(() => (typed ? daysSaid(typed, ctx).slice(0, MAX_DAYS) : []), [typed, ctx]);
  const offered = named.length > 0 && !(named.length === picked.size && named.every((day) => picked.has(day)));
  useEffect(() => {
    if (!offered || touched.current) return;
    const timer = setTimeout(() => choose(named, false), 350);
    return () => clearTimeout(timer);
  }, [named.join()]);

  /** A dish came to the front: it writes the title. The pencil asks for one. */
  const onPick = (next: Activity, tapped: boolean) => {
    setProblem(null);
    // the dish in front, tapped: its words are what's to change
    if (tapped && (next === "own" || next === activity)) field.current?.focus();
    if (next === activity) return;
    setActivity(next);
    setTyped(next === "own" ? "" : null);
  };
  const write = (words: string) => {
    setProblem(null);
    setTyped(words);
    // the dish follows the words; words the table doesn't know bring the pencil round
    setActivity(activityOf(words));
  };

  // ---------- plates on days: a tap puts one down or takes it up, a swipe does the same to every day it passes ----------
  const cal = useRef<HTMLDivElement>(null);
  const sweep = useRef<{ id: number; x: number; y: number; on: boolean; from: Day; base: ReadonlySet<Day>; moved: boolean } | null>(null);
  const noClick = useRef(0);
  const dayAt = (x: number, y: number): Day | null => (document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day]")?.dataset.day as Day | undefined) ?? null;
  const down = (e: PointerEvent) => {
    const day = (e.target as Element).closest<HTMLElement>("[data-day]")?.dataset.day as Day | undefined;
    if (!day || (e.pointerType === "mouse" && e.button !== 0)) return;
    sweep.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: !picked.has(day), from: day, base: picked, moved: false };
  };
  const move = (e: PointerEvent) => {
    const now = sweep.current;
    if (!now || e.pointerId !== now.id) return;
    if (!now.moved && Math.abs(e.clientX - now.x) < 10) return;
    const day = dayAt(e.clientX, e.clientY);
    if (!day || (!now.moved && day === now.from)) return;
    if (!now.moved) {
      now.moved = true;
      cal.current?.setPointerCapture(e.pointerId);
    }
    const [a, b] = [now.from, day].sort();
    const next = new Set(now.base);
    for (let d = a; d <= b; d = addDays(d, 1)) if (d >= today && d <= last) now.on ? next.add(d) : next.delete(d);
    touched.current = true;
    setProblem(null);
    setPicked(next);
  };
  const up = () => {
    if (sweep.current?.moved) noClick.current = performance.now();
    sweep.current = null;
  };
  const toggle = (day: Day) => {
    if (performance.now() - noClick.current < 60) return;
    touched.current = true;
    setProblem(null);
    const next = new Set(picked);
    if (next.has(day)) next.delete(day);
    else next.add(day);
    setPicked(next);
  };

  async function make(event: Event) {
    event.preventDefault();
    if (busy) return;
    const name = title.trim();
    if (!name) return (setProblem("needTitle"), field.current?.focus());
    if (picked.size < 1) return setProblem("needDays");
    if (picked.size > MAX_DAYS) return setProblem("tooManyDays");
    setBusy(true);
    setProblem(null);
    tap(null);
    try {
      const key = newKey();
      const made = await api.create({ title: name, days: [...picked].sort(), grain, ...(places ? { places } : {}) }, key);
      adoptKey(made.code, key);
      keepAdminCode(made.code, made.adminCode);
      remember({ code: made.code, title: made.state.title, mine: true, at: Date.now(), days: made.state.days, grain: made.state.grain, seat: false, places: made.state.places });
      track(before || crew ? "again" : "start");
      // the same people as before: their names are the new gathering's list (it can do without)
      if (crew) await api.host(made.code, { do: "edit", invited: crew.names }).catch(() => undefined);
      try {
        // its page opens with "send it to friends"
        sessionStorage.setItem(`when.fresh.${made.code}`, "1");
      } catch {
        // private mode: that sheet is one tap away there
      }
      location.assign(`${BASE}/${made.code}`);
    } catch (error) {
      setProblem(error instanceof ApiFail && error.code === "limit" ? "makeLimit" : "makeFailed");
      setBusy(false);
    }
  }

  const long = [...title].reduce((sum, ch) => sum + ((ch.codePointAt(0) ?? 0) >= 0x2e80 ? 2 : 1.1), 0);
  return (
    <form class="page home" data-been={recent.length > 0 ? "" : undefined} onSubmit={make} noValidate>
      <TopBar title={t("brand")} back="/tools" backLabel={t("toHall")} hall />
      {recent.length > 0 && (
        <nav class="mine" aria-label={t("recentTitle")}>
          <ul>
            {recent.map((r) => {
              const { text, news } = standing(r, now[r.code], today, lang);
              return (
                <li key={r.code}>
                  <a href={`${BASE}/${r.code}`} data-news={news ? "" : undefined} onClick={(e) => tap(e.currentTarget)}>
                    <Plate activity={activityOf(r.title)} size={40} />
                    <span>
                      <b>{r.title}</b>
                      <small>{text}</small>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
      <div class="home-turn" data-offer={offered && touched.current ? "" : undefined}>
        <h1 class="home-ask">{t(places ? "callAsk" : "homeAsk")}</h1>
        <Wheel dishes={dishes} at={activity} onPick={onPick} lift={busy} />
        <div class="home-name">
          <label class="what" data-long={long > 30 ? "3" : long > 20 ? "2" : long > 13 ? "1" : undefined}>
            <span class="sr-only">{t("titleLabel")}</span>
            <span class="what-size" aria-hidden="true">
              {title || t("titlePlaceholder")}
            </span>
            <input
              ref={field}
              type="text"
              name="title"
              size={1}
              value={title}
              maxLength={40}
              placeholder={t("titlePlaceholder")}
              autocomplete="off"
              enterkeyhint="done"
              aria-invalid={problem === "needTitle"}
              onInput={(e) => write(e.currentTarget.value)}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), e.currentTarget.blur())}
            />
            <Pencil size={22} strokeWidth={2.4} aria-hidden="true" focusable="false" />
          </label>
          {offered && touched.current && (
            <button type="button" class="chip home-offer" onClick={() => choose(named)}>
              {t("titleDaysPick")}
            </button>
          )}
        </div>
      </div>
      <div class="home-table">
        <h2 class="home-when">{t("daysLabel")}</h2>
        <div class="picks" role="group" aria-label={t("daysLabel")}>
          {picks.map((x) => (
            <button key={x.kind} type="button" class="pick" aria-pressed={pick === x} onClick={() => choose(x.days)}>
              {/* (a time found further on: which days those are, wherever the calendar has them) */}
              {x.kind === "days" && daysBetween(today, x.days[0]) > 2 ? t("pickFrom", { day: dateLabel(x.days[0], lang) }) : t(PICK_WORD[x.kind])}
            </button>
          ))}
        </div>
        <div class="cal" ref={cal} role="group" aria-label={t("daysLabel")} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {WEEK[lang].map((name, i) => (
            <span class="cal-head" key={`h${i}`} aria-hidden="true">
              {name}
            </span>
          ))}
          {weeks.flat().map((day, i) => {
            if (day < today || day > last) return <span class="cal-gap" key={day} />;
            const date = Number(day.slice(8, 10));
            return (
              <button type="button" class="cal-day" key={day} data-day={day} data-today={day === today ? "" : undefined} aria-pressed={picked.has(day)} aria-label={day === today ? `${t("todayShort")}, ${dayLabel(day, lang)}` : dayLabel(day, lang)} style={{ "--i": String(i % 7) }} onClick={() => toggle(day)}>
                <b aria-hidden="true">{date}</b>
                {(day === today || date === 1) && <small aria-hidden="true">{day === today ? t("todayShort") : lang === "zh" ? `${Number(day.slice(5, 7))}月` : dateLabel(day, "en").slice(0, 3)}</small>}
              </button>
            );
          })}
        </div>
        <p class="sr-only" aria-live="polite">
          {t("daysCount", { n: picked.size })}
        </p>
        <div class="home-more">
          {ahead < MAX_AHEAD && (
            <button type="button" class="chip" onClick={() => setAhead(Math.min(MAX_AHEAD, ahead + MORE))}>
              <ChevronDown size={18} strokeWidth={2.4} aria-hidden="true" focusable="false" />
              {t("moreDays")}
            </button>
          )}
          {(!places || crewList.length > 0) && (
            <button type="button" class="chip" onClick={() => setMore(true)} data-on={crew || grain === "day" ? "" : undefined}>
              <Settings2 size={18} strokeWidth={2.2} aria-hidden="true" focusable="false" />
              {crew ? t("crewOn", { n: crew.names.length }) : grain === "day" ? t("grainDay") : t("moreChoices")}
            </button>
          )}
        </div>
      </div>
      <div class="home-go">
        {/* how it goes, for someone who hasn't been here before; the others have the room for their days */}
        {places ? (
          <p class="home-places">
            <Globe size={18} strokeWidth={2.4} aria-hidden="true" focusable="false" />
            <span>
              <b>{placeNames(places, lang)}</b>
              <small>{t("callOwn")}</small>
            </span>
          </p>
        ) : recent.length === 0 && (
          <ol class="steps" aria-label={t("stepsLabel")}>
            <li aria-current="step">{t("step1")}</li>
            <li>{t("step2")}</li>
            <li>{t("step3")}</li>
          </ol>
        )}
        {problem && (
          <p class="problem" role="alert">
            {t(problem)}
          </p>
        )}
        <button type="submit" class="btn btn-ink btn-block btn-xl" disabled={busy} aria-busy={busy}>
          {t(busy ? "making" : "make")}
        </button>
        <p class="fine">{t("footNote")}</p>
      </div>
      {more && <MoreSheet call={!!places} grain={grain} onGrain={setGrain} crews={crewList} crew={crew} onCrew={setCrew} onClose={() => setMore(false)} />}
    </form>
  );
}

/** "温哥华、中国、多伦多", and past three of them how many there are. */
function placeNames(places: readonly string[], lang: Lang): string {
  const names = places.map((id) => CITY_BY_ID[id][lang]);
  const few = names.slice(0, names.length > 4 ? 3 : 4).join(lang === "zh" ? "、" : ", ");
  return names.length > 4 ? t("callPlaces", { names: few, n: names.length }) : few;
}

/** What most gatherings never need: asking by the whole day (a call is asked by the hour), and the same people as last time. */
function MoreSheet({ call, grain, onGrain, crews: list, crew, onCrew, onClose }: { call: boolean; grain: Grain; onGrain: (grain: Grain) => void; crews: Crew[]; crew: Crew | null; onCrew: (crew: Crew | null) => void; onClose: () => void }) {
  const lang = useLang();
  return (
    <Sheet
      title={t("moreChoices")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-ink btn-block btn-lg" onClick={onClose}>
          {t("timeDone")}
        </button>
      }
    >
      {!call && (
        <>
          <h3 class="list-title" id="grain-label">
            {t("grainLabel")}
          </h3>
          <div class="choice" role="group" aria-labelledby="grain-label">
            {(
              [
                ["periods", "grainPeriods", "grainPeriodsSub"],
                ["day", "grainDay", "grainDaySub"],
              ] as const
            ).map(([value, name, sub]) => (
              <button key={value} type="button" aria-pressed={grain === value} onClick={() => onGrain(value)}>
                <b>{t(name)}</b>
                <small>{t(sub)}</small>
              </button>
            ))}
          </div>
        </>
      )}
      {list.length > 0 && (
        <>
          <h3 class="list-title" id="crew-label">
            {t("crewLabel")}
          </h3>
          <div class="chips" role="group" aria-labelledby="crew-label">
            <button type="button" class="chip" aria-pressed={!crew} onClick={() => onCrew(null)}>
              {t("crewNone")}
            </button>
            {list.map((c) => (
              <button key={c.code} type="button" class="chip" aria-pressed={crew?.code === c.code} onClick={() => onCrew(c)}>
                {t("crewChip", { title: c.title, n: c.names.length })}
              </button>
            ))}
          </div>
          <p class="hint" aria-live="polite">
            {crew ? crew.names.join(lang === "zh" ? "、" : ", ") : t("crewHint")}
          </p>
        </>
      )}
    </Sheet>
  );
}
