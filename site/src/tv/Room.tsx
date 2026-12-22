import { memo, useEffect, useRef, useState } from "react";
import { ART } from "../lib/art";
import { reduced } from "../lib/motion";
import { startSky, weatherOn } from "./sky";
import "./room.css";

const file = (name: string) => `${ART}/tv/${name}.webp`;

/** Paper lanterns in front of the window: the middle of each one's paper on the stage, and how wide its picture is. */
const LANTERNS = [
  [96, 168, 136],
  [214, 70, 98],
  [934, 92, 104],
  [1046, 176, 132],
];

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
 * of the game on the table. While a game is on it is out of focus (`soft`), with the game's light in it.
 */
export const Room = memo(function Room({ gel, soft }: { gel: string; soft: boolean }) {
  // (all of it at once, never the sofa before the view)
  const [here, setHere] = useState(0);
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
          <img src={file("city")} className="room-city" alt="" width={2160} height={640} draggable={false} onLoad={came} onError={came} />
          {here >= 2 && <Outside />}
          <img src={file("room")} className="room-walls" alt="" width={2160} height={1220} draggable={false} onLoad={came} onError={came} />
          <i className="room-gel" />
          {LANTERNS.map(([x, y, w], i) => (
            <span key={i} className="room-lantern" style={{ left: x, top: y, width: w, ["--i" as string]: i }}>
              <img src={file("lantern")} alt="" width={420} height={735} draggable={false} />
              <i />
            </span>
          ))}
        </div>
      )}
      <div className="room-soft">
        <img src={file("soft")} alt="" width={720} height={407} draggable={false} />
        <i />
      </div>
    </div>
  );
});
