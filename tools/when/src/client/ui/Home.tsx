// The home page: make a gathering without typing a word. Turn the table to what it's for, put
// plates on the days (this weekend has them already), and send it to friends. The title can be
// written over, and a title that names days ("下周六火锅") puts the plates there by itself.
import { ChevronDown, Pencil, Settings2 } from "lucide-preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { BASE } from "../../base";
import { activityOf, activityTitle, addDays, calendarWeeks, dateLabel, dayLabel, dayPicks, daysBetween, daysSaid, everyoneIn, MAX_AHEAD, MAX_DAYS, pickOf, vancouverDay } from "../../engine";
import type { Activity, Day, EventState, Grain, Lang } from "../../engine";
import type { Snapshot } from "../../room/protocol";
import { adoptKey, api, ApiFail, crews, forget, keepAdminCode, newKey, recents, remember, type Crew, type Recent } from "../api";
import { bring, tap } from "../carry";
import { t, type Key } from "../i18n";
import { track } from "../track";
import { Sheet, TopBar, useLang } from "./common";
import { Plate } from "./Plate";
import { Wheel } from "./Wheel";

const WEEK = { zh: ["一", "二", "三", "四", "五", "六", "日"], en: ["M", "T", "W", "T", "F", "S", "S"] } as const;
const PICK_WORD = { weekend: "pickWeekend", nextWeekend: "pickNext", weekendAfter: "pickAfter", twoWeeks: "pickTwo" } as const;
/** How far ahead the calendar shows at first, and how much more each time. */
const AHEAD = 11;
const MORE = 14;
/** How many of the gatherings on this phone are looked up again as the page opens. */
const LOOK = 5;
/** The longest a gathering tapped in the list waits here for what its page will show, before that page opens without it. */
const WAIT_MS = 500;

/** The gathering this one is made again from: a link from an old one's page ("?again=<code>"), as this phone remembers it. */
function again(): { title: string; crew: Crew | null } | null {
  const code = new URLSearchParams(location.search).get("again");
  if (!code) return null;
  history.replaceState(history.state, "", location.pathname);
  const old = recents().find((r) => r.code === code);
  return old ? { title: old.title, crew: crews().find((c) => c.code === code) ?? null } : null;
}

/**
 * The gatherings on this phone, and how the ones without a time yet stand now: whoever made one
 * sees from here that more have filled in, or that it can be set.
 */
