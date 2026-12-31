// A city's New Year on the screens as the real one has it (client/midnight.ts): the last ten seconds
// counted over the board, a tick each; then the cities and "Happy New Year" as it's said there, the year
// going up past them in foil balloons, while the room goes dark and fireworks go up over their island (world3d/year.ts, or the
// flat board's, art/RoundBoard.tsx). In a lobby, which city is next; on a city's card, how long it has to go.
// Nobody has to do anything about it: nothing in it can be tapped, and it's gone in seven seconds.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { CITIES } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { file, served } from "../base";
import { BUZZ, buzz } from "../controls";
import { spell, t, tx } from "../i18n";
import { LEAD, WISH, atHome, leftOf, midnightAt, midnightNext, yearIn, type Midnight } from "../midnight";
import { preloadCity, sfx } from "../sound";
import { serverNow } from "../store";
import { DAWN, SHOW, shellsOf, type Shell } from "../world3d/year";
import { stage } from "./stage3d";

/** A test can have it be New Year's Eve: `window.__yearShift` (ms) is added to the clock all this is told by.
 * (One that doesn't is half a year away from it: a test measures a board at rest, on December 31 too.) */
const shift = () => {
  const by = (globalThis as { __yearShift?: unknown }).__yearShift;
  return typeof by === "number" && Number.isFinite(by) ? by : navigator.webdriver ? HALF_A_YEAR : 0;
};
const HALF_A_YEAR = 182 * 86_400_000;
const clock = () => serverNow() + shift();

/** Whether it's this screen's own New Year (its device's clock says so). */
function home(m: Midnight): boolean {
  let zone = "";
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    // (then by how far its clock is from UTC)
  }
  return atHome(m, zone, new Date(m.at).getTimezoneOffset());
}

const nameOf = (id: string) => tx(CITIES.find((c) => c.id === id)!.name);
const namesOf = (m: Midnight) => spell(m.cities.map(nameOf));

/** The midnight on the screens now. */
export interface MidnightNow {
  m: Midnight;
  home: boolean;
  /** Ms from it: before it, less than nought. */
  t: number;
  /** How long its fireworks go on (ms). */
  show: number;
  shells: Shell[];
}

const made = new Map<string, Shell[]>();
const shells = (n: number, big: boolean) => {
  const key = `${n}${big}`;
  if (!made.has(key)) made.set(key, shellsOf(n, big));
  return made.get(key)!;
};

/** Draw again at `at` by this clock. (None: within the hour, for a page left open for days, or a phone that
 * slept through it.) */
function useAgain(at: number | null) {
  const [, again] = useState(0);
  useEffect(() => {
    const id = window.setTimeout(() => again((n) => n + 1), Math.min(at === null ? HOUR : Math.max(at - clock(), 0) + 8, HOUR));
    return () => clearTimeout(id);
  });
}
const HOUR = 3_600_000;

/** The midnight being counted down or shown, or null; drawn again each second of the countdown, as it
 * strikes, as its fireworks end and as the room is back to its day. */
export function useMidnight(): MidnightNow | null {
  const now = clock();
  const m = midnightAt(now, home);
  const big = !!m && home(m);
  const show = big ? SHOW.home : SHOW.away;
  const t = m ? now - m.at : 0;
  const next = m ? null : midnightNext(now);
  useAgain(m ? m.at + (t < 0 ? 1000 * (Math.floor(t / 1000) + 1) : t < show ? show : show + DAWN) : next ? next.at - LEAD : null);
  return m ? { m, home: big, t, show, shells: shells(m.cities.length, big) } : null;
}

/** The countdown and the year, over the board (`big`: the big screen's; `mid`: with nothing else in the
 * middle of its board, so the seconds are counted there); and the show handed to the 3D board. */
