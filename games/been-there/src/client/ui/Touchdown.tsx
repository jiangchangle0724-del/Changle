// The first time a team reaches a city (its new passport stamp). On the big screen, for every team: look
// out of the plane window, come down through the clouds and arrive; the city fills the view, the greeting
// and the real local time come up, the city's sound plays and the stamp comes down (the timing lives in
// styles.css, .touchdown). On a phone, for its own team only: a postcard from the city drops onto the
// table under the teams, the city's picture on one side and its greeting on the other, the stamp comes
// down on it, and it's off into the passport (hud.css, .postcard); the table stays in sight and the card
// with a question is never covered. Tap to skip; with reduced motion neither shows. The scene gives way
// to a decision on a clock (an auction, Shanghai's quiz, Seoul's silence, a table vote), the postcard to
// an auction and to Rio's lesson on the dancing team's phone (`busy`).
import { useEffect, useRef, useState } from "preact/hooks";
import { CITIES } from "../../engine";
import type { RoomView } from "../../room/protocol";
import { weatherKind } from "../../room/weather";
import { localClock } from "../art/places";
import { CityPoster } from "../art/posters";
import { FLY_MS } from "../art/RouteMap";
import { Stamp } from "../art/stamps";
import { getLang, t, tx } from "../i18n";
import { HELLO } from "../local";
import { preloadCity, sfx } from "../sound";
import { serverNow } from "../store";
import { useWeather, weatherLabel } from "../weather";
import { nthCity } from "./Album";
import { flightToFly, reducedMotion } from "./Board";
import { SeatChip } from "./common";
import { yearLine } from "./Midnight";

interface Landing {
  id: number;
  /** Server time of the stamp. */
  at: number;
  seat: number;
  city: string;
}

/** A landing older than this (a phone back from the lock screen, a reconnect) isn't replayed. */
const STALE = 4000;

/** The newest first visit (a new passport stamp) by one of these seats, or by anyone. */
function latestStamp(v: RoomView, seats: number[] | null): Landing | null {
  for (let i = v.feed.length - 1; i >= 0; i--) {
    const f = v.feed[i];
    if (f.t === "game" && f.e.t === "stamp" && (!seats || seats.includes(f.e.p))) return { id: f.id, at: f.at, seat: f.e.p, city: f.e.city };
  }
  return null;
}

/** Something is up on a clock: an auction, Shanghai's quiz, Seoul's silence, a table vote or a drop. */
function onClock(v: RoomView): boolean {
  const g = v.game;
  if (!g) return false;
  const now = serverNow();
  return !!g.auction || !!g.quiz || !!g.drop || (g.silenceUntil ?? 0) > now || (g.deadline ?? 0) > now;
}

/** Whether the landing's team has thrown the dice again since. */
const threwSince = (v: RoomView, land: Landing) => v.feed.some((f) => f.id > land.id && f.t === "game" && f.e.t === "roll" && f.e.p === land.seat);

/** How long each shows (ms), and when its stamp comes down: the big screen's scene, a phone's postcard. */
const SCENE = { all: 5200, stamp: 3000 };
export const POSTCARD = { all: 4200, stamp: 620 };
/** The table has moved on: a postcard that has been up this long makes way, in `away` (ms): for another team's
 * turn, or for the city's landmark coming up as it's bought (ui/Board.tsx boughtHere). */
const ENOUGH = { shown: 1900, bought: 900, away: 300 };

