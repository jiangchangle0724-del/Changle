// 今日一关, on one phone (Steve, 2026-12-22: "关卡太少了"; room/daily.ts): a level a day, the same for everyone. Its page
// (the place, what it asks, this week's days, how quick you've been), the time running while it's on, what a go came
// to, and sending it on: a friend opens the link on the same level, with your time to beat (room/challenge.ts). What the
// phone keeps: client/today.ts.
import { useEffect, useRef, useState } from "preact/hooks";
import { seconds, type Challenge } from "../../room/challenge";
import { dailyAt, dayOf, dayStart } from "../../room/daily";
import { levelAt } from "../../room/levels";
import type { ClientMsg, GameView, LevelView, RoomView } from "../../room/protocol";
import { art } from "../base";
import { copyText } from "../copy";
import { inWeChat } from "../device";
import { t } from "../i18n";
import { dayDate, dayParts, hintFor, rivalsOf } from "../levels";
import { wallNow } from "../now";
import { usePlacesAhead } from "../placeFiles";
import { reducedNow, savedName } from "../prefs";
import { say } from "../sound";
import { challengeLink, recordOf, streakOf, weekOf, type DayRecord, type Days } from "../today";
import { trackToday } from "../track";
import { preloadArena } from "./Arena";
import { clauses, Icon } from "./chrome";
import { Dango } from "./Dango";
import { bits, GoalList, howOf, Star, STAMPED_MS, StarList, Twists, useStamps } from "./Levels";
import { ModeFilm } from "./ModeCard";
import { PLAY_ICON, PLAY_NAME } from "./modes";
import { clockText } from "./Play";
import { Mine } from "./Result";

/** 今日一关, or the one of another day */
const dayName = (day: number, today: number): string => (day === today ? t("today") : t("dayLevel", { date: dayDate(day) }));
/** two times are told apart by the tenths they're said in */
const tenths = (ms: number): number => Math.floor(ms / 100);

/** The day it is, for as long as the page is open (a new one begins at midnight in Vancouver), and how long till the next. */
function useDay(): { today: number; left: string } {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(timer);
  }, []);
  const today = dayOf(now);
  const minutes = Math.max(1, Math.ceil((dayStart(today + 1) - now) / 60_000));
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return { today, left: t(!h ? "todayNewSoon" : m ? "todayNew" : "todayNewHours", { h, m }) };
}

/** how long a word about the link stays */
const SAID_MS = 6_000;

/** Sends a day's level on: the phone's own share sheet, or its link copied (in WeChat the page becomes it too, for its ··· menu). */
function useSend(day: number, record: DayRecord): { send: () => void; said: string | null } {
  const [said, setSaid] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const send = async () => {
    const link = challengeLink({ day, ms: record.ms, stars: record.stars, name: savedName() });
    const url = `${location.origin}${link}`;
    // (plain spaces: it's going into someone else's app)
    const text = t("todayText", { date: dayDate(day), stars: "⭐".repeat(bits(record.stars).filter(Boolean).length), s: seconds(record.ms) }).replace(/\u00a0/g, " ");
    const weChat = inWeChat();
    if (!weChat && typeof navigator.share === "function") {
      try {
        await navigator.share({ text, url });
        trackToday("share");
      } catch {
        // (closed the share sheet)
      }
      return;
    }
    if (weChat) {
      history.replaceState(history.state, "", link);
      document.title = text;
    }
    await copyText(`${text} ${url}`);
    trackToday("share");
    setSaid(t(weChat ? "todayWeChat" : "todayCopied"));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaid(null), SAID_MS);
  };
  return { send: () => void send(), said };
}