export function MidnightCall({ v, big, mid }: { v: RoomView; big?: boolean; mid?: boolean }) {
  const now = useMidnight();
  const key = now?.m.at ?? null;
  const on = !!now && now.t >= 0;
  const left = now && !on ? Math.ceil(-now.t / 1000) : 0;
  // (the big screen's sound, or each phone's when there's no big screen in the room)
  const loud = big || !v.members.some((m) => m.role === "screen" && m.online);
  const struck = useRef<number | null>(null);
  // (a phone's is under what's along the top: one row, or two with many teams or a narrow screen; before
  // a game, where the game's name is, which steps aside: styles.css)
  const at = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = at.current;
    if (big || !el) return;
    const bar = document.querySelector('[data-hud="top"]')?.getBoundingClientRect();
    const name = document.querySelector(".lobby-card > .logo")?.getBoundingClientRect();
    // (a question of the waiting teams' quiz hangs down over the bar: under that)
    const quiz = document.querySelector(".quizpop:not(.closed)")?.getBoundingClientRect();
    if (bar) el.style.setProperty("--under", `${Math.round(Math.max(bar.bottom, quiz && quiz.bottom < innerHeight * 0.62 ? quiz.bottom : 0) + 10)}px`);
    else if (name) {
      const x = name.x + name.width / 2;
      el.style.setProperty("--under", `${Math.round(name.top - 6)}px`);
      el.style.setProperty("--over", `${Math.round(x)}px`);
      el.style.setProperty("--wide", `${Math.round(2 * Math.min(x, innerWidth - x) - 20)}px`);
    }
  });
  const [text, setText] = useState(!served);
  useEffect(() => {
    if (!now) return;
    const year = { at: now.m.at - shift(), cities: now.m.cities, shells: now.shells, show: now.show };
    stage.year = year;
    // (the balloons, and the city's own recording where it's of a clock: Big Ben, the steam clock in Gastown)
    if (served) for (const d of new Set(String(now.m.year))) new Image().src = file(`year/${d}.webp`);
    for (const id of now.m.cities) if (CLOCKS.has(id)) preloadCity(id);
    return () => {
      if (stage.year === year) stage.year = null;
    };
  }, [key]);
  useEffect(() => {
    if (!now || !left || !loud) return;
    sfx.tick(left);
    // (a second ahead, so that all of it is ready as the clock strikes)
    if (left === 1) sfx.newYear(now.shells, now.home, -now.t / 1000);
  }, [key, left]);
  useEffect(() => {
    if (!now || !on || struck.current === key) return;
    struck.current = key;
    if (now.t > 1500) return;
    if (loud) for (const id of now.m.cities) if (CLOCKS.has(id)) sfx.city(id);
    if (!big) buzz(BUZZ.set);
  }, [key, on]);
  if (!now || now.t >= now.show) return null;
  const { m } = now;
  const cities = namesOf(m);
  return (
    <div class={`year-call${big ? " big" : ""}${mid ? " mid" : ""}${now.home ? " home" : ""}${on ? " on" : ""}`} key={`${m.at}${on}`} ref={at} style={{ "--show": `${now.show}ms` }} role="status">
      {on ? (
        <>
          <b>{t("yearNow", { cities, year: m.year })}</b>
          <span class="yc-wish" lang="und">
            {[...new Set(m.cities.map((id) => WISH[id]))].join(" · ")}
          </span>
          {/* (up from the island, there for a moment, and away: the fireworks have the rest) */}
          <span class="yc-year" aria-hidden="true">
            {[...String(m.year)].map((d, i) => (text ? <i key={i} style={{ "--i": i }}>{d}</i> : <img key={i} src={file(`year/${d}.webp`)} alt="" width="208" height="288" style={{ "--i": i }} onError={() => setText(true)} />))}
          </span>
        </>
      ) : (
        <>
          <small>{t("yearCount", { cities })}</small>
          <b class="yc-n" key={left} aria-hidden="true">
            {left}
          </b>
        </>
      )}
    </div>
  );
}
/** Cities whose recording (client/media.ts) is of a clock striking. */
const CLOCKS = new Set(["london", "vancouver"]);

/** How long is left, in words: "1 小时 20 分", "8 分钟". */
function leftText(ms: number): string {
  const { h, m } = leftOf(ms);
  return h ? (m ? t("spanHM", { h, m }) : t("spanH", { h })) : t("spanM", { m });
}

/** Before a game: which city has its New Year next, and in how long. Only around December 31. */
export function MidnightNext({ big }: { big?: boolean }) {
  const now = clock();
  const next = midnightNext(now);
  // (as each minute of it goes by)
  useAgain(next ? next.at - 60_000 * (Math.ceil((next.at - now) / 60_000) - 1) : null);
  if (!next) return null;
  return (
    <p class={`year-next${big ? " big" : ""}`}>
      <i aria-hidden="true" />
      <span>{t("yearNext", { cities: namesOf(next), left: leftText(next.at - now) })}</span>
    </p>
  );
}

/** On a city's card, within a day of its New Year: how long until it, or that it has been. */
export function yearLine(id: string): string | null {
  const y = yearIn(id, clock());
  if (!y) return null;
  return y.ms > 0 ? t("yearLeft", { left: leftText(y.ms) }) : t("yearHere", { year: y.year });
}
