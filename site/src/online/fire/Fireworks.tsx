import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { FireSay } from "../../shared/protocol";
import { useRoom, useRoomEvent } from "../RoomContext";
import { useEve } from "./eve";

const load = () => import("./FireShow");
const FireShow = lazy(load);
/** (someone is about to set some off: their own phone has the show before the rest are told) */
export const warmFire = () => void load().catch(() => {});

/** `eve`: a new year's midnight, its key (shared/dj/midnight.ts) */
export type Fire = { say: FireSay; at: number; by: string; pid?: string; eve?: string };

let last = 0;
/** When the last ones at this phone's table went up (server time), for whoever wants the next. */
export const lastFire = () => last;

/**
 * 放烟花: somebody at the table sets them off, and every phone there and the TV count down together and
 * share one sky. This waits for that; the show itself comes when there is one. `screen`: a big screen,
 * which watches while the phones send the rockets.
 */
export function Fireworks({ screen = false }: { screen?: boolean }) {
  const { room } = useRoom();
  const [fire, setFire] = useState<Fire | null>(null);
  const eve = useRef("");
  useRoomEvent((e) => {
    if (e.k !== "fire") return;
    last = e.at;
    if (e.eve) {
      // (this screen started by itself a moment ago: it goes on)
      if (eve.current === e.eve) return;
      eve.current = e.eve;
    }
    setFire({ say: e.say, at: e.at, by: e.by, ...(e.pid ? { pid: e.pid } : {}), ...(e.eve ? { eve: e.eve } : {}) });
  });
  useEve(screen, eve, setFire, warmFire);
  // (the host starts a game under it: that's what everyone is here for; midnight comes over a game)
  const playing = !!room?.playing;
  useEffect(() => {
    if (playing) setFire((f) => (f?.eve ? f : null));
  }, [playing]);
  if (!fire) return null;
  return (
    <Suspense fallback={null}>
      <FireShow key={fire.at} fire={fire} screen={screen} onDone={() => setFire(null)} />
    </Suspense>
  );
}
