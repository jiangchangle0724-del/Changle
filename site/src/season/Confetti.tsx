import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { nyeNow } from "../router";
import "./snow.css";
import "./confetti.css";

/*
 * The New Year over the table: foil confetti drifting down, now and then a piece that catches the light. The first time
 * the front page is opened of a day the year itself goes by as well: four foil balloons up past the table, and a
 * handful of confetti thrown from either side. The browser moves all of it: nothing here runs while it falls.
 */
const TINTS = ["--ny-gold", "--ny-champagne", "--ny-rose", "--ny-gold", "--ny-silver", "--ny-champagne", "--gel-blue"];
// (spread by the golden angle, as the snow is: the same every time, and no two fall as a pair)
const BITS = Array.from({ length: 26 }, (_, i) => {
  const at = (i * 0.618034) % 1;
  const near = i % 6 === 0;
  const long = near ? 8 + (i % 3) : 11 + ((i * 7) % 8);
  return {
    "--x": `${(at * 104 - 2).toFixed(1)}%`,
    "--w": `${near ? 13 : 7 + (i % 4)}px`,
    "--h": `${near ? 8 : 5 + (i % 3)}px`,
    "--round": i % 5 === 3 ? "50%" : "1px",
    "--tint": `var(${TINTS[i % TINTS.length]})`,
    "--long": `${long}s`,
    // (halfway through its fall from the start)
    "--from": `${(-long * ((i * 0.381966) % 1)).toFixed(1)}s`,
    "--sway": `${i % 2 ? "" : "-"}${12 + ((i * 3) % 5) * 6}px`,
    "--swing": `${2.2 + (i % 4) * 0.6}s`,
    "--axis": `${(0.3 + ((i * 0.37) % 0.7)).toFixed(2)} ${(0.9 - ((i * 0.23) % 0.6)).toFixed(2)} 0.25`,
    "--flip": `${1.1 + ((i * 5) % 7) * 0.22}s`,
  } as CSSProperties;
});
// thrown from the left and from the right: how far across, how high, how it turns on the way
const THROWN = Array.from({ length: 44 }, (_, i) => {
  const r = (k: number) => (i * k) % 1;
  return {
    "--side": i % 2 ? "1" : "-1",
    "--across": `${(12 + r(0.618034) * 74).toFixed(1)}vw`,
    "--up": `${(34 + r(0.381966) * 46).toFixed(1)}vh`,
    "--w": `${7 + (i % 5) * 1.5}px`,
    "--h": `${5 + (i % 3) * 1.5}px`,
    "--round": i % 6 === 4 ? "50%" : "1px",
    "--tint": `var(${TINTS[(i * 3) % TINTS.length]})`,
    "--long": `${(2.6 + r(0.7548) * 1.5).toFixed(2)}s`,
    "--late": `${(r(0.5698) * 0.34).toFixed(2)}s`,
    "--axis": `${(0.3 + r(0.37) * 0.7).toFixed(2)} ${(0.9 - r(0.23) * 0.6).toFixed(2)} 0.4`,
    "--turns": `${(i % 2 ? -1 : 1) * (720 + (i % 4) * 240)}deg`,
  } as CSSProperties;
});

const SEEN = "changle:newyear";
/** how long the year takes to go by, ms (confetti.css) */
const PASSING = 7600;

/** The year going up in balloons: once a day on this phone. */
function Year() {
  const [on, setOn] = useState(() => {
    try {
      const today = nyeNow().toDateString();
      const had = localStorage.getItem(SEEN);
      localStorage.setItem(SEEN, today);
      return had !== today;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!on) return;
    const over = window.setTimeout(() => setOn(false), PASSING);
    return () => window.clearTimeout(over);
  }, [on]);
  if (!on) return null;
  const now = nyeNow();
  // (from the last days of a year on it is the next one's)
  const year = String(now.getFullYear() + (now.getMonth() === 11 ? 1 : 0));
  return (
    <div className="year-goes" aria-hidden="true">
      {THROWN.map((style, i) => (
        <i key={i} style={style}>
          <b />
        </i>
      ))}
      {[...year].map((d, i) => (
        <span key={i} style={{ "--i": i } as CSSProperties}>
          <img src={`/art/newyear/v1/digit/${d}.webp`} alt="" width={208} height={288} draggable={false} />
        </span>
      ))}
    </div>
  );
}

export default function Confetti({ home }: { home?: boolean }): ReactNode {
  return (
    <>
      <div className="snow confetti" aria-hidden="true">
        {BITS.map((style, i) => (
          <i key={i} style={style}>
            <b />
          </i>
        ))}
      </div>
      {home && <Year />}
    </>
  );
}
