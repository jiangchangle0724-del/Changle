import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ART, art } from "../../lib/art";
import { midnightOf } from "../../shared/dj/midnight";
import type { FireSay } from "../../shared/protocol";
import { onTv } from "../onTv";
import { useRoom, useRoomEvent } from "../RoomContext";
import { fetchFaces } from "../table/Guest";
import { useStore } from "../../store";
import { isNye } from "../../shared/eve";
import { useRuns } from "../eve/useNye";
import { useEve } from "./eve";
import { warmSong } from "./music";
import { PLACES, placePic, SAYS } from "./says";

const load = () => import("./FireShow");
const FireShow = lazy(load);
/** the pictures asked for ahead, held on to: Safari forgets one that nothing holds */
const held = new Map<string, HTMLImageElement>();
/**
 * The show and its city, before it starts: someone is about to set some off (their own phone has it before
 * the rest are told), or everyone has just been told, four seconds ahead. Asked for all at once: one after
 * another (the program, then what it draws) a slow line had the words and no city.
 */
export function warmFire(toy?: string, place?: string) {
  void load().catch(() => {});
  fetchFaces();
  for (const src of [place ?? CITY, toy && art("hero", toy)]) if (src && !held.has(src)) held.set(src, Object.assign(new Image(), { src, onerror: () => held.delete(src) }));
}

/** `eve`: a new year's midnight, its key (shared/dj/midnight.ts) */
export type Fire = { say: FireSay; at: number; by: string; pid?: string; eve?: string; /** that midnight tried out beforehand */ test?: true; /** 零点节目's toast: over a game too */ over?: true };

/** the city it goes up over, the big screen's own */
export const CITY = `${ART}/tv/city.webp`;
/** a phone that only has the show by now has missed it */
const MISSED_MS = 9000;
/** With 零点节目's film on, everybody watches that: the phones have only the ten seconds, and a moment to look up. */
const FILM_LEAVES_MS = 11_400;
/** what the table says of a midnight this near, a screen that never heard of it (opened again just now) goes by */
const HEARD_MS = 14_000;

let last = 0;
/** When the last ones at this phone's table went up (server time), for whoever wants the next. */
export const lastFire = () => last;

/**
 * 放烟花: somebody at the table sets them off, and every phone there and the TV count down together and
 * share one sky. This waits for that; the show itself comes when there is one. `screen`: a big screen,
 * which watches while the phones send the rockets.
 */
export function Fireworks({ screen = false }: { screen?: boolean }) {
  const { room, now } = useRoom();
  const { sound } = useStore();
  const [fire, setFire] = useState<Fire | null>(null);
  // (whoever will hear it: the TV, or the phones when there is none)
  const hears = useRef(false);
  hears.current = sound && (screen || !onTv(room));
  const eve = useRef("");
  const playing = !!room?.playing;
  const game = useRef(playing);
  game.current = playing;
  useRoomEvent((e) => {
    if (e.k !== "fire") return;
    last = e.at;
    if (e.eve && !e.test) {
      // (this screen started by itself a moment ago: it goes on)
      if (eve.current === e.eve) return;
      eve.current = e.eve;
    }
    const told = { say: e.say, at: e.at, by: e.by, ...(e.pid ? { pid: e.pid } : {}), ...(e.eve ? { eve: e.eve } : {}), ...(e.test ? { test: e.test } : {}), ...(e.over ? { over: e.over } : {}) };
    warmFire((e.eve && midnightOf(e.eve)?.kind) || SAYS[e.say].art, !e.eve && PLACES[e.say].drawn ? placePic(e.say, !screen && window.innerHeight > window.innerWidth) : undefined);
    if (hears.current && (!e.eve || isNye(e.eve))) warmSong(e.say);
    // (up once this phone has the program for it; the others may be done by then)
    void load().then(
      () => now() - told.at < MISSED_MS && (told.eve || told.over || !game.current) && setFire(told),
      () => {},
    );
  });
  useEve(screen, eve, setFire, () => warmFire());
  // (the host starts a game under it: that's what everyone is here for; midnight comes over a game)
  useEffect(() => {
    if (playing) setFire((f) => (f?.eve || f?.over ? f : null));
  }, [playing]);
  // 零点节目 (../eve): this is one part of it. Over when the table has gone on to the next; and when it is over here, on the
  // screen that runs it, the table hears so. (While the film counts down to it, it is on already.)
  const show = room?.eve?.show;
  const zero = show?.step === "sky" ? show.at : show?.step === "film" ? show.zero : undefined;
  const part = fire?.over ? "toast" : fire?.eve && isNye(fire.eve) ? "sky" : null;
  const on = !!part && !!show && (part === "sky" ? zero !== undefined && Math.abs(zero - fire!.at) < 3000 : show.step === part);
  const runs = useRuns();
  const seen = useRef(0);
  if (!part) seen.current = 0;
  else if (on) seen.current = show!.n;
  const past = !!part && seen.current > 0 && !on;
  // (a page opened again in the last seconds hasn't heard of it, but the table knows)
  useEffect(() => {
    if (!show || zero === undefined || now() > zero + MISSED_MS) return;
    const id = window.setTimeout(() => {
      warmFire("nye");
      void load().then(
        () => setFire((was) => was ?? { say: "newyear", at: zero, by: "", eve: show.key, ...(show.test ? { test: true as const } : {}) }),
        () => {},
      );
    }, Math.max(0, zero - now() - HEARD_MS));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show?.n, zero]);
  // the big screen's film is what there is to look at, till its last ten seconds
  const filmOn = !screen && !!fire && show?.step === "film" && show.zero !== undefined && now() < fire.at - FILM_LEAVES_MS;
  const [, again] = useState(0);
  useEffect(() => {
    if (!filmOn || !fire) return;
    const id = window.setTimeout(() => again((n) => n + 1), Math.max(0, fire.at - FILM_LEAVES_MS - now()) + 5);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filmOn, fire]);
  const done = () => {
    setFire(null);
    if (part && show?.step === part && show.n === seen.current) runs?.done(show);
  };
  if (!fire || filmOn) return null;
  return (
    <Suspense fallback={null}>
      <FireShow key={fire.at} fire={fire} screen={screen} past={past} onDone={done} />
    </Suspense>
  );
}
