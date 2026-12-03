// The home page: make a gathering. A name, the days to ask about, and whether to ask by the half
// day or by the day. Nothing else: the link is ready in under a minute.
import { useMemo, useState } from "preact/hooks";
import { BASE } from "../../base";
import { addDays, dateLabel, dayLabel, daysSaid, MAX_DAYS, sayDays, vancouverDay, weekday } from "../../engine";
import type { Day, Grain } from "../../engine";
import { adoptKey, api, ApiFail, crews, newKey, recents, remember, type Crew } from "../api";
import { t, type Key } from "../i18n";
import { TopBar, useLang } from "./common";

const WEEK_ZH = ["一", "二", "三", "四", "五", "六", "日"];
const WEEK_EN = ["M", "T", "W", "T", "F", "S", "S"];
/** Days shown at first, how many more each time, and the furthest. */
const SPAN_START = 14;
const SPAN_STEP = 14;
const SPAN_MAX = 56;

export function Home() {
  const lang = useLang();
  const today = useMemo(() => vancouverDay(Date.now()), []);
  const [title, setTitle] = useState("");
  const [span, setSpan] = useState(SPAN_START);
  const [picked, setPicked] = useState<Set<Day>>(() => new Set(Array.from({ length: SPAN_START }, (_, i) => addDays(today, i))));
  const [grain, setGrain] = useState<Grain>("periods");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  const recent = useMemo(() => recents(), []);
  // the people of gatherings this phone hosted: one tap brings a list along (同一帮人再约)
  const crewList = useMemo(() => crews(), []);
  const [crew, setCrew] = useState<Crew | null>(null);

  // whole weeks, Monday first, from the week today is in to the week the last day is in
  const last = addDays(today, span - 1);
  const first = addDays(today, -((weekday(today) + 6) % 7));
  const cells: Day[] = [];
  for (let day = first; day <= addDays(last, (7 - weekday(last)) % 7); day = addDays(day, 1)) cells.push(day);

  // 一句话选日子: a title that names days ("下周末去徒步", "这周五或周六唱K", "12月20号前打羽毛球")
  // offers to ask about just those; they light up one after another when taken
  const ahead = useMemo(() => ({ days: Array.from({ length: SPAN_MAX }, (_, i) => addDays(today, i)), grain: "day" as const, today }), [today]);
  const named = useMemo(() => daysSaid(title, ahead), [title, ahead]);
  const offered = named.length > 0 && named.length <= MAX_DAYS && !(named.length === picked.size && named.every((day) => picked.has(day)));
  const [lit, setLit] = useState<ReadonlyMap<Day, number> | null>(null);
  const takeNamed = () => {
    const reach = Math.round((Date.parse(named[named.length - 1]) - Date.parse(today)) / 86_400_000) + 1;
    setSpan(Math.max(span, Math.min(SPAN_MAX, Math.ceil(reach / SPAN_STEP) * SPAN_STEP)));
    setPicked(new Set(named));
    setProblem(null);
    setLit(new Map(named.map((day, i) => [day, Math.min(480, i * 40)])));
    setTimeout(() => setLit(null), 1400);
  };

  const toggle = (day: Day) => {
    setProblem(null);
    setPicked((before) => {
      const next = new Set(before);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  };

  async function make(event: Event) {
    event.preventDefault();
    if (busy) return;
    const name = title.trim();
    if (!name) return setProblem("needTitle");
    if (picked.size < 1) return setProblem("needDays");
    if (picked.size > MAX_DAYS) return setProblem("tooManyDays");
    setBusy(true);
    setProblem(null);
    try {
      const key = newKey();
      const made = await api.create({ title: name, days: [...picked].sort(), grain }, key);
      adoptKey(made.code, key);
      remember({ code: made.code, title: made.state.title, mine: true, at: Date.now(), days: made.state.days, grain: made.state.grain });
      // the same people as before: their names are the new gathering's list (it can do without)
      if (crew) await api.host(made.code, { do: "edit", invited: crew.names }).catch(() => undefined);
      try {
        // shown once on the gathering's page, then forgotten
        sessionStorage.setItem(`when.fresh.${made.code}`, made.adminCode);
      } catch {
        // private mode: the admin code can't be shown; the phone that made it stays the host
      }
      location.assign(`${BASE}/${made.code}`);
    } catch (error) {
      setProblem(error instanceof ApiFail && error.code === "limit" ? "makeLimit" : "makeFailed");
      setBusy(false);
    }
  }

  return (
    <div class="page">
      <TopBar />
      <div class="hero">
        <h1>
          <span>{lang === "zh" ? "约时间" : "When Works"}</span>
          <small lang={lang === "zh" ? "en" : "zh-CN"}>{lang === "zh" ? "When Works" : "约时间"}</small>
        </h1>
        <p>{t("homeLine")}</p>
      </div>

      <form class="panel" onSubmit={make} noValidate>
        <h2 class="panel-title">{t("newTitle")}</h2>

        <label class="field">
          <span class="field-label">{t("titleLabel")}</span>
          <input
            type="text"
            name="title"
            value={title}
            maxLength={40}
            placeholder={t("titlePlaceholder")}
            autocomplete="off"
            enterkeyhint="done"
            onInput={(event) => (setTitle(event.currentTarget.value), setProblem(null))}
          />
        </label>
        {offered && (
          <div class="title-days" role="status">
            <span>{t("titleDays", { days: sayDays(named, ahead, lang) })}</span>
            <button type="button" class="link-btn" onClick={takeNamed}>
              {t("titleDaysPick")}
            </button>
          </div>
        )}

        <div class="field">
          <span class="field-label" id="days-label">
            {t("daysLabel")}
          </span>
          <p class="hint">{t("daysHint")}</p>
          <div class="cal" role="group" aria-labelledby="days-label">
            {(lang === "zh" ? WEEK_ZH : WEEK_EN).map((name, i) => (
              <span class="cal-head" key={`h${i}`} aria-hidden="true">
                {name}
              </span>
            ))}
            {cells.map((day) => {
              const out = day < today || day > last;
              const on = picked.has(day);
              const date = Number(day.slice(8, 10));
              return out ? (
                <span class="cal-gap" key={day} />
              ) : (
                <button
                  type="button"
                  class="cal-day"
                  key={day}
                  aria-pressed={on}
                  aria-label={dayLabel(day, lang)}
                  data-lit={lit?.has(day) ? "" : undefined}
                  style={lit?.has(day) ? { "--lit": `${lit.get(day)}ms` } : undefined}
                  onClick={() => toggle(day)}
                >
                  {(date === 1 || day === today) && <small>{lang === "zh" ? `${Number(day.slice(5, 7))}月` : dateLabel(day, "en").slice(0, 3)}</small>}
                  <b>{date}</b>
                </button>
              );
            })}
          </div>
          <div class="row-between">
            <span class="hint" aria-live="polite">
              {t("daysCount", { n: picked.size })}
            </span>
            {span < SPAN_MAX && (
              <button type="button" class="link-btn" onClick={() => setSpan(Math.min(SPAN_MAX, span + SPAN_STEP))}>
                {t("moreDays")}
              </button>
            )}
          </div>
        </div>

        <div class="field">
          <span class="field-label" id="grain-label">
            {t("grainLabel")}
          </span>
          <div class="choice" role="group" aria-labelledby="grain-label">
            <button type="button" aria-pressed={grain === "periods"} onClick={() => setGrain("periods")}>
              <b>{t("grainPeriods")}</b>
              <small>{t("grainPeriodsSub")}</small>
            </button>
            <button type="button" aria-pressed={grain === "day"} onClick={() => setGrain("day")}>
              <b>{t("grainDay")}</b>
              <small>{t("grainDaySub")}</small>
            </button>
          </div>
        </div>

        {crewList.length > 0 && (
          <div class="field">
            <span class="field-label" id="crew-label">
              {t("invitedTitle")}
            </span>
            <div class="quick" role="group" aria-labelledby="crew-label">
              <button type="button" aria-pressed={!crew} onClick={() => setCrew(null)}>
                {t("crewNone")}
              </button>
              {crewList.map((c) => (
                <button key={c.code} type="button" aria-pressed={crew?.code === c.code} onClick={() => setCrew(c)}>
                  {t("crewChip", { title: c.title, n: c.names.length })}
                </button>
              ))}
            </div>
            <p class="hint" aria-live="polite">
              {crew ? crew.names.join(lang === "zh" ? "、" : ", ") : t("crewHint")}
            </p>
          </div>
        )}

        {problem && (
          <p class="problem" role="alert">
            {t(problem)}
          </p>
        )}
        <button type="submit" class="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy ? t("making") : t("make")}
        </button>
      </form>

      {recent.length > 0 && (
        <section class="panel">
          <h2 class="panel-title">{t("recentTitle")}</h2>
          <ul class="recent">
            {recent.map((r) => (
              <li key={r.code}>
                <a href={`${BASE}/${r.code}`}>
                  <span>{r.title}</span>
                  {r.mine && <small>{t("recentMine")}</small>}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p class="foot">{t("footNote")}</p>
    </div>
  );
}
