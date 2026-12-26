import { lazy, memo, Suspense, useEffect, useState } from "react";
import { skin } from "../lib/skin";
import { nearest } from "./daylight";
import { Hours, Outside } from "./Outside";
import { outsideNow, useOutside } from "./weather";
import { BLUR, LANTERNS, roomArt } from "./roomArt";
import "./room.css";

// (both New Years have fireworks out there and something by the window: files of their own, for a few weeks a year)
const newYear = (part: "RoomFireworks" | "RoomYear") => lazy(() => import("../season/RoomNewYear").then((m) => ({ default: m[part] })).catch(() => ({ default: () => null })));
const Fireworks = newYear("RoomFireworks");
const Year = newYear("RoomYear");
const Words = lazy(() => import("../season/RoomSpring").catch(() => ({ default: () => null })));

/** Whether this page has the picture already (its own first picture: scripts/openings.ts), so that it can be up at once. */
const got = (name: "city" | "room") => {
  const img = new Image();
  img.src = roomArt(`${name}-${nearest(outsideNow().hour)}`);
  return img.complete;
};

/**
 * The big screen's private room (docs/ART.md, tv): a booth round the table, high over Vancouver, whose window has the
 * hour and the weather there in it (Outside.tsx). One room stands behind everything on this screen for as long as the
 * page is open, and runs on past the edges of the 16:9 stage, so a screen of another shape has no black bars. Its light
 * strips take the colour of the game on the table. While a game is on the lights go down: it is out of focus (`soft`),
 * by night, with the game's light in it. Until its pictures are here it is out of focus too, so there is a room from the
 * first moment and it comes into focus.
 */
export const Room = memo(function Room({ gel, soft }: { gel: string; soft: boolean }) {
  const now = useOutside();
  const hour = nearest(now.hour);
  // (all of it at once, never the sofa before the view)
  const [here, setHere] = useState(() => (!soft && got("city") && got("room") ? 2 : 0));
  const [still] = useState(here >= 2);
  const came = () => setHere((n) => n + 1);
  // in focus only while the lobby is up: behind a game it would cost a TV's memory for nothing
  const [sharp, setSharp] = useState(!soft);
  // the first time it comes into focus out of this hour's own blur; from the first game on, out of that game's dark
  const [played, setPlayed] = useState(soft);
  useEffect(() => {
    if (!soft) return setSharp(true);
    setPlayed(true);
    const id = window.setTimeout(() => {
      setSharp(false);
      setHere(0);
    }, 1200);
    return () => window.clearTimeout(id);
  }, [soft]);
  useEffect(() => {
    // (there when the first game starts)
    if (here >= 2) new Image().src = roomArt("soft");
  }, [here]);
  const feast = here >= 2 ? skin() : undefined;
  const veil = played || hour === "night" ? "soft" : (`soft-${hour}` as const);
  return (
    <div className="room" data-soft={soft || undefined} data-here={here >= 2 || undefined} style={{ ["--gel" as string]: gel }} aria-hidden="true">
      {sharp && (
        <div className="room-sharp">
          <Outside now={now} here={here >= 2} still={still} onCity={came} />
          {(feast === "newyear" || feast === "cny") && hour === "night" && (
            <Suspense fallback={null}>
              <Fireworks />
            </Suspense>
          )}
          <Hours name="room" className="room-walls" hour={now.hour} height={1220} still={still} onHere={came} />
          <i className="room-gel" />
          {LANTERNS.map(([x, y, w], i) => (
            <span key={i} className="room-lantern" style={{ left: x, top: y, width: w, ["--i" as string]: i }}>
              <img src={roomArt("lantern")} alt="" width={420} height={735} draggable={false} />
              <i />
            </span>
          ))}
          {(feast === "newyear" || feast === "cny") && <Suspense fallback={null}>{feast === "cny" ? <Words /> : <Year />}</Suspense>}
        </div>
      )}
      <div className="room-soft">
        <img src={roomArt(veil)} style={{ background: `url(${BLUR[veil === "soft" ? "night" : hour]}) 0 0 / 100% 100%` }} alt="" width={720} height={407} draggable={false} />
        <i />
      </div>
    </div>
  );
});
