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
  // screen that runs it, the table hears so
  const show = room?.eve?.show;
  const part = fire?.over ? "toast" : fire?.eve && isNye(fire.eve) ? "sky" : null;
  const runs = useRuns();
  const seen = useRef(0);
  if (!part) seen.current = 0;
  else if (show?.step === part) seen.current = show.n;
  const past = !!part && seen.current > 0 && (show?.step !== part || show.n !== seen.current);
  const done = () => {
    setFire(null);
    if (part && show?.step === part && show.n === seen.current) runs?.done(show);
  };
  if (!fire) return null;
  return (
    <Suspense fallback={null}>
      <FireShow key={fire.at} fire={fire} screen={screen} past={past} onDone={done} />
    </Suspense>
  );
}
