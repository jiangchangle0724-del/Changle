import { memo, useEffect, useRef, useState } from "react";
import { reduced } from "../lib/motion";
import { BLUR, LANTERNS, roomArt } from "./roomArt";
import { startSky, weatherOn } from "./sky";
import "./room.css";

/** Whether this page has the picture already (its own first picture: scripts/openings.ts), so that it can be up at once. */
const got = (name: "city" | "room") => {
  const img = new Image();
  img.src = roomArt(name);
  return img.complete;
};

/** The night outside: only while the room is in focus. */
function Outside() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (reduced() || !ref.current) return;
    return startSky(ref.current, weatherOn(new Date()));
  }, []);
  return <canvas className="room-sky" ref={ref} />;
}

/**
 * The big screen's private room (docs/ART.md, tv): a booth round the table, high over Vancouver at night.
 * One room stands behind everything on this screen for as long as the page is open, and runs on past the
 * edges of the 16:9 stage, so a screen of another shape has no black bars. Its light strips take the colour
 * of the game on the table. While a game is on it is out of focus (`soft`), with the game's light in it; and until
 * its pictures are here, so there is a room from the first moment and it comes into focus.
 */
export const Room = memo(function Room({ gel, soft }: { gel: string; soft: boolean }) {
  // (all of it at once, never the sofa before the view)
  const [here, setHere] = useState(() => (!soft && got("city") && got("room") ? 2 : 0));
  const came = () => setHere((n) => n + 1);
  // in focus only while the lobby is up: behind a game it would cost a TV's memory for nothing
  const [sharp, setSharp] = useState(!soft);
  useEffect(() => {
    if (!soft) return setSharp(true);
    const id = window.setTimeout(() => {
      setSharp(false);
      setHere(0);
    }, 1200);
    return () => window.clearTimeout(id);
  }, [soft]);
  return (
    <div className="room" data-soft={soft || undefined} data-here={here >= 2 || undefined} style={{ ["--gel" as string]: gel }} aria-hidden="true">
      {sharp && (
        <div className="room-sharp">
          <img src={roomArt("city")} className="room-city" alt="" width={2160} height={640} decoding={here >= 2 ? "sync" : "async"} draggable={false} onLoad={came} onError={came} />
          {here >= 2 && <Outside />}
          <img src={roomArt("room")} className="room-walls" alt="" width={2160} height={1220} decoding={here >= 2 ? "sync" : "async"} draggable={false} onLoad={came} onError={came} />
          <i className="room-gel" />
          {LANTERNS.map(([x, y, w], i) => (
            <span key={i} className="room-lantern" style={{ left: x, top: y, width: w, ["--i" as string]: i }}>
              <img src={roomArt("lantern")} alt="" width={420} height={735} draggable={false} />
              <i />
            </span>
          ))}
        </div>
      )}
      <div className="room-soft">
        <img src={roomArt("soft")} style={{ background: `url(${BLUR}) 0 0 / 100% 100%` }} alt="" width={720} height={407} draggable={false} />
        <i />
      </div>
    </div>
  );
});