export function Touchdown({ v, big, after, busy, onUp }: { v: RoomView; big?: boolean; after?: number; busy?: boolean; /** It's up, or gone again. */ onUp?: (on: boolean) => void }) {
  const land = latestStamp(v, big ? null : v.you.seats);
  // A landing from before this page opened isn't replayed.
  const seen = useRef(land?.id ?? 0);
  const timers = useRef<number[]>([]);
  const [show, setShow] = useState<Landing | null>(null);
  const since = useRef(0);
  const [away, setAway] = useState(false);
  /** The landing whose scene or postcard is on, or on its way. */
  const playing = useRef<Landing | null>(null);
  // The newest view, for the timers below.
  const latest = useRef(v);
  latest.current = v;
  // (a postcard lies clear of the card with the question: only an auction, the room's eyes on one city, or
  // a drop, everybody's on the sky, sends it off; the big screen's scene covers everything, and gives way to any clock)
  const inTheWay = (r: RoomView) => (big ? onClock(r) : !!r.game?.auction || !!r.game?.drop);
  const clocked = inTheWay(v) || !!busy;
  const busyNow = useRef(busy);
  busyNow.current = busy;
  // The real weather there right now (live, from MET Norway through the game's server), if known.
  const wx = useWeather(show?.city ?? land?.city);
  const wxNow = useRef(wx);
  wxNow.current = wx;
  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setShow(null);
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (!land || land.id <= seen.current) return;
    seen.current = land.id;
    if (reducedMotion() || serverNow() - land.at > STALE) return;
    // One at a time: on the big screen a landing while another is showing just gets its arrival card,
    // unless it's the same team's, thrown again already (doubles). A phone's own next postcard always
    // takes the place of the last.
    if (timers.current.length) {
      if (big && !(playing.current && threwSince(v, playing.current))) return;
      stop();
    }
    playing.current = land;
    const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));
    // The city's recording plays a few seconds from now: start fetching it.
    preloadCity(land.city);
    // On a phone, the city's sound only plays when there's no big screen in the room to play it.
    const loud = big || !v.members.some((m) => m.role === "screen" && m.online);
    // Let the dice land and the token finish walking first (`after`: the move is over), and on the big
    // screen let the plane land on its island if it flew here from another region (it took off with the
    // stamp; the flight is keyed by the landing, just before that).
    const flight = flightToFly(v);
    const flew = !!flight && land.id - Number(flight.key) >= 1 && land.id - Number(flight.key) <= 3;
    const wait = Math.max(0, (after ?? 0) - serverNow());
    const flown = flew ? Math.max(0, (flight.at ?? 0) - performance.now()) + FLY_MS : 0;
    const lead = !big ? Math.max(1500, wait + 60) : flown ? Math.max(wait, flown) + 300 : wait ? wait + 300 : 2000;
    later(lead, () => {
      // The game moved on while the dice were up (a clock came up, or the team threw again): no scene.
      if (busyNow.current || inTheWay(latest.current) || threwSince(latest.current, land)) return stop();
      since.current = performance.now();
      setAway(false);
      setShow(land);
      if (big) sfx.cabin();
    });
    if (big) {
      later(lead + 1350, () => sfx.descent());
      later(lead + 1500, () => wxNow.current && sfx.weather(weatherKind(wxNow.current.code)));
      later(lead + 2100, () => sfx.city(land.city));
    } else if (loud) later(lead + 900, () => sfx.city(land.city));
    const at = big ? SCENE : POSTCARD;
    later(lead + at.stamp, () => sfx.stamp());
    later(lead + at.all, stop);
  }, [land?.id]);
  // A decision on a clock came up (the team passed on a city and it went to auction, or landed on
  // Shanghai's quiz), or Rio's lesson: give way to it, sounds and all.
  useEffect(() => {
    if (clocked) stop();
  }, [clocked]);
  // The team throws again (doubles, or the computer playing for it): the game has moved on. (Unless
  // that throw has landed in a new city too: its own scene is on the way by now, and takes over.)
  const rolledAgain = !!show && threwSince(v, show);
  useEffect(() => {
    if (rolledAgain && playing.current?.id === show?.id) stop();
  }, [rolledAgain]);

  // (a postcard: the turn has passed, and what the next team does isn't to be played behind it)
  const passed = !big && !!show && v.game?.s.turn !== show.seat;
  const bought = !big && !!show && v.feed.some((f) => f.id > show.id && f.t === "game" && ((f.e.t === "buy" && f.e.p === show.seat) || (f.e.t === "auction" && f.e.winner === show.seat)));
  useEffect(() => {
    if (!passed && !bought) return;
    const id = window.setTimeout(() => {
      setAway(true);
      timers.current.push(window.setTimeout(stop, ENOUGH.away));
    }, Math.max(0, since.current + (bought ? ENOUGH.bought : ENOUGH.shown) - performance.now()));
    return () => clearTimeout(id);
  }, [passed, bought, show?.id]);

  const up = !!show && !rolledAgain && !clocked;
  useEffect(() => onUp?.(up), [up]);
  // (Gone in the same frame as the new dice or the clock, not one frame later.)
  if (!show || rolledAgain || clocked) return null;
  const city = CITIES.find((c) => c.id === show.city);
  if (!city) return null;
  const clock = localClock(city.id, serverNow());
  // (within a day of its New Year, how long it has to go, in the weather's place)
  const eve = yearLine(city.id);
  const kind = wx ? weatherKind(wx.code) : null;
  const lang = getLang();
  const hello = HELLO[city.id];
  const say = hello?.say[lang];
  const nth = big ? null : nthCity(city.id);
  if (!big)
    return (
      <div class={`postcard${away ? " away" : ""}`} key={show.id} role="dialog" aria-label={tx(city.name)} onClick={stop} style={{ "--life": `${POSTCARD.all}ms`, "--stamp": `${POSTCARD.stamp}ms` }}>
        <div class="pc-pic poster">
          <CityPoster id={city.id} />
        </div>
        <div class="pc-back">
          <p class="pc-first">
            {t("touchdownFirst")}
            {/* (new to the album too, all their games together: ui/Album.tsx) */}
            {nth !== null && <b>{t("passNth", { n: nth, all: CITIES.length })}</b>}
          </p>
          <h2>
            {tx(city.name)} <small>{lang === "zh" ? city.name.en : city.name.zh}</small>
          </h2>
          <p class="pc-hello">
            <span lang="und">{city.greeting.text}</span>
            {city.greeting.roman && <i>{city.greeting.roman}</i>}
          </p>
          {say && <p class="pc-say">{t("helloSay", { say, means: hello!.means[lang] })}</p>}
          <p class="pc-meta">
            {clock && t("localTime", { time: clock.time })}
            {clock && (eve || wx) && " · "}
            {eve ?? (wx && weatherLabel(wx))}
          </p>
        </div>
        <div class="pc-stamp">
          <Stamp id={city.id} size={74} turn={-12} lang={lang} />
        </div>
      </div>
    );
  return (
    <div
      class={`touchdown${big ? " big" : ""} sky-${clock?.sky ?? "day"}${kind ? ` wx-${kind}` : ""}`}
      key={show.id}
      role="dialog"
      aria-label={tx(city.name)}
      onClick={stop}
    >
      <div class="td-view">
        <div class="td-sky" />
        <div class="td-city">
          <div class="td-push">
            <div class="poster">
              <CityPoster id={city.id} />
            </div>
          </div>
          <div class="td-stamp">
            <Stamp id={city.id} size={big ? 170 : 104} turn={-12} lang={lang} />
          </div>
        </div>
        <div class="td-clouds">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        {kind && kind !== "clear" && kind !== "cloudy" && kind !== "overcast" && <div class={`td-weather ${kind}`} />}
      </div>
      <div class="td-wall">
        <div class="td-frame" />
      </div>
      <div class="td-caption">
        <p class="td-who">
          <SeatChip v={v} seat={show.seat} small /> {t("touchdownFirst")}
        </p>
        <h2>
          {tx(city.name)} <small>{lang === "zh" ? city.name.en : city.name.zh}</small>
        </h2>
        <p class="td-hello">
          <span lang="und">{city.greeting.text}</span>
          {city.greeting.roman && <i>{city.greeting.roman}</i>}
        </p>
        <p class="td-meta">
          {clock && `${t("localTime", { time: clock.time })} · `}
          {eve && `${eve} · `}
          {wx && `${weatherLabel(wx)} · `}
          {tx(city.currency)}
        </p>
      </div>
    </div>
  );
}