/** Seven days, each a disc: got through (lit; all three stars, with a ring), tried, not yet, or still to come. One that's been can be played, too. */
function Week(props: { days: Days; today: number; day: number; onDay: (day: number) => void }) {
  const { days, today, day } = props;
  return (
    <section class="week" aria-label={t("todayWeek")}>
      <ol>
        {weekOf(today).map((one) => {
          const { ms, stars, goes } = recordOf(days, one);
          const got = bits(stars).filter(Boolean).length;
          const state = one > today ? "is-ahead" : ms ? (got === 3 ? "is-through is-all" : "is-through") : goes ? "is-tried" : "is-open";
          const said = t(one > today ? "todayAhead" : ms ? "todayDone" : "todayNone", { s: seconds(ms) });
          return (
            <li key={one}>
              <button type="button" class={`${state}${one === today ? " is-today" : ""}`} aria-pressed={one === day} disabled={one > today} aria-label={`${dayDate(one)}: ${said}`} onClick={() => props.onDay(one)}>
                <i>{ms ? <Star on size={20} /> : <b class="tabular">{dayParts(one).d}</b>}</i>
                <small>{one === today ? t("todayShort") : dayParts(one).weekday}</small>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** A friend's time to beat; or, with a time of your own (`ms`), how the two stand. */
function Dare(props: { dare: Challenge; ms: number }) {
  const { dare, ms } = props;
  const name = dare.name || t("todayFriend");
  const ahead = tenths(dare.ms) - tenths(ms);
  const won = ms > 0 && ahead > 0;
  const off = seconds(Math.abs(ahead) * 100);
  return (
    <p class={`dare${won ? " is-won" : ""}`}>
      <Dango seat={1} mood={!ms ? "sly" : won ? "dizzy" : "happy"} />
      <span>{!ms ? t("todayDare", { name, s: seconds(dare.ms) }) : won ? t("todayBeat", { name, s: off }) : ahead === 0 ? t("todayTie", { name }) : t("todayBehind", { name, a: seconds(dare.ms), s: off })}</span>
    </p>
  );
}

export function TodayPage(props: { days: Days; dare: Challenge | null; onGo: (day: number) => void }) {
  const { days, dare, onGo } = props;
  const { today, left } = useDay();
  // (a friend's from yesterday opens on yesterday's: it's that one they dared you to)
  const [asked, setAsked] = useState<number | null>(dare && dare.day !== today ? dare.day : null);
  const day = asked ?? today;
  const spec = dailyAt(day);
  const how = howOf(spec);
  const record = recordOf(days, day);
  const { send, said } = useSend(day, record);
  const running = streakOf(days, today);
  const parts = dayParts(day);
  // (what a chat shows when the browser's own menu sends the page)
  useEffect(() => {
    const before = document.title;
    document.title = `${t("today")} · ${t("title")}`;
    return () => void (document.title = before);
  }, []);
  // (the arena and the place, fetched while the page is read: it starts at once)
  useEffect(() => {
    if (!location.search.includes("flat=1")) void preloadArena().catch(() => undefined);
  }, []);
  usePlacesAhead(true, [spec.arena]);
  return (
    <div class={`page-body today is-${spec.play}${record.ms > 0 ? " is-through" : ""}${dare?.day === day ? " is-dared" : ""}`}>
      <header class="today-place">
        <img key={spec.arena} src={art(`day-${spec.arena}.webp`)} alt="" width={1080} height={810} decoding="async" draggable={false} />
        <p class="leaf" aria-hidden="true">
          <small>{t("dayMonth", { m: parts.m })}</small>
          <b class="tabular">{parts.d}</b>
          <small>{parts.weekday}</small>
        </p>
        {running > 1 && (
          <p class="today-streak">
            <Icon name="flame" size={18} />
            {t("todayStreak", { n: running })}
          </p>
        )}
        <div class="today-name">
          <h1>{dayName(day, today)}</h1>
          <p>
            <Icon name={PLAY_ICON[spec.play]} size={18} />
            <b>{t(PLAY_NAME[spec.play])}</b>
            <span>{t(spec.arena)}</span>
          </p>
          <small>
            <span>
              {t("todayWhy")}
              {day === today && " ·\u00a0"}
            </span>
            {day === today && <span>{left}</span>}
          </small>
        </div>
      </header>
      <div class="today-text">
        {dare && dare.day === day && <Dare dare={dare} ms={record.ms} />}
        <div class="today-how">
          <ModeFilm key={`${how.film.mode}${how.film.walk}`} {...how.film} eager />
          <p>{clauses(t(how.line))}</p>
        </div>
        <GoalList spec={spec} stars={record.stars} />
        <Twists spec={spec} />
        <p class="level-rivals">
          <span>{t("levelRivals")}</span>
          {rivalsOf(spec).map(({ level, text }) => (
            <b key={level} class={`is-level-${level + 1}`}>
              {text}
            </b>
          ))}
          {!!spec.seconds && <b class="tabular">{t("levelTime", { n: clockText(spec.seconds) })}</b>}
        </p>
      </div>
      <Week days={days} today={today} day={day} onDay={(one) => setAsked(one === today ? null : one)} />
      <footer class="today-go">
        {(said || record.ms > 0) && (
          <p class="today-best" role="status">
            {said ?? (
              <>
                <span>{t(day === today ? "todayBest" : "dayBest")}</span>
                <b class="tabular">{t("todayTime", { s: seconds(record.ms) })}</b>
                <small>{t("todayGoes", { n: record.goes })}</small>
              </>
            )}
          </p>
        )}
        <div class="today-buttons">
          <button type="button" class="btn btn-primary btn-lg" onClick={() => onGo(day)}>
            {t(record.ms ? "todayFaster" : record.goes ? "levelRetry" : "levelStart")}
          </button>
          {record.ms > 0 && (
            <button type="button" class="btn btn-quiet btn-lg" onClick={send}>
              <Icon name="share" size={20} />
              {t("todaySend")}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}

// ---------- while it's on ----------

/** How long it's been, to the tenth, from the word go: what a day's level is about. `last`: its time is nearly up. */
export function Stopwatch(props: { game: GameView; receivedAt: number; over: number | null; last: boolean }) {
  const { game, receivedAt, over } = props;
  const text = useRef<HTMLSpanElement>(null);
  const latest = useRef({ into: 0, at: 0 });
  latest.current = { into: game.intoMs, at: receivedAt };
  const read = () => over ?? Math.max(0, latest.current.into + Math.max(0, wallNow() - latest.current.at));
  const running = game.phase === "playing" && over === null;
  useEffect(() => {
    const show = () => {
      if (text.current) text.current.textContent = seconds(read());
    };
    show();
    if (!running) return;
    const timer = window.setInterval(show, 100);
    return () => window.clearInterval(timer);
  }, [running, over]);
  return (
    <div class={`hud-clock is-stopwatch tabular${props.last ? " is-last" : ""}`} role="timer" aria-label={t("todayWatch")}>
      <span ref={text}>0.0</span>
    </div>
  );
}

// ---------- once it's over ----------

/**
 * A go at the day's level is over: its time, large, and how that stands against your best and whoever dared you; its
 * stars; and what's next, the friend first. `before`: how the day stood before this go.
 */
export function TodayResult(props: { view: RoomView; level: LevelView; day: number; days: Days; before: DayRecord; dare: Challenge | null; onGo: (day: number) => void; send: (message: ClientMsg) => void }) {
  const { view, level, day, days, before, dare, onGo } = props;
  const spec = levelAt(level.id)!;
  const end = level.end!;
  const today = dayOf(Date.now());
  const record = recordOf(days, day);
  const { send, said } = useSend(day, record);
  const [now, setNow] = useState(() => reducedNow());
  const stamped = useStamps(end.stars, now);
  // (tenths to go under the best there was: more than none, it's the best now)
  const under = tenths(before.ms) - tenths(end.ms);
  const best = end.passed && (!before.ms || under > 0);
  const running = streakOf(days, today);
  useEffect(() => {
    if (!end.passed) return;
    const timer = window.setTimeout(() => say("qualified"), STAMPED_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const verdict = !end.passed
    ? null
    : !before.ms
      ? t(day === today ? "todayFirst" : "dayFirst")
      : under > 0
        ? t("todayRecord", { s: seconds(under * 100) })
        : under === 0
          ? t("todaySame")
          : t("todayOff", { s: seconds(-under * 100) });
  const again = (
    <button type="button" class={`btn btn-lg ${end.passed ? "btn-quiet" : "btn-primary"}`} onClick={() => onGo(day)}>
      {t(end.passed ? "todayFaster" : "levelRetry")}
    </button>
  );
  return (
    <div
      class={`result-layer is-level is-today${now ? " is-now" : ""}`}
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest("button")) setNow(true);
      }}
    >
      <header class="result-scene">
        <p class="result-round">{day === today ? `${t("today")} · ${dayDate(day)}` : dayName(day, today)}</p>
        <h2 id="result-title" class={`result-title${end.passed ? " is-time" : ""}`}>
          {end.passed ? (
            <>
              <b class="tabular">{seconds(end.ms)}</b>
              <small>{t("todaySeconds")}</small>
            </>
          ) : (
            t("levelFailed")
          )}
        </h2>
        {verdict && (
          <p class={`today-verdict${best ? " is-best" : ""}`}>
            <span>{verdict}</span>
            {!before.ms && day === today && running > 1 && <span>{t("todayStreak", { n: running })}</span>}
          </p>
        )}
        {view.result?.mine && !end.passed && <Mine mine={view.result.mine} />}
      </header>
      <section class={`result is-stars${end.passed ? " is-passed" : ""}`} aria-labelledby="result-title">
        <StarList level={level} spec={spec} had={before.stars} stamped={stamped} />
        {!end.passed && <p class="level-hint">{t(hintFor(spec, level))}</p>}
        {said ? (
          <p class="level-hint" role="status">
            {said}
          </p>
        ) : (
          dare && dare.day === day && end.passed && <Dare dare={dare} ms={end.ms} />
        )}
        <div class="result-actions">
          {end.passed && (
            <button type="button" class="btn btn-primary btn-lg" onClick={send}>
              <Icon name="share" size={20} />
              {t("todaySend")}
            </button>
          )}
          {again}
          <button type="button" class="btn btn-quiet btn-lg level-to-map" onClick={() => props.send({ t: "lobby" })}>
            <Icon name="back" size={20} />
            <span>{t("todayBack")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