function useRecents(today: Day, onBack: () => void): { recent: Recent[]; now: Readonly<Record<string, Snapshot>>; ask: (code: string) => Promise<Snapshot | null> } {
  const [recent, setRecent] = useState(recents);
  const [now, setNow] = useState<Readonly<Record<string, Snapshot>>>({});
  const asked = useRef(new Map<string, Promise<Snapshot | null>>());
  /** How one stands, asked once each time this page is come to. */
  const ask = (code: string) => {
    const answer =
      asked.current.get(code) ??
      api.get(code).then(
        (snap) => (setNow((before) => ({ ...before, [code]: snap })), snap),
        (error) => {
          // gone after its 60 days; anything else, and the line under it stays as it was
          if (error instanceof ApiFail && error.status === 404) forget(code), setRecent(recents());
          else asked.current.delete(code);
          return null;
        },
      );
    asked.current.set(code, answer);
    return answer;
  };
  useEffect(() => {
    const look = () => {
      const list = recents();
      setRecent(list);
      asked.current.clear();
      const open = list.filter((r) => !r.settled && (!r.days?.length || r.days[r.days.length - 1] >= today));
      for (const { code } of open.slice(0, LOOK)) void ask(code);
    };
    look();
    // back from one of them with the page as it was left: it has been looked at since
    const back = (e: PageTransitionEvent) => e.persisted && (onBack(), look());
    addEventListener("pageshow", back);
    return () => removeEventListener("pageshow", back);
  }, []);
  return { recent, now, ask };
}
/** The line under one of them; `news`: something this phone hasn't seen yet, or the host's to do. */
function standing(r: Recent, state: EventState | undefined, lang: Lang): { text: string; news: boolean } {
  const settled = state ? state.settled?.day : r.settled;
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
  const picks = useMemo(() => dayPicks(today), [today]);
  const [before] = useState(again);
  const [activity, setActivity] = useState<Activity>(() => (before ? activityOf(before.title) : "hotpot"));
  // the words over the dish's own; null while the dish says it
  const [typed, setTyped] = useState<string | null>(before?.title ?? null);
  const title = typed ?? activityTitle(activity, lang);
  const [picked, setPicked] = useState<ReadonlySet<Day>>(() => new Set(picks[0].days));
  // the days are as the host put them: a title that names others only offers them then
  const touched = useRef(false);
  const [ahead, setAhead] = useState(AHEAD);
  const [grain, setGrain] = useState<Grain>("periods");
  const [crew, setCrew] = useState<Crew | null>(before?.crew ?? null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  // (it was left as the gathering's page was opening: another can be made)
  const { recent, now, ask } = useRecents(today, () => (setBusy(false), tap(null)));
  /** One of them tapped: what its page will ask for is asked for here, while the finger is still on it, so it is whole when it comes. */
  const open = (e: MouseEvent & { currentTarget: HTMLAnchorElement }, code: string) => {
    const link = e.currentTarget;
    tap(link);
    if (now[code]) return bring(code, now[code]);
    // (in a new tab it goes its own way)
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    link.setAttribute("data-lift", "");
    void Promise.race([ask(code), new Promise<null>((late) => setTimeout(late, WAIT_MS, null))]).then((snap) => {
      if (snap) bring(code, snap);
      location.assign(link.href);
    });
  };
  const crewList = useMemo(() => crews(), []);
  const field = useRef<HTMLInputElement>(null);
  const weeks = useMemo(() => calendarWeeks(today, ahead), [today, ahead]);
  const last = addDays(today, MAX_AHEAD);
  const pick = pickOf(picks, picked);

  const choose = (days: readonly Day[], byHand = true) => {
    if (byHand) touched.current = true;
    setProblem(null);
    setPicked(new Set(days));
    const reach = daysBetween(today, days[days.length - 1] ?? today);
    if (reach > ahead) setAhead(Math.min(MAX_AHEAD, AHEAD + Math.ceil((reach - AHEAD) / 7) * 7));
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
      const made = await api.create({ title: name, days: [...picked].sort(), grain }, key);
      adoptKey(made.code, key);
      keepAdminCode(made.code, made.adminCode);
      remember({ code: made.code, title: made.state.title, mine: true, at: Date.now(), days: made.state.days, grain: made.state.grain });
      track(before || crew ? "again" : "start");
      // the same people as before: their names are the new gathering's list (it can do without)
      const { state } = (crew && (await api.host(made.code, { do: "edit", invited: crew.names }).catch(() => undefined))) || made;
      bring(made.code, { state, host: true, me: null, here: { at: 0, ids: [], others: 0, host: false } });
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
    <form class="page home" onSubmit={make} noValidate>
      <TopBar title={t("brand")} back="/tools" backLabel={t("backToTools")} />
      {recent.length > 0 && (
        <nav class="mine" aria-label={t("recentTitle")}>
          <ul>
            {recent.map((r) => {
              const { text, news } = standing(r, now[r.code]?.state, lang);
              return (
                <li key={r.code}>
                  <a href={`${BASE}/${r.code}`} data-news={news ? "" : undefined} onPointerDown={() => void ask(r.code)} onClick={(e) => open(e, r.code)}>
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
        <h1 class="home-ask">{t("homeAsk")}</h1>
        <Wheel at={activity} onPick={onPick} lift={busy} />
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
              {t(PICK_WORD[x.kind])}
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
          <button type="button" class="chip" onClick={() => setMore(true)} data-on={crew || grain === "day" ? "" : undefined}>
            <Settings2 size={18} strokeWidth={2.2} aria-hidden="true" focusable="false" />
            {crew ? t("crewOn", { n: crew.names.length }) : grain === "day" ? t("grainDay") : t("moreChoices")}
          </button>
        </div>
      </div>
      <div class="home-go">
        <ol class="steps" aria-label={t("stepsLabel")}>
          <li aria-current="step">{t("step1")}</li>
          <li>{t("step2")}</li>
          <li>{t("step3")}</li>
        </ol>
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
      {more && <MoreSheet grain={grain} onGrain={setGrain} crews={crewList} crew={crew} onCrew={setCrew} onClose={() => setMore(false)} />}
    </form>
  );
}

/** What most gatherings never need: asking by the whole day, and the same people as last time. */
function MoreSheet({ grain, onGrain, crews: list, crew, onCrew, onClose }: { grain: Grain; onGrain: (grain: Grain) => void; crews: Crew[]; crew: Crew | null; onCrew: (crew: Crew | null) => void; onClose: () => void }) {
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
